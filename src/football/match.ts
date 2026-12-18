import { SIDE_SIZE, type Team } from './teams';

export type Side = 0 | 1;
export type Direction = 'up' | 'down' | 'left' | 'right';
export type Command = 'pass' | 'shoot' | 'curl' | 'tackle' | 'dribble';
export type MoveOptions = { sprint?: boolean; autoDefense?: boolean; pressure?: boolean };
export type PlayerInput = { keys:ReadonlySet<Direction>; move:MoveOptions };
type Point = { x: number; y: number };
export type Runner = Point & { home: Point; side: Side; slot: number; id: string; name: string; number: number; facing: Point; stride: number; pace: number; vx: number; vy: number; previousX: number; previousY: number; tackle: number; dribble: number; dribbleWait: number };
type Ball = Point & { vx: number; vy: number; vz: number; owner: number | null; last: number; lock: number; recipient: number | null; shot: boolean; looseTime: number; height: number; spin: number };
type Phase = 'ready' | 'play' | 'goal' | 'end';
export type Match = {
  teams: [Team, Team]; runners: Runner[]; ball: Ball; phase: Phase;
  selected: number; clock: number; score: [number, number]; shots: [number, number];
  pressing: [number|null,number|null]; tackleWait: [number,number]; guestSelected: number; versus: boolean;
  passes: [number, number]; notice: string; noticeTime: number;
  goalWait: number; restartSide: Side; cpuWait: number; ownerTime: number; age: number; formation: number;
};

export const pitch = { width: 940, height: 518, left: 43, right: 897, top: 68, bottom: 450, middle: 470, center: 259, goal: 38, scale: .034 * Math.sqrt(10) };
export const MATCH_SECONDS = 300;
const gravity = 9.81 / pitch.scale;
const rollingResistance = 38;
const ballRadius = .145 / pitch.scale;
const keeperReaction = .13;
const spawns = [[72,259], [205,106], [168,208], [168,310], [205,412], [329,143], [269,259], [329,375], [417,119], [417,399], [420,259]];
const striker = SIDE_SIZE - 1;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const other = (s: Side): Side => s === 0 ? 1 : 0;
const facing = (side: Side) => side === 0 ? 1 : -1;
const vector = (x: number, y: number): Point => { const magnitude = Math.hypot(x, y); return magnitude ? { x: x / magnitude, y: y / magnitude } : { x: 0, y: 0 }; };
const axes = (keys: ReadonlySet<Direction>) => vector(Number(keys.has('right')) - Number(keys.has('left')), Number(keys.has('down')) - Number(keys.has('up')));

export const selectedFor = (match:Match,side:Side) => side===0?match.selected:match.guestSelected;
function select(match:Match,side:Side,index:number){if(side===0)match.selected=index;else match.guestSelected=index;}

export function createMatch(home: Team, away: Team, versus=false): Match {
  const match: Match = {
    teams: [home, away], runners: [], ball: { x: pitch.middle, y: pitch.center, vx: 0, vy: 0, vz: 0, owner: null, last: striker, lock: 0, recipient: null, shot: false, looseTime: 0, height: 0, spin: 0 },
    phase: 'ready', selected: striker, guestSelected: SIDE_SIZE+striker, versus, pressing: [null,null], tackleWait: [0,0], clock: MATCH_SECONDS, score: [0, 0], shots: [0, 0], passes: [0, 0],
    notice: '', noticeTime: 0, goalWait: 0, restartSide: 0, cpuWait: 0, ownerTime: 0, age: 0, formation: 0,
  };
  resetFormation(match, 0);
  return match;
}

function resetFormation(match: Match, kickoff: Side) {
  match.runners = match.teams.flatMap((team, side) => team.lineup.map((player, slot): Runner => {
    const [x, y] = spawns[slot];
    const home = { x: side === 0 ? x : pitch.width - x, y: side === 0 ? y : pitch.height - y };
    return { ...home, home, slot, side: side as Side, id: player.id, name: player.shortName, number: player.number, facing: { x: side === 0 ? 1 : -1, y: 0 }, stride: slot * .9, pace: 0, vx: 0, vy: 0, previousX: home.x, previousY: home.y, tackle: 0, dribble: 0, dribbleWait: 0 };
  }));
  const actor = kickoff * SIDE_SIZE + striker;
  match.runners[actor].x = pitch.middle - facing(kickoff) * 6;
  match.runners[actor].y = pitch.center;
  match.selected = striker;
  match.guestSelected=SIDE_SIZE+striker;
  match.tackleWait=[0,0];
  match.formation++;
  takeBall(match, actor, 1.0, true);
  match.cpuWait = 1.4;
}

export function startMatch(match: Match) {
  if (match.phase === 'ready') {
    match.phase = 'play';
    announce(match, '킥오프', 1.25);
  }
}

function announce(match: Match, text: string, duration = 1.15) { match.notice = text; match.noticeTime = duration; }

function foot(runner: Runner) {
  const touch=6 + .9*runner.pace*Math.cos(runner.stride*2) + (runner.dribble>0 ? 3 : 0);
  return { x: clamp(runner.x + runner.facing.x * touch, pitch.left + 2, pitch.right - 2), y: clamp(runner.y + runner.facing.y * touch, pitch.top + 2, pitch.bottom - 2) };
}

function takeBall(match: Match, index: number, grace = .94, reset = false) {
  const runner = match.runners[index];
  runner.dribble = 0;
  Object.assign(match.ball, { owner: index, last: index, vx: runner.vx, vy: runner.vy, vz: 0, lock: grace, recipient: null, shot: false, looseTime: 0, spin: 0 });
  if (reset) Object.assign(match.ball, foot(runner), { height: 0 });
  match.ownerTime = 0;
  match.pressing=[null,null];
  if (runner.side === 0 || match.versus) select(match,runner.side,index);
  else match.cpuWait = Math.max(match.cpuWait, .9);
}

function rankNearest(match: Match, side: Side, point: Point, outfield = false) {
  const options = [];
  for (let slot = outfield ? 1 : 0; slot < SIDE_SIZE; slot++) {
    const index = side * SIDE_SIZE + slot;
    const runner = match.runners[index];
    options.push({ index, runner, d: distance(runner, point) });
  }
  return options.sort((a,b) => a.d - b.d);
}

function choosePass(match: Match, from: number, direction: Point) {
  const runner = match.runners[from];
  const directed = Boolean(direction.x || direction.y);
  const aim = directed ? direction : { x: facing(runner.side), y: 0 };
  let best = -Infinity;
  let target = from;
  for (const [index, teammate] of match.runners.entries()) {
    if (index === from || teammate.side !== runner.side) continue;
    const dx = teammate.x - runner.x, dy = teammate.y - runner.y;
    const toward = vector(dx, dy);
    const open = Math.min(140, rankNearest(match, other(runner.side), teammate)[0].d);
    const score = (toward.x * aim.x + toward.y * aim.y) * (directed ? 132 : 55) - Math.hypot(dx,dy) * .24 + open * .28 - (teammate.slot === 0 ? 62 : 0);
    if (score > best) { best = score; target = index; }
  }
  return target;
}

function strike(match: Match, index: number, target: Point, speed: number, shot: boolean, recipient: number | null, spin = 0) {
  const p = match.runners[index];
  const b = match.ball;
  const range = distance(b,target);
  const duration = 2 * range / (speed + Math.sqrt(Math.max(speed * speed * .3, speed * speed - 2 * rollingResistance * range)));
  const heading = Math.atan2(target.y - b.y, target.x - b.x) - spin * Math.min(1.5, duration) * .40;
  Object.assign(b, { owner: null, last: index, vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed, vz: shot ? (spin ? 48 : 39) : 0, lock: .18, recipient, shot, looseTime: 0, height: 0, spin });
  match.cpuWait = .7;
  if (shot) match.shots[p.side]++;
  else match.passes[p.side]++;
}

function shotLane(match: Match, player: Runner, y: number) {
  const end = player.side===0?pitch.right:pitch.left;
  let clearance = 90;
  for (const defender of match.runners) {
    if (defender.side === player.side || (defender.x-player.x)*facing(player.side)<8) continue;
    const fraction = (defender.x - player.x) / (end - player.x);
    const pathY = player.y + (y - player.y) * fraction;
    clearance = Math.min(clearance, Math.abs(defender.y - pathY) - (defender.slot === 0 ? 21 : 13));
  }
  return clearance;
}

export function act(match: Match, command: Command, keys: ReadonlySet<Direction>, side:Side=0) {
  if (match.phase !== 'play'||side===1&&!match.versus) return false;
  const selected=selectedFor(match,side);
  if (command === 'dribble') {
    if (match.ball.owner !== selected) return false;
    const player = match.runners[selected];
    if (player.dribbleWait > 0) return false;
    const direction = axes(keys);
    if (direction.x || direction.y) player.facing = direction;
    player.dribble = .25;
    player.dribbleWait = .8;
    announce(match, `방향 전환 드리블 · ${player.name}`, .75);
    return true;
  }
  if (command === 'tackle') {
    const {ball}=match;
    if (match.tackleWait[side]>0 || (ball.owner!==null && match.runners[ball.owner].side===side)) return false;
    const p=match.runners[selected];
    p.tackle=.26;
    match.tackleWait[side]=.8;
    if (distance(p,ball)<30) {
      const toward=vector(ball.x-p.x,ball.y-p.y);
      if(toward.x||toward.y){p.facing.x=toward.x;p.facing.y=toward.y;}
    }
    announce(match, `태클 시도 · ${p.name}`, .8);
    return true;
  }
  if (match.ball.owner !== null && match.runners[match.ball.owner].side === side) {
    const index = match.ball.owner;
    const player = match.runners[index];
    if (command === 'pass') {
      const to = choosePass(match, index, axes(keys));
      if (to === index) return false;
      passTo(match, index, to);
      announce(match, `패스 · ${match.runners[to].name}`);
    } else {
      const curl = command === 'curl';
      const direction = axes(keys).y;
      const high = pitch.center - 30, low = pitch.center + 30;
      const y = direction < -.12 ? high : direction > .12 ? low : shotLane(match, player, high) >= shotLane(match, player, low) ? high : low;
      strike(match, index, { x: side===0?pitch.right+1:pitch.left-1, y }, curl ? 340 : 395, true, null, curl ? (y < pitch.center ? .64 : -.64)*facing(side) : 0);
      announce(match, `${curl ? '감아차기' : '슛'} · ${player.name}`);
    }
    return true;
  }
  if (command === 'pass') {
    if (match.ball.recipient !== null && match.runners[match.ball.recipient].side === side) return false;
    const closest = rankNearest(match, side, match.ball, true);
    const next = closest[0].index === selected ? closest[1] : closest[0];
    select(match,side,next.index);
    if (match.pressing[side] === next.index) match.pressing[side] = null;
    announce(match, `선수 전환 · ${next.runner.name}`);
    return true;
  }
  return false;
}

function passTo(match: Match, from: number, to: number) {
  const b = match.ball, receiver = match.runners[to];
  const range = distance(b, receiver);
  const lead = clamp(range / 790, .08, .31);
  const target = { x: clamp(receiver.x + receiver.vx * lead, pitch.left + 18, pitch.right - 18), y: clamp(receiver.y + receiver.vy * lead, pitch.top + 18, pitch.bottom - 18) };
  strike(match, from, target, clamp(range * .76 + 104, 165, 275), false, to);
}

function drift(p: Runner, target: Point, speed: number, dt: number) {
  const d = distance(p, target);
  if (d < .25) return;
  const toward = vector(target.x - p.x, target.y - p.y);
  const step = Math.min(d, speed * dt);
  p.x = clamp(p.x + toward.x * step, pitch.left + 10, pitch.right - 10);
  p.y = clamp(p.y + toward.y * step, pitch.top + 10, pitch.bottom - 10);
  faceToward(p, toward, dt);
}

function faceToward(p: Runner, toward: Point, dt: number) {
  const current = Math.atan2(p.facing.y, p.facing.x);
  const next = Math.atan2(toward.y, toward.x);
  const delta = Math.atan2(Math.sin(next - current), Math.cos(next - current));
  const angle = current + delta * (1 - Math.exp(-22 * dt));
  p.facing.x = Math.cos(angle); p.facing.y = Math.sin(angle);
}

function moveCpuCarrier(match: Match, index: number, dt: number) {
  const p = match.runners[index];
  const opponent = rankNearest(match, 0, p, true)[0];
  if (p.slot === 0 && match.ownerTime > 1.2) {
    const to = choosePass(match, index, { x: -1, y: p.y < pitch.center ? 1 : -1 });
    passTo(match, index, to);
    announce(match, '상대 골키퍼의 패스');
    return;
  }
  if (p.slot === 0) return;
  if (p.x < 254 && Math.abs(p.y - pitch.center) < 131 && match.cpuWait <= 0 && match.ownerTime > 1.3) {
    strike(match, index, { x: pitch.left - 1, y: pitch.center + (p.y >= pitch.center ? -29 : 29) }, 325, true, null);
    announce(match, `상대 슛 · ${p.name}`);
    return;
  }
  if (p.x > 344 && opponent.d < 52 && match.ownerTime > 1.65 && match.cpuWait <= 0) {
    const to = choosePass(match, index, { x: -1, y: p.y < pitch.center ? .4 : -.4 });
    if (match.runners[to].x < p.x - 42) { passTo(match, index, to); return; }
  }
  const dodge = opponent.d < 98 ? (opponent.runner.y <= p.y ? 55 : -55) : Math.sin(match.age * 1.35) * 42;
  drift(p, { x: p.x - 112, y: clamp(pitch.center + dodge + (p.y - pitch.center) * .35, pitch.top + 32, pitch.bottom - 32) }, 51, dt);
}

function moveControlled(match:Match,side:Side,keys:ReadonlySet<Direction>,dt:number,options:MoveOptions){
  const owner = match.ball.owner;
  const selected=selectedFor(match,side),control=match.runners[selected];
  const manual = axes(keys);
  const pressure = options.pressure && !manual.x && !manual.y && (owner === null || match.runners[owner].side !== side);
  const target = owner === null ? match.ball : match.runners[owner];
  const gap = distance(target, control);
  const lunge=control.tackle>.12;
  const burst = owner === selected && control.dribble > 0;
  const motion = lunge || burst ? control.facing : pressure ? vector(target.x + target.vx*.12 - control.x, target.y + target.vy*.12 - control.y) : manual;
  const pace = burst ? 101 : lunge ? 76 : pressure ? Math.min(87, gap * 9) : options.sprint ? (owner === selected ? 83 : 94) : (owner === selected ? 53 : 63);
  const weight = 1 - Math.exp(-19 * dt);
  const steerX = control.vx + (motion.x * pace - control.vx) * weight;
  const steerY = control.vy + (motion.y * pace - control.vy) * weight;
  control.x = clamp(control.x + steerX * dt, pitch.left + 10, pitch.right - 10);
  control.y = clamp(control.y + steerY * dt, pitch.top + 10, pitch.bottom - 10);
  if (motion.x || motion.y) faceToward(control, motion, dt);
}

function moveRunners(match:Match,keys:ReadonlySet<Direction>,dt:number,options:MoveOptions,guest?:PlayerInput){
  for (const p of match.runners) { p.previousX = p.x; p.previousY = p.y; }
  moveControlled(match,0,keys,dt,options);
  if(match.versus&&guest)moveControlled(match,1,guest.keys,dt,guest.move);
  const owner=match.ball.owner;
  const possession = owner === null ? null : match.runners[owner].side;
  const carrier = owner===null?null:match.runners[owner];
  const estimate = carrier && { x: carrier.x + carrier.vx*.16, y: carrier.y + carrier.vy*.16 };
  const cover=[-1,-1];
  for(const side of [0,1] as const){
    const auto=side===0?options.autoDefense:match.versus&&guest?.move.autoDefense;
    if(auto&&carrier&&estimate&&possession!==side){
      const support=rankNearest(match,side,estimate,true).filter(({index})=>index!==selectedFor(match,side));
      const prior=support.find(({index})=>index===match.pressing[side]);
      match.pressing[side]=prior&&prior.d<support[0].d+24?prior.index:support[0].index;
      cover[side]=support.find(({index})=>index!==match.pressing[side])?.index??-1;
    }else match.pressing[side]=null;
  }
  const chaser=!match.versus&&possession!==1?rankNearest(match,1,match.ball,true)[0].index:-1;

  match.runners.forEach((p, index) => {
    if (index === match.selected || match.versus&&index===match.guestSelected) return;
    if (!match.versus && p.side === 1 && index === owner) { moveCpuCarrier(match, index, dt); return; }
    if (owner === null && index === match.ball.recipient) {
      const b = match.ball;
      const lead = clamp(distance(p, b) / 780, .04, .24);
      const incoming = { x: b.x + b.vx * lead, y: b.y + b.vy * lead };
      const desired = { x: p.x * .45 + incoming.x * .55, y: p.y * .45 + incoming.y * .55 };
      drift(p, desired, 49, dt);
      return;
    }
    if (p.slot === 0) {
      const b = match.ball;
      const approaching = b.owner === null && b.shot && (p.side === 0 ? b.vx < 0 : b.vx > 0);
      const localThreat = p.side === 0 ? b.x < 310 : b.x > 630;
      // A keeper can block from where they stand, but cannot read the shot instantly.
      if (approaching && b.looseTime < keeperReaction) return;
      const sampleY = b.y + (approaching && localThreat ? b.vy * .065 : 0);
      const shift = clamp((sampleY - pitch.center) * (localThreat ? .70 : .15), -28, 28);
      const desired = { x: p.home.x + (localThreat && b.owner !== null ? facing(p.side) * 6 : 0), y: pitch.center + shift };
      drift(p, desired, approaching ? 42 : 34, dt);
      return;
    }
    if (carrier && estimate && (index===match.pressing[p.side] || index===cover[p.side])) {
      if (index === match.pressing[p.side]) {
        // Approach slightly goal-side so the player closes the driving lane.
        drift(p, { x: estimate.x-4*facing(p.side), y: estimate.y }, 68, dt);
      } else {
        const outlet = rankNearest(match,other(p.side),p,true).find(({ runner }) => runner !== carrier)?.runner;
        if (outlet) {
          drift(p, { x: outlet.x*.68 + estimate.x*.32, y: outlet.y*.68 + estimate.y*.32 }, 54, dt);
        }
      }
      return;
    }
    if (index === chaser) {
      const mark = owner !== null && match.runners[owner].side === 0 ? match.runners[owner] : match.ball;
      const press = owner !== null && match.runners[owner].side === 0;
      const settle = press ? { x: Math.max(mark.x + 7, match.ball.x + 4), y: match.ball.y } : { x: mark.x + match.ball.vx * .11, y: mark.y + match.ball.vy * .11 };
      drift(p, settle, press ? 56 : 64, dt);
      return;
    }
    const upfield = (possession === p.side ? 46 : -25) * facing(p.side);
    const open = p.slot >= 8 ? 18 * facing(p.side) : 0;
    const target = { x: clamp(p.home.x + (match.ball.x - pitch.middle) * .35 + upfield + open,pitch.left+35,pitch.right-35), y: clamp(p.home.y + (match.ball.y - pitch.center) * .12,pitch.top+20,pitch.bottom-20) };
    drift(p, target, match.versus||!p.side?51:47, dt);
  });

  for (const p of match.runners) {
    p.tackle=Math.max(0,p.tackle-dt);
    p.dribble=Math.max(0,p.dribble-dt);
    p.dribbleWait=Math.max(0,p.dribbleWait-dt);
    p.vx = (p.x - p.previousX) / dt; p.vy = (p.y - p.previousY) / dt;
    const moved = Math.hypot(p.x - p.previousX, p.y - p.previousY);
    p.stride += moved * .19;
    p.pace += (clamp(moved / (dt * 93),0,1) - p.pace) * (1 - Math.exp(-13 * dt));
  }
}

function goal(match: Match, side: Side) {
  match.score[side]++;
  match.phase = 'goal';
  match.goalWait = 1.65;
  match.restartSide = other(side);
  const scorer = match.runners[match.ball.last];
  announce(match, `${match.versus?`${match.teams[side].name} 득점!`:side===0?'골!':'상대 득점'} · ${scorer.name}`, 1.65);
  match.ball.vx = 0; match.ball.vy = 0;
}

function restart(match: Match, side: Side, spot: Point, message: string, keeper = false) {
  const index = keeper ? side * SIDE_SIZE : rankNearest(match, side, spot, true)[0].index;
  const actor = match.runners[index];
  if (!keeper) {
    actor.x = clamp(spot.x, pitch.left + 20, pitch.right - 20);
    actor.y = clamp(spot.y, pitch.top + 20, pitch.bottom - 20);
    actor.facing = { x: facing(side), y: 0 };
  }
  match.formation++;
  takeBall(match, index, 1.0, true);
  announce(match, `${match.versus?match.teams[side].short:side===0?'우리 팀':'상대 팀'} ${message}`);
}

function stepBall(match: Match, dt: number) {
  const b = match.ball;
  b.lock = Math.max(0, b.lock - dt);
  if (b.owner !== null) {
    const runner = match.runners[b.owner];
    const next = foot(runner);
    const response = 1 - Math.exp(-32 * dt);
    b.vx += (clamp(runner.vx + (next.x - b.x)*20,-260,260) - b.vx) * response;
    b.vy += (clamp(runner.vy + (next.y - b.y)*20,-260,260) - b.vy) * response;
    b.x = clamp(b.x + b.vx * dt, pitch.left+2, pitch.right-2);
    b.y = clamp(b.y + b.vy * dt, pitch.top+2, pitch.bottom-2);
    b.height *= Math.exp(-25 * dt);
    const reach=distance(runner,b);
    const carryReach = runner.dribble > 0 ? 11 : 9;
    if(reach>carryReach){b.x=runner.x+(b.x-runner.x)*carryReach/reach;b.y=runner.y+(b.y-runner.y)*carryReach/reach;}
    const defending=other(runner.side), defenderIndex=selectedFor(match,defending),defender=match.runners[defenderIndex];
    if((match.versus||defending===0) && defender.tackle>.06 && match.ownerTime>.20 && distance(defender,b)<16 && distance(defender,runner)<24){
      takeBall(match,defenderIndex,1);
      announce(match,`태클 성공 · ${defender.name}`);
      return;
    }
    if (b.lock > 0 || runner.dribble > 0 || match.ownerTime < 1.1) return;
    const challengers = rankNearest(match, other(runner.side), runner, true);
    const cpu=!match.versus&&defending===1;
    const challenger = challengers.find(({ index, d, runner: marker }) =>
      (cpu || index === defenderIndex || index === match.pressing[defending]) && d < 13
      && distance(marker, b) < 7
      && (marker.x-runner.x)*runner.facing.x + (marker.y-runner.y)*runner.facing.y > 1);
    if (challenger) {
      const assisted = challenger.index === match.pressing[defending];
      takeBall(match, challenger.index, 1);
      announce(match, cpu ? '상대가 공을 빼앗았어요' : `${challenger.runner.name} · ${assisted ? '자동 수비로 탈취' : '공 탈취'}`);
    }
    return;
  }

  const flying = b.height > 0 || b.vz > 0;
  if (flying) {
    b.vz -= gravity * dt;
    b.height += b.vz * dt;
    if (b.height <= 0) {
      b.height = 0;
      b.vz = b.vz < -13 ? -b.vz * .32 : 0;
      b.vx *= .85; b.vy *= .85;
    }
  }
  const speed = Math.hypot(b.vx,b.vy);
  if (b.spin) {
    const angle = b.spin * (flying ? 1 : .27) * dt, vx = b.vx;
    b.vx = vx * Math.cos(angle) - b.vy * Math.sin(angle);
    b.vy = vx * Math.sin(angle) + b.vy * Math.cos(angle);
    b.spin *= Math.exp(-(flying ? .35 : 2.4) * dt);
    if (Math.abs(b.spin) < .025 || speed < 20) b.spin = 0;
  }
  b.x += b.vx * dt; b.y += b.vy * dt; b.looseTime += dt;
  const friction = speed > 0 ? Math.max(0,1-(flying ? 9 : rollingResistance)*dt/speed) * Math.exp(-.06*dt) : 0;
  b.vx *= friction; b.vy *= friction;
  const goalLine = b.x > pitch.right || b.x < pitch.left;
  if (goalLine && Math.abs(b.y - pitch.center) < pitch.goal - ballRadius && (b.height + ballRadius * 2) * pitch.scale < 2.48) {
    goal(match, b.x > pitch.right ? 0 : 1);
    return;
  }
  if (goalLine || b.y < pitch.top || b.y > pitch.bottom) {
    const defended: Side = b.x > pitch.right ? 1 : 0;
    const last = match.runners[b.last].side;
    if (goalLine && last !== defended) restart(match, defended, b, '골킥', true);
    else restart(match, other(last), b, goalLine ? '코너킥' : '스로인');
    return;
  }
  const candidates = match.runners.map((runner, index) => ({ index, runner, d: distance(runner, b) })).sort((a, z) => a.d - z.d);
  const wasShot = b.shot;
  const fastShot = wasShot && Math.hypot(b.vx,b.vy) > 238;
  for (const { runner, index, d } of candidates) {
    const keeper = runner.slot === 0;
    if (b.height * pitch.scale > (keeper ? (wasShot ? 1.76 : 1.9) : 1.25)) continue;
    if (index === b.last && (b.lock > 0 || b.looseTime < .34)) continue;
    const threshold = keeper ? (fastShot ? 12 : wasShot ? 14 : 16) : fastShot ? 8 : index === b.recipient ? 15 : 9;
    if (d >= threshold) continue;
    takeBall(match, index);
    if (keeper && wasShot) announce(match, `선방 · ${runner.name}`);
    break;
  }
  if (b.owner === null && b.recipient !== null && b.looseTime > 2.4) b.recipient = null;
  if (b.owner === null && b.looseTime > 3.1 && Math.hypot(b.vx, b.vy) < 125) {
    const target = candidates.find(({ runner }) => runner.slot !== 0);
    if (target && (target.runner.side===1&&!match.versus||target.index!==selectedFor(match,target.runner.side))) drift(target.runner, b, 62, dt);
  }
}

export function tick(match: Match, dt: number, keys: ReadonlySet<Direction>, options: MoveOptions = {}, guest?:PlayerInput) {
  if (match.phase === 'ready' || match.phase === 'end') return;
  match.age += dt;
  match.noticeTime -= dt;
  if (match.noticeTime <= 0) match.notice = '';
  if (match.phase === 'goal') {
    match.ball.height *= Math.exp(-16 * dt);
    match.goalWait -= dt;
    if (match.goalWait <= 0) {
      resetFormation(match, match.restartSide);
      match.phase = 'play';
      announce(match, '킥오프');
    }
    return;
  }
  match.clock = Math.max(0, match.clock - dt);
  if (match.clock === 0) { match.phase = 'end'; announce(match, '경기 종료'); return; }
  match.ownerTime += dt;
  for(const side of [0,1] as const)match.tackleWait[side]=Math.max(0,match.tackleWait[side]-dt);
  match.cpuWait -= dt;
  moveRunners(match, keys, dt, options, guest);
  stepBall(match, dt);
}

export const clockText = (seconds: number) => {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};
