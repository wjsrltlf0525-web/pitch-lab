import { useState } from 'react';
import { Link2, Radio, UsersRound } from 'lucide-react';
import type { useOnlineRoom } from './online';

export function OnlineLobby({room, canStart, onStart}:{room:ReturnType<typeof useOnlineRoom>;canStart:boolean;onStart:()=>void}) {
  const [copyStatus,setCopyStatus]=useState('');
  const role=room.link.current?.role;
  const busy=room.status==='opening'||room.status==='waiting'||room.status==='connecting';
  async function copy(){
    try{await navigator.clipboard.writeText(room.invite);setCopyStatus('링크를 복사했어요.');}
    catch{document.getElementById('invite-link')?.focus();setCopyStatus('자동으로 복사하지 못했어요. 선택된 링크를 직접 복사해 주세요.');}
  }
  return <section className="online-lobby" aria-labelledby="online-title">
    <h3 id="online-title"><UsersRound size={17} aria-hidden="true"/> 친구와 경기</h3>
    {room.status==='idle' && <p>{room.inviteId?'친구가 보낸 초대예요. 참가하면 상대 팀을 맡아요.':'친구를 초대해 각자 한 팀씩 맡아요.'}</p>}
    {busy && <p role="status"><Radio size={14} aria-hidden="true"/> {room.status==='waiting'?'친구가 참가하기를 기다리는 중…':room.status==='connecting'?'두 기기를 연결하는 중…':'연결 준비 중…'}</p>}
    {room.status==='connected' && <p role="status"><Radio size={14} aria-hidden="true"/> {role==='host'?'친구가 들어왔어요. 준비되면 킥오프해요.':'연결됐어요. 방장이 킥오프하기를 기다려요.'}</p>}
    {room.status==='error' && <p role="alert">{room.message}</p>}
    {room.status==='waiting' && room.invite && <div className="invite-link"><label htmlFor="invite-link">초대 링크 · 10분 동안 유효</label><input id="invite-link" name="invite-link" type="url" autoComplete="off" spellCheck={false} value={room.invite} readOnly onFocus={e=>e.currentTarget.select()}/><button type="button" className="outline-button" onClick={()=>void copy()}><Link2 size={16} aria-hidden="true"/> 링크 복사</button><small role="status">{copyStatus||'친구에게 이 링크를 보내 주세요.'}</small></div>}
    {(room.status==='idle'||room.status==='error') && <button className="outline-button" type="button" disabled={!canStart} onClick={()=>{setCopyStatus('');void room.open(room.inviteId?'guest':'host');}}>{room.inviteId?'친구 경기 참가':'초대 방 만들기'}</button>}
    {room.status==='connected' && role==='host' && <button className="kickoff-button" type="button" disabled={!canStart} onClick={onStart}>온라인 경기 시작</button>}
    {(room.status!=='idle'||room.inviteId) && <button className="sub-action" type="button" onClick={room.leave}>{room.inviteId?'초대 닫기':'방 닫기'}</button>}
  </section>;
}
