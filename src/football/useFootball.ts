import { useEffect, useRef, useState } from 'react';
import { captureFrame, createArena, drawRadar, newFrame } from './arena3d';
import { act, clockText, createMatch, selectedFor, startMatch, tick, type Command, type Direction, type Match, type Side } from './match';
import { fromMask, keyMask, makeInput, type OnlineLink } from './online';
import { teams, type Team } from './teams';

const movementKeys: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const keyOnly = (e: KeyboardEvent) => !e.altKey && !e.ctrlKey && !e.metaKey && !(e.target instanceof HTMLInputElement);

function snapshot(match: Match, paused = false, side:Side=0) {
  const selected = match.runners[selectedFor(match,side)];
  const owner = match.ball.owner === null ? null : match.runners[match.ball.owner].side===side?0:1;
  const carrier = match.ball.owner === null ? null : match.runners[match.ball.owner].name;
  return {
    phase: match.phase, paused, clock: clockText(match.clock), score: [...match.score] as [number, number],
    passes: [...match.passes] as [number, number], shots: [...match.shots] as [number, number],
    name: selected.name, number:selected.number, role:match.teams[side].lineup[selected.slot].role, avatar: selected.id, notice: match.notice, owner, carrier, side,
  };
}

export function useFootball() {
  const canvas = useRef<HTMLCanvasElement>(null), radar = useRef<HTMLCanvasElement>(null);
  const playerTag = useRef<HTMLSpanElement>(null);
  const fieldFocus = useRef<HTMLDivElement>(null);
  const engine = useRef<Match | null>(null), paused = useRef(false);
  const network=useRef<{link:OnlineLink;round:number;side:Side}|null>(null);
  const [view, setView] = useState(() => { engine.current = createMatch(teams[0], teams[1]); return snapshot(engine.current); });
  const dirty = useRef(true), lastView = useRef('');
  const keys = useRef(new Set<Direction>()), hot = useRef(new Set<string>()), touchSprint = useRef(false);
  const [sprinting, setSprinting] = useState(false);
  const touchPressure = useRef(false);
  const [pressuring, setPressuring] = useState(false);
  const defenseEnabled = useRef(true);
  const [autoDefense, setAutoDefense] = useState(true);
  const [graphics,setGraphics]=useState<'loading'|'ready'|'unavailable'>('loading');

  function updateView() {
    const match = engine.current;
    if (!match) return;
    const side=network.current?.side??0;
    const key = `${side}|${match.phase}|${paused.current}|${Math.ceil(match.clock)}|${match.score}|${match.passes}|${match.shots}|${selectedFor(match,side)}|${match.teams[0].id}|${match.notice}|${match.ball.owner}`;
    if (key !== lastView.current) { lastView.current = key; setView(snapshot(match, paused.current,side)); }
  }
  function clearInput(){keys.current.clear();hot.current.clear();touchSprint.current=false;touchPressure.current=false;setSprinting(false);setPressuring(false);}
  function command(command:Command){
    const match=engine.current;if(!match||paused.current)return;
    const net=network.current;
    if(net?.side===1){net.link.send({type:'action',round:net.round,action:{command,mask:keyMask(keys.current)}});return;}
    act(match,command,keys.current);
    updateView();
  }

  useEffect(() => {
    const surface=canvas.current, map=radar.current?.getContext('2d'), tag=playerTag.current;
    if(!surface||!map||!tag)return;
    let arena: ReturnType<typeof createArena> = null;
    try { arena=createArena(surface,tag); } catch { /* A browser can expose WebGL that it cannot initialize. */ }
    setGraphics(arena?'ready':'unavailable');
    if(!arena)return;
    const world=arena;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const step=1/120, previous=newFrame();let accumulator=0;
    let frame=0,last=0,current:Match|null=null, sentAt=-Infinity, inputAt=-Infinity, lastState=0, arrivedAt=0, lastMask=-1;
    function resize(){const width=surface!.clientWidth,height=surface!.clientHeight;world.resize(width,height);dirty.current=true;}
    resize();const observer=new ResizeObserver(resize);observer.observe(surface);
    function render(now:number){
      const dt=last?Math.min(.14,(now-last)/1000):0;last=now;
      const match=engine.current;
      if(match){
        const changed=match!==current;
        if(changed){current=match;accumulator=0;captureFrame(match,previous);sentAt=inputAt=-Infinity;lastState=0;lastMask=-1;arrivedAt=now;}
        const net=network.current, side=net?.side??0;
        const move={sprint:hot.current.has('KeyE')||touchSprint.current,pressure:hot.current.has('KeyD')||touchPressure.current,autoDefense:defenseEnabled.current};
        const live=!paused.current&&(match.phase==='play'||match.phase==='goal');
        if(net?.side===1){
          const input=makeInput(keys.current,move),bits=input.mask|(input.sprint?16:0)|(input.pressure?32:0)|(input.autoDefense?64:0);
          if(bits!==lastMask||now-inputAt>=100){net.link.send({type:'input',round:net.round,input});lastMask=bits;inputAt=now;}
          const next=net.link.latest;
          if(next&&next.round===net.round&&next.seq!==lastState){
            captureFrame(match,previous);Object.assign(match,next.state);
            if(lastState===0)captureFrame(match,previous);
            lastState=next.seq;arrivedAt=now;dirty.current=true;updateView();
          }
        }else if(live){
          accumulator+=changed?0:dt;
          const remote=net?.link;
          if(remote?.actions.length){const action=remote.actions.shift()!;act(match,action.command,fromMask(action.mask),1);}
          const input=remote&&now-remote.inputAt<400?remote.input:null;
          const guest=remote?{keys:fromMask(input?.mask??0),move:input??{autoDefense:true}}:undefined;
          while(accumulator>=step){captureFrame(match,previous);tick(match,step,keys.current,move,guest);accumulator-=step;}
          updateView();
        }
        if(net?.side===0&&now-sentAt>=45){net.link.publish(match);sentAt=now;}
        if(touchPressure.current&&match.ball.owner!==null&&match.runners[match.ball.owner].side===side){touchPressure.current=false;setPressuring(hot.current.has('KeyD'));}
        if(live||dirty.current||changed||net?.side===1&&now-arrivedAt<70){
          const alpha=net?.side===1?Math.min(1,(now-arrivedAt)/55):accumulator/step;
          world.draw(match,previous,match.phase==='end'?1:alpha,dt,reduced.matches,side);
          drawRadar(map!,match,side);dirty.current=false;
        }
      }
      frame=requestAnimationFrame(render);
    }
    frame=requestAnimationFrame(render);
    function suspend(){
      clearInput();
      const net=network.current;
      if(net?.side===1)net.link.send({type:'input',round:net.round,input:makeInput(keys.current,{autoDefense:defenseEnabled.current})});
      if(!net&&(engine.current?.phase==='play'||engine.current?.phase==='goal')){paused.current=true;updateView();}
    }
    function hide(){if(document.hidden)suspend();}
    function lost(event:Event){event.preventDefault();suspend();setGraphics('unavailable');cancelAnimationFrame(frame);}
    function restored(){setGraphics('ready');resize();last=0;frame=requestAnimationFrame(render);}
    function keydown(event: KeyboardEvent) {
      const match=engine.current;
      if(!keyOnly(event)||!match||document.querySelector('dialog[open]'))return;
      const code=event.code;
      if(match.phase!=='play'&&match.phase!=='goal')return;
      if(event.key==='Escape'&&!event.repeat&&!network.current){event.preventDefault();clearInput();paused.current=!paused.current;updateView();return;}
      if(paused.current)return;
      const dir=movementKeys[event.key];
      if(event.key==='Shift'&&!event.repeat&&keys.current.size){command('dribble');return;}
      if(!dir&&!['KeyA','KeyS','KeyD','KeyF','KeyZ','KeyE'].includes(code))return;
      event.preventDefault();
      if(dir){
        keys.current.add(dir);
        if(event.shiftKey&&!event.repeat)command('dribble');
      }
      else {
        hot.current.add(code);
        if(code==='KeyE')setSprinting(true);
        if(code==='KeyD')setPressuring(true);
        if(code==='KeyA'&&!event.repeat)command('tackle');
        if(!event.repeat&&(code==='KeyF'||code==='KeyS'))command(code==='KeyS'?'pass':hot.current.has('KeyZ')?'curl':'shoot');
      }
    }
    function keyup(event:KeyboardEvent){const dir=movementKeys[event.key];if(dir)keys.current.delete(dir);hot.current.delete(event.code);if(event.code==='KeyE')setSprinting(touchSprint.current);if(event.code==='KeyD')setPressuring(touchPressure.current);}
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',suspend);
    document.addEventListener('visibilitychange',hide);
    surface.addEventListener('webglcontextlost',lost);surface.addEventListener('webglcontextrestored',restored);
    return ()=>{
      cancelAnimationFrame(frame);observer.disconnect();world.dispose();
      window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',suspend);
      document.removeEventListener('visibilitychange',hide);surface.removeEventListener('webglcontextlost',lost);surface.removeEventListener('webglcontextrestored',restored);
    };
  }, []);

  function setFixture(home: Team, away: Team, play = false, link?:OnlineLink, round=0) {
    network.current=link?{link,round,side:link.role==='guest'?1:0}:null;
    const match=createMatch(home,away,!!link);engine.current=match;paused.current=false;clearInput();dirty.current=true;
    if(play){startMatch(match);fieldFocus.current?.focus({preventScroll:true});}
    updateView();
  }
  function togglePause(value:boolean){
    if(network.current)return;
    if(engine.current?.phase!=='play'&&engine.current?.phase!=='goal')return;
    paused.current=value;clearInput();updateView();if(!value)fieldFocus.current?.focus({preventScroll:true});
  }
  function press(dir:Direction,down:boolean){if(!down)keys.current.delete(dir);else if(engine.current?.phase==='play'&&!paused.current)keys.current.add(dir);}
  function sprint(down:boolean){touchSprint.current=down;setSprinting(down||hot.current.has('KeyE'));}
  function toggleAutoDefense(){
    defenseEnabled.current=!defenseEnabled.current;
    setAutoDefense(defenseEnabled.current);
  }
  function pressure(down:boolean){touchPressure.current=down;setPressuring(down||hot.current.has('KeyD'));}
  return { canvas,radar,playerTag,fieldFocus,view,graphics,sprinting,pressuring,pressure,autoDefense,toggleAutoDefense,setFixture,togglePause,send:command,press,sprint };
}
