import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Camera, CircleHelp, Crosshair, Crown, Flag, Gamepad2, Maximize, Minimize, Pause, Play, RotateCcw, ScanLine, Shield, Sparkles, Timer, Trophy, X, Zap } from 'lucide-react';
import { teams, type Team } from '../football/teams';
import { useFootball } from '../football/useFootball';
import { OnlineLobby } from '../football/OnlineLobby';
import { useOnlineRoom } from '../football/online';
import { portraitCredit } from '../portraits';
import type { Direction } from '../football/match';
import './football.css';

const badges = { tiger: Shield, lightning: Zap, neon: Sparkles, crown: Crown };
const arrows = [['up', ArrowUp, '위'], ['left', ArrowLeft, '왼쪽'], ['down', ArrowDown, '아래'], ['right', ArrowRight, '오른쪽']] as const;

function teamStyle(team: Team): CSSProperties {
  return { '--team-color': team.color, '--team-base': team.base } as CSSProperties;
}

function Badge({ team }: { team: Team }) {
  const Icon = badges[team.icon];
  return <span className="team-badge" style={teamStyle(team)}><Icon size={18} aria-hidden="true"/></span>;
}

function Face({ id, size = 44 }: { id: string; size?: number }) {
  return <img className="football-face" src={`/portraits/${id}.webp`} alt="" width={size} height={size} decoding="async"/>;
}

function KeyboardGuide({online=false}:{online?:boolean}) {
  return <div className="keys-guide" aria-label="키보드 조작법">
    <span><span className="key-arrows" aria-hidden="true">← ↑ ↓ →</span> 이동</span><span><kbd>E</kbd> 질주</span><span><kbd>Shift</kbd> + 방향키 드리블</span><span><kbd>S</kbd> 패스 / 선수 전환</span><span><kbd>D</kbd> 압박 (길게)</span><span><kbd>A</kbd> 태클</span><span><kbd>F</kbd> 슛</span><span><kbd>Z</kbd> + <kbd>F</kbd> 감아차기</span>{!online&&<span><kbd>Esc</kbd> 일시정지</span>}
  </div>;
}

function TouchControls({ active, game }: { active: boolean; game: ReturnType<typeof useFootball> }) {
  const [held, setHeld] = useState<Direction | null>(null);
  const hasBall = game.view.owner === 0;
  function direction(dir: Direction, down: boolean) {
    setHeld(current => down ? dir : current === dir ? null : current);
    game.press(dir, down);
  }
  return <div className="touch-dock" aria-label="화면 조작 버튼">
    <div className="touch-dpad" role="group" aria-label="방향패드">
      {arrows.map(([dir, Icon, label]) => <button key={dir} data-dir={dir} type="button" aria-label={`${label} 방향 이동`} disabled={!active} data-held={held === dir}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); direction(dir,true); }}
        onPointerUp={() => direction(dir,false)} onPointerCancel={() => direction(dir,false)} onLostPointerCapture={() => direction(dir,false)}
        onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); direction(dir,true); } }}
        onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') direction(dir,false); }} onBlur={() => direction(dir,false)}><Icon size={20} aria-hidden="true"/></button>)}
    </div>
    <div className="touch-actions">
      {hasBall && <button type="button" className="dribble-button" disabled={!active} onClick={() => game.send('dribble')}>방향 전환 드리블</button>}
      <button type="button" className="sprint-button" disabled={!active} data-held={game.sprinting}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);game.sprint(true);}} onPointerUp={()=>game.sprint(false)} onPointerCancel={()=>game.sprint(false)} onLostPointerCapture={()=>game.sprint(false)} onBlur={()=>game.sprint(false)}
        onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();game.sprint(true);}}} onKeyUp={e=>{if(e.key===' '||e.key==='Enter')game.sprint(false);}}><b aria-hidden="true">E</b> 질주</button>
      <button type="button" disabled={!active} onClick={() => game.send('pass')}><b aria-hidden="true">S</b> {hasBall ? '패스' : '선수 전환'}</button>
      {hasBall ? <button key="curl" type="button" disabled={!active} onClick={() => game.send('curl')}>감아차기</button> : <button key="tackle" type="button" disabled={!active} onClick={() => game.send('tackle')}><b aria-hidden="true">A</b> 태클</button>}
      {hasBall ? <button key="shoot" type="button" className="shot-button" disabled={!active} onClick={() => game.send('shoot')}><b aria-hidden="true">F</b> 슛</button> : <button key="pressure" type="button" className="pressure-button" disabled={!active} data-held={game.pressuring}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);game.pressure(true);}} onPointerUp={()=>game.pressure(false)} onPointerCancel={()=>game.pressure(false)} onLostPointerCapture={()=>game.pressure(false)} onBlur={()=>game.pressure(false)}
        onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();game.pressure(true);}}} onKeyUp={e=>{if(e.key===' '||e.key==='Enter')game.pressure(false);}}><b aria-hidden="true">D</b> 압박</button>}
    </div>
  </div>;
}

export default function Home() {
  const game = useFootball();
  const room=useOnlineRoom();
  const stadium = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [teamIndex, setTeamIndex] = useState(0);
  const home = teams[teamIndex], away = teams[1-teamIndex];
  const { view } = game;
  const online=!!room.launch&&room.status==='connected';
  const roomOpen=room.status==='opening'||room.status==='waiting'||room.status==='connecting'||room.status==='connected';
  const localTeam=view.side===0?home:away;
  const ready = view.phase === 'ready';
  const ended = view.phase === 'end';
  const canPlay = !view.paused && view.phase === 'play' && game.graphics==='ready';
  const active = !ready && !ended;
  const guide = useRef<HTMLDialogElement>(null);
  const photoCredits = useRef<HTMLDialogElement>(null);
  const mainResult = useRef<HTMLButtonElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const wasActive = useRef(false);
  const synced=useRef<typeof room.launch>(null);
  useEffect(() => { if (ended) mainResult.current?.focus({ preventScroll: true }); }, [ended]);
  useEffect(() => {
    let native = false;
    function syncFullscreen() {
      if (document.fullscreenElement === stadium.current) native = true;
      else if (native) { native = false; setExpanded(false); }
    }
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  useEffect(()=>{
    if(room.launch&&room.status==='connected'&&room.link.current&&game.graphics==='ready'&&synced.current!==room.launch){
      synced.current=room.launch;
      setTeamIndex(room.launch.home);setExpanded(true);
      game.setFixture(teams[room.launch.home],teams[1-room.launch.home],true,room.link.current,room.launch.round);
    } else if(synced.current&&room.status!=='connected'){
      synced.current=null;closeFull();game.setFixture(home,away);
    }
  },[room.launch,room.status,game.graphics]);

  function openFull() {
    setExpanded(true);
    if (document.fullscreenEnabled) void stadium.current?.requestFullscreen?.().catch(() => {});
  }
  function closeFull() {
    setExpanded(false);
    if (document.fullscreenElement === stadium.current) void document.exitFullscreen().catch(() => {});
  }

  function choose(index: number) {
    if (!ready || roomOpen || room.inviteId || index === teamIndex) return;
    setTeamIndex(index);
    game.setFixture(teams[index], teams[1-index]);
  }

  function kickoff() {
    if (!expanded) openFull();
    game.setFixture(home, away, true);
  }
  function kickoffOnline(){if(!expanded)openFull();room.start(teamIndex===1?1:0);}
  function backToTeams() { synced.current=null;room.leave();closeFull();game.setFixture(home, away);requestAnimationFrame(()=>startButton.current?.focus()); }
  function openDialog(dialog: HTMLDialogElement | null) {
    wasActive.current = active && !view.paused;
    if (wasActive.current) game.togglePause(true);
    dialog?.showModal();
  }
  function closeDialog() { if (wasActive.current) game.togglePause(false); wasActive.current = false; }

  const outcome = view.score[0] === view.score[1] ? '무승부' : view.score[view.side] > view.score[1-view.side] ? '승리!' : '패배';
  return <div className="football" data-ground="dark">
    <a className="football-skip" href="#stadium">경기장으로 건너뛰기</a>
    <header className="football-header"><div className="football-width football-nav">
      <a className="football-brand" href="#top" translate="no"><span className="brand-square"><ScanLine size={24} aria-hidden="true"/></span><span>Pitch<span>Lab</span><small>피치 랩</small></span></a>
      <span className="current-section"><Gamepad2 size={17} aria-hidden="true"/> 3D 축구</span>
      <button className="outline-button guide-link" type="button" onClick={() => openDialog(guide.current)}><CircleHelp size={17} aria-hidden="true"/> 조작법</button>
    </div></header>

    <main id="top" className="football-width football-main">
      <div className="fixture-intro">
        <div><span className="match-mode"><i/> 올스타 친선 경기</span><h1>11대11 킥오프</h1><p>바르셀로나와 레알 마드리드가 각 팀의 가상 올스타로 맞붙어요.</p></div>
        <div className="fixture-facts"><span><Camera size={15} aria-hidden="true"/> 3인칭 중계</span><span><Flag size={15} aria-hidden="true"/> 넓은 3D 경기장</span></div>
      </div>

      <div className="match-layout">
        <section className="match-shell" aria-labelledby="stadium-title" id="stadium" ref={stadium} data-expanded={expanded}>
          <div className="shell-heading"><h2 id="stadium-title"><Flag size={17} aria-hidden="true"/> 매치 아레나</h2><div className="match-tools"><span className="live-chip" data-live={active && !view.paused}><i/>{ready ? '킥오프 대기' : ended ? '경기 종료' : view.paused ? '일시정지' : '경기 중'}</span><button className="outline-button defense-button" type="button" aria-label="자동 수비" aria-pressed={game.autoDefense} onClick={game.toggleAutoDefense}><Shield size={15} aria-hidden="true"/> 자동 수비 <span aria-hidden="true">{game.autoDefense ? '켬' : '끔'}</span></button><button className="outline-button fullscreen-button" type="button" disabled={ready} aria-label={expanded?'전체 화면 닫기':'전체 화면'} onClick={expanded?closeFull:openFull}>{expanded?<Minimize size={17} aria-hidden="true"/>:<Maximize size={17} aria-hidden="true"/>}</button></div></div>
          <div className="match-score">
            <div className="score-team left-team"><Badge team={home}/><div><strong>{home.name}</strong><small>{view.side===0?'내 팀 · 오른쪽 골대 공격':'친구'}</small></div></div>
            <div className="broadcast"><div className="score-values" aria-label={`점수 ${view.score[0]} 대 ${view.score[1]}`}><strong>{view.score[0]}</strong><span>:</span><strong>{view.score[1]}</strong></div><span className="clock"><Timer size={12} aria-hidden="true"/>{view.clock}</span></div>
            <div className="score-team right-team"><Badge team={away}/><div><strong>{away.name}</strong><small>{view.side===1?'내 팀 · 왼쪽 골대 공격':online?'친구':'컴퓨터'}</small></div></div>
            {online?<button className="pause-button outline-button" type="button" aria-label="온라인 경기 나가기" title="온라인 경기 나가기" onClick={backToTeams}><X size={18} aria-hidden="true"/></button>:<button className="pause-button outline-button" type="button" aria-label={view.paused ? '경기 계속' : '경기 일시정지'} disabled={!active} onClick={() => game.togglePause(!view.paused)}>{view.paused ? <Play size={18} aria-hidden="true"/> : <Pause size={18} aria-hidden="true"/>}</button>}
          </div>

          <div className="stadium-surface" ref={game.fieldFocus} tabIndex={-1}>
            <canvas className="world-canvas" ref={game.canvas} role="img" aria-label="위에서 비스듬히 보는 11대11 3D 축구 경기장">축구 경기장</canvas>
            <canvas className="radar-canvas" hidden={game.graphics!=='ready'} ref={game.radar} width={180} height={84} role="img" aria-label="경기장 전술 지도: 팀별 선수와 공의 위치"/>
            <span className="player-tag" ref={game.playerTag} aria-hidden="true" hidden/>
            {active && view.phase==='play' && <div className="possession-banner" role="status" data-owner={view.owner===0?'home':view.owner===1?'away':'free'}><span aria-hidden="true"/><strong>{view.owner===0?'우리 볼':view.owner===1?'상대 볼':'소유권 없음'}</strong>{view.carrier && <small>{view.carrier}</small>}</div>}
            {ready && game.graphics==='ready' && <span className="field-pill"><Flag size={13} aria-hidden="true"/> 킥오프 대기</span>}
            {game.graphics!=='ready' && <div className="field-overlay"><p role="status">{game.graphics==='loading'?'3D 경기장을 준비하는 중…':'3D 경기장을 표시할 수 없어요. 그래픽 가속을 켜거나 다른 브라우저에서 열어 주세요.'}</p></div>}
            {view.phase === 'goal' && !view.paused && <div className="goal-banner" role="status"><Trophy size={22} aria-hidden="true"/>{view.notice}</div>}
            {view.paused && active && <div className="field-overlay"><div className="overlay-card"><Pause size={24} aria-hidden="true"/><h3>일시정지</h3><button className="kickoff-button" type="button" onClick={() => game.togglePause(false)}>경기 계속 <Play size={14} aria-hidden="true"/></button><button type="button" className="sub-action" onClick={backToTeams}>팀 선택으로</button></div></div>}
            {ended && <div className="field-overlay"><div className="overlay-card"><Trophy size={24} aria-hidden="true"/><span>경기 종료</span><h3>{outcome}</h3><strong className="final-score">{view.score[0]} : {view.score[1]}</strong>{(!online||view.side===0)?<button ref={mainResult} className="kickoff-button" type="button" onClick={online?kickoffOnline:kickoff}>다시 경기 <RotateCcw size={15} aria-hidden="true"/></button>:<span>방장이 다시 경기를 시작할 수 있어요</span>}<button type="button" className="sub-action" onClick={backToTeams}>{online?'방 나가기':'팀 바꾸기'}</button></div></div>}
          </div>

          <div className="field-status">
            <div className="status-player"><Face id={view.avatar} size={42}/><div><small>No. {view.number} · {view.role}</small><strong>{view.name}</strong></div></div>
             <div className="match-message" role="status">{view.phase === 'goal' ? '다음 킥오프 준비 중' : view.notice || (ready ? '우리 팀은 오른쪽 골대를 공격해요' : ended ? '경기가 종료됐어요' : view.owner === 1 ? 'D 압박 · A 태클' : '')}</div>
             <span className="match-shots">{game.pressuring && view.owner !== 0 ? <><Shield size={15} aria-hidden="true"/> 압박 중</> : game.sprinting ? <><Zap size={15} aria-hidden="true"/> 질주 중</> : <><Crosshair size={15} aria-hidden="true"/> 슛 {view.shots[0]} : {view.shots[1]}</>}</span>
          </div>
          {active && <TouchControls active={canPlay} game={game}/>}
          {expanded && <div className="fullscreen-keys"><KeyboardGuide online={online}/></div>}
        </section>

        <aside className="fixture-panel" aria-labelledby="fixture-title">
          <div className="shell-heading"><h2 id="fixture-title"><Shield size={17} aria-hidden="true"/> {ready ? '팀 선택' : '경기 정보'}</h2><span className="fixture-mode">11대11</span></div>
          {ready ? <>
            <div className="team-options" role="group" aria-label="내 팀 선택">{teams.map((team, index) => <button type="button" key={team.id} style={teamStyle(team)} disabled={roomOpen||!!room.inviteId} aria-pressed={!room.inviteId&&teamIndex === index} onClick={() => choose(index)}><Badge team={team}/><strong>{team.name}</strong><small translate="no">{team.short}</small></button>)}</div>
            {!roomOpen&&!room.inviteId&&<button ref={startButton} type="button" className="kickoff-button fixture-start" disabled={game.graphics!=='ready'} onClick={kickoff}>컴퓨터와 경기 <ArrowRight size={18} aria-hidden="true"/></button>}
            <OnlineLobby room={room} canStart={game.graphics==='ready'} onStart={kickoffOnline}/>
            <div className="lineup" style={teamStyle(home)}><div className="lineup-heading"><h3>올스타 선발</h3><span>4-3-3 · 11명</span></div><ul>{home.lineup.map(player => <li key={player.id}><Face id={player.id} size={60}/><div><small>{player.role} · {player.number}</small><strong>{player.shortName}</strong></div></li>)}</ul></div>
          </> : <div className="in-match-info">
            <div className="match-feature" style={teamStyle(localTeam)}><Face id={view.avatar} size={88}/><div><small>{view.role} · {view.number}</small><strong>{view.name}</strong><span>{localTeam.name}</span></div></div>
            <div className="mini-stats"><div><span>{view.shots[0]}</span><b>슛</b><span>{view.shots[1]}</span></div><div><span>{view.passes[0]}</span><b>패스 시도</b><span>{view.passes[1]}</span></div></div>
             <p>{ended ? '새 경기는 0:0으로 시작해요.' : '자동 수비를 켜면 동료가 공을 압박하고 패스 길을 막아요. 이름표가 달린 선수는 계속 직접 움직여요.'}</p>
            {ended && <button type="button" className="outline-button back-teams" onClick={backToTeams}>팀 선택으로</button>}
          </div>}
        </aside>
      </div>

      <section className="controls-bar" aria-label="경기 조작 안내"><span><Gamepad2 size={18} aria-hidden="true"/> 조작법</span><KeyboardGuide online={online}/></section>
      <footer className="football-footer"><span>PitchLab · 비공식 팬 게임 · 팀과 라인업은 게임용이에요.</span><button type="button" onClick={() => openDialog(photoCredits.current)}>선수 사진 출처</button></footer>
    </main>

    <dialog ref={guide} className="football-dialog" aria-labelledby="guide-title" onClose={closeDialog}><div><h2 id="guide-title">경기 조작법</h2><form method="dialog"><button type="submit" className="outline-button" aria-label="조작법 닫기"><X size={20} aria-hidden="true"/></button></form></div><ul><li><b>방향키 / 방향패드</b>로 이동하고 <b>E</b>나 질주 버튼을 누르고 있으면 더 빠르게 뛰어요.</li><li>공을 갖고 <b>Shift + 방향키</b>를 누르면 그 방향으로 공을 짧게 밀고 치고 나가요. 화면의 드리블 버튼도 사용할 수 있어요.</li><li><b>S</b>로 패스하거나 수비수를 바꿔요. <b>D</b>나 압박 버튼을 누르고 있으면 공을 쫓아요. 상대 가까이에서 <b>A</b>나 태클 버튼으로 공을 빼앗아요.</li><li><b>F</b>로 슛하고 <b>Z</b>를 누른 채 <b>F</b>를 누르면 감아차요.</li><li>경기는 <b>5분</b>이에요. 컴퓨터와 경기할 때만 일시정지할 수 있어요.</li></ul></dialog>
    <dialog ref={photoCredits} className="football-dialog credits-dialog" aria-labelledby="photo-title" onClose={closeDialog}><div><h2 id="photo-title">선수 사진 출처</h2><form method="dialog"><button type="submit" className="outline-button" aria-label="사진 출처 닫기"><X size={20} aria-hidden="true"/></button></form></div><p>위키미디어 공용의 사진을 얼굴 중심으로 자르고 크기를 바꿨어요. 편집본에도 원본과 같은 라이선스가 적용돼요.</p><ul>{[...new Map(teams.flatMap(team => team.lineup).map(p => [p.id,p])).values()].map(p => { const credit = portraitCredit(p.id); return <li key={p.id}><a href={credit.source}>{p.name} 원본</a> · {credit.author} · <a href={credit.link}>{credit.license}</a></li>; })}</ul></dialog>
  </div>;
}
