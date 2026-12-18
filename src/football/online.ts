import { useEffect, useRef, useState } from 'react';
import type { Command, Direction, Match, MoveOptions, Side } from './match';

export const directions = ['up','down','left','right'] as const;
export type Input = { mask:number; sprint:boolean; pressure:boolean; autoDefense:boolean };
type Action = { command:Command; mask:number };
type Launch = { round:number; home:Side };
type MatchState = Omit<Match,'teams'>;
type StateFrame = { type:'frame'; round:number; seq:number; state:MatchState };
type Wire = StateFrame | {type:'start'; launch:Launch} | {type:'input'; round:number; input:Input} | {type:'action'; round:number; action:Action} | {type:'leave'};
type Status = 'idle' | 'opening' | 'waiting' | 'connecting' | 'connected' | 'error';
const commands: Command[] = ['pass','shoot','curl','tackle','dribble'];
const roomPattern = /^[0-9a-f]{32}$/;
const api = '/api/football/rooms';
export const keyMask = (keys:ReadonlySet<Direction>) => directions.reduce((mask,key,i)=>keys.has(key)?mask|(1<<i):mask,0);
export const fromMask = (mask:number) => new Set<Direction>(directions.filter((_,i)=>(mask&(1<<i))!==0));
export const makeInput = (keys:ReadonlySet<Direction>, move:MoveOptions):Input => ({mask:keyMask(keys),sprint:!!move.sprint,pressure:!!move.pressure,autoDefense:!!move.autoDefense});
const neutral:Input = {mask:0,sprint:false,pressure:false,autoDefense:true};

async function request<T>(url:string, signal:AbortSignal, init?:RequestInit) {
  const response = await fetch(url,{...init,signal,cache:'no-store'});
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(data.error || '방에 연결하지 못했어요. 다시 시도해 주세요.');
  return data;
}

function gather(peer:RTCPeerConnection, signal:AbortSignal) {
  return new Promise<RTCSessionDescription>((resolve,reject)=>{
    function done(){
      clearTimeout(timer);peer.removeEventListener('icegatheringstatechange',changed);signal.removeEventListener('abort',done);
      if(signal.aborted||!peer.localDescription) reject(new Error('연결이 취소됐어요.'));else resolve(peer.localDescription);
    }
    function changed(){if(peer.iceGatheringState==='complete')done();}
    const timer=window.setTimeout(done,5000);
    signal.addEventListener('abort',done,{once:true});peer.addEventListener('icegatheringstatechange',changed);
    if(signal.aborted||peer.iceGatheringState==='complete')done();
  });
}

class RoomLink {
  control?:RTCDataChannel;
  positions?:RTCDataChannel;
  launch?:Launch;
  latest?:StateFrame;
  input:Input=neutral;
  inputAt=0;
  actions:Action[]=[];
  seq=0;
  disposed=false;
  constructor(readonly peer:RTCPeerConnection, readonly role:'host'|'guest', readonly signal:AbortController) {}

  send(wire:Wire) {
    const channel=wire.type==='frame'?this.positions:this.control;
    if(channel?.readyState!=='open'||(wire.type==='frame'&&channel.bufferedAmount>32_000))return false;
    try {channel.send(JSON.stringify(wire));return true;} catch {return false;}
  }
  start(home:Side) {
    const launch={round:(this.launch?.round??0)+1,home};
    if(!this.send({type:'start',launch}))return;
    this.setLaunch(launch);
    return launch;
  }
  setLaunch(launch:Launch){this.launch=launch;this.input=neutral;this.inputAt=0;this.actions=[];this.seq=0; if(this.latest?.round!==launch.round)this.latest=undefined;}
  publish(match:Match){
    if(!this.launch)return;
    const {teams: _teams,...state}=match;
    this.send({type:'frame',round:this.launch.round,seq:++this.seq,state});
  }
  receive(raw:unknown, frames:boolean, onLaunch:(launch:Launch)=>void){
    if(typeof raw!=='string'||raw.length>60_000)return;
    let wire:Wire;
    try {wire=JSON.parse(raw) as Wire;} catch {return;}
    if(!wire||typeof wire!=='object')return;
    const round=this.launch?.round;
    if(frames){
      if(this.role==='guest'&&wire.type==='frame'&&Number.isSafeInteger(wire.seq)&&Number.isSafeInteger(wire.round)&&wire.round>=(round??1)&&wire.round<=(round??0)+1&&wire.state?.runners?.length===22&&wire.state.ball&&(!this.latest||wire.round>this.latest.round||wire.round===this.latest.round&&wire.seq>this.latest.seq))this.latest=wire;
      return;
    }
    if(wire.type==='start'&&this.role==='guest'&&wire.launch?.round===(round??0)+1&&(wire.launch.home===0||wire.launch.home===1)){
      this.setLaunch(wire.launch);onLaunch(wire.launch);
    }
    if(this.role!=='host'||!round)return;
    if(wire.type==='input'&&wire.round===round&&validMask(wire.input?.mask)){
      this.input={mask:wire.input.mask,sprint:wire.input.sprint===true,pressure:wire.input.pressure===true,autoDefense:wire.input.autoDefense===true};this.inputAt=performance.now();
    }
    if(wire.type==='action'&&wire.round===round&&validMask(wire.action?.mask)&&commands.includes(wire.action.command)&&this.actions.length<8)this.actions.push(wire.action);
  }
  close(tell:boolean){
    if(this.disposed)return;
    if(tell)this.send({type:'leave'});
    this.disposed=true;
    this.signal.abort();
    this.peer.close();
  }
}
const validMask=(mask:number)=>Number.isInteger(mask)&&mask>=0&&mask<16;

export type OnlineLink = RoomLink;

export function useOnlineRoom() {
  const link=useRef<RoomLink|null>(null);
  const [status,setStatus]=useState<Status>('idle');
  const [message,setMessage]=useState('');
  const [invite,setInvite]=useState('');
  const [launch,setLaunch]=useState<Launch|null>(null);
  const [inviteId,setInviteId]=useState(()=>new URLSearchParams(location.search).get('room')??'');
  const cleanup=useRef<(()=>void)|null>(null);
  const forgetInvite=()=>{const url=new URL(location.href);url.searchParams.delete('room');history.replaceState(history.state,'',url);setInviteId('');};

  useEffect(()=>{
    function shutdown(){cleanup.current?.();}
    window.addEventListener('pagehide',shutdown);
    return ()=>{window.removeEventListener('pagehide',shutdown);shutdown();};
  },[]);

  async function open(role:'host'|'guest'){
    cleanup.current?.();setLaunch(null);setInvite('');setMessage('');setStatus('opening');
    const signal=new AbortController();
    let linkId='', hostKey='', poll=0, deadline=0, disconnected=0;
    let peer:RTCPeerConnection;
    try {
      if(role==='guest'&&!roomPattern.test(inviteId))throw new Error('잘못된 초대 링크예요.');
      peer=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
    } catch(e){setStatus('error');setMessage(e instanceof Error&&role==='guest'&&!roomPattern.test(inviteId)?e.message:'이 브라우저에서 직접 연결을 열 수 없어요. 다른 브라우저에서 시도해 주세요.');return;}
    const room=new RoomLink(peer,role,signal);link.current=room;
    function discardSignal(){
      if(!linkId||!hostKey)return;
      const url=`${api}/${linkId}`;linkId='';
      void fetch(url,{method:'DELETE',headers:{Authorization:`Bearer ${hostKey}`},keepalive:true}).catch(()=>{});
    }
    function close(tell=false){
      clearTimeout(poll);clearTimeout(deadline);clearTimeout(disconnected);
      discardSignal();room.close(tell);
      if(link.current===room)link.current=null;
    }
    cleanup.current=()=>close(true);
    function fail(text:string){if(room.disposed)return;close();setStatus('error');setMessage(text);}
    function ready(){
      if(room.disposed||room.control?.readyState!=='open'||room.positions?.readyState!=='open')return;
      clearTimeout(deadline);discardSignal();setStatus('connected');
    }
    function attach(channel:RTCDataChannel){
      const frames=channel.label==='positions';
      if(frames&&!room.positions)room.positions=channel;else if(channel.label==='controls'&&!room.control)room.control=channel;else{channel.close();return;}
      channel.onopen=ready;
      channel.onclose=()=>fail('친구와의 연결이 종료됐어요. 새 방에서 다시 만날 수 있어요.');
      channel.onmessage=e=>{
        if(!frames&&e.data==='{"type":"leave"}') {fail('친구가 방에서 나갔어요.');return;}
        room.receive(e.data,frames,setLaunch);
      };
      ready();
    }
    const failedConnection='두 기기를 직접 연결하지 못했어요. 다른 인터넷 연결에서 다시 시도해 주세요.';
    peer.onconnectionstatechange=()=>{
      clearTimeout(disconnected);
      if(peer.connectionState==='failed')fail(failedConnection);
      if(peer.connectionState==='disconnected')disconnected=window.setTimeout(()=>fail('연결이 끊겼어요. 새 방에서 다시 시작해 주세요.'),4500);
    };
    try {
      if(role==='host') {
        attach(peer.createDataChannel('controls'));
        attach(peer.createDataChannel('positions',{ordered:false,maxRetransmits:0}));
        await peer.setLocalDescription(await peer.createOffer());
        const offer=await gather(peer,signal.signal);
        const created=await request<{id:string;hostKey:string}>(api,signal.signal,{method:'POST',headers:{'Content-Type':'text/plain'},body:offer.sdp});
        linkId=created.id;hostKey=created.hostKey;
        if(room.disposed){discardSignal();return;}
        const url=new URL(location.pathname,location.origin);url.searchParams.set('room',linkId);
        setInvite(url.href);setStatus('waiting');
        deadline=window.setTimeout(()=>fail('초대가 만료됐어요. 새 방을 만들어 주세요.'),600_000);
        const waitForFriend=async()=>{
          try {
            const {answer}=await request<{answer:string|null}>(`${api}/${linkId}`,signal.signal,{headers:{Authorization:`Bearer ${hostKey}`}});
            if(!answer){if(!room.disposed)poll=window.setTimeout(waitForFriend,1100);return;}
            setStatus('connecting');clearTimeout(deadline);deadline=window.setTimeout(()=>fail(failedConnection),24_000);
            await peer.setRemoteDescription({type:'answer',sdp:answer});
          }catch(e){if(!room.disposed)fail(e instanceof Error?e.message:failedConnection);}
        };
        await waitForFriend();
      } else {
        peer.ondatachannel=e=>attach(e.channel);
        const url=`${api}/${inviteId}`;
        const {offer}=await request<{offer:string}>(url,signal.signal);
        await peer.setRemoteDescription({type:'offer',sdp:offer});
        await peer.setLocalDescription(await peer.createAnswer());
        const answer=await gather(peer,signal.signal);
        setStatus('connecting');deadline=window.setTimeout(()=>fail(failedConnection),24_000);
        await request<{ok:boolean}>(url,signal.signal,{method:'PUT',headers:{'Content-Type':'text/plain'},body:answer.sdp});
      }
    } catch(e){if(!room.disposed)fail(e instanceof Error?e.message:failedConnection);}
  }

  function leave(){cleanup.current?.();cleanup.current=null;setStatus('idle');setInvite('');setLaunch(null);setMessage('');forgetInvite();}
  function start(home:Side){const next=link.current?.role==='host'?link.current.start(home):undefined;if(next)setLaunch(next);}
  return {link,status,message,invite,inviteId,launch,open,leave,start};
}
