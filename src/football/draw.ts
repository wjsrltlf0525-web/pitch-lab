import { pitch as field, type Match, type Runner } from './match';

type Ctx = CanvasRenderingContext2D;
type Pose = { x: number; y: number; angle: number; stride: number; pace: number };
export type MatchFrame = { formation: number; players: Pose[]; ball: { x: number; y: number; height: number } };
export function captureFrame(match: Match, frame: MatchFrame) {
  frame.formation = match.formation;
  match.runners.forEach((p, index) => {
    const pose = frame.players[index] ?? (frame.players[index] = { x: 0, y: 0, angle: 0, stride: 0, pace: 0 });
    pose.x = p.x; pose.y = p.y; pose.angle = Math.atan2(p.facing.y, p.facing.x);
    pose.stride = p.stride; pose.pace = p.pace;
  });
  frame.ball.x = match.ball.x; frame.ball.y = match.ball.y; frame.ball.height = match.ball.height;
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const line = (ctx: Ctx, points: [number, number][]) => {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
};
const circle = (ctx: Ctx, x: number, y: number, r: number) => {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI);
};

function goalNet(ctx: Ctx, x: number, sign: number) {
  const { center, goal } = field;
  const y = center - goal, depth = 24;
  const left = sign < 0 ? x - depth : x;
  ctx.fillStyle = '#132d35';
  ctx.fillRect(left, y, depth, goal * 2);
  ctx.strokeStyle = '#bff4d34a'; ctx.lineWidth = 1;
  for (let i = 5; i < 2 * goal; i += 8) line(ctx, [[left, y + i], [left + depth, y + i]]);
  for (let i = 5; i < depth; i += 6) line(ctx, [[left + i, y], [left + i, y + goal * 2]]);
  ctx.strokeStyle = '#e9ffe9'; ctx.lineWidth = 2.6;
  line(ctx, [[x, y], [x + depth * sign, y], [x + depth * sign, y + goal * 2], [x, y + goal * 2]]);
  for (const post of [y, y + goal * 2]) { ctx.fillStyle = '#fff'; circle(ctx, x, post, 3.5); ctx.fill(); }
}

export function drawGround(ctx: Ctx) {
  const { width, height, left, right, top, bottom, middle, center } = field;
  ctx.fillStyle = '#102c2b'; ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 13; i++) {
    const w = width / 13;
    ctx.fillStyle = i % 2 ? '#215d46' : '#28694e'; ctx.fillRect(Math.floor(i * w), 15, Math.ceil(w), height - 30);
  }
  const wash = ctx.createRadialGradient(middle, center - 80, 5, middle, center, width * .61);
  wash.addColorStop(0,'#83cb7140'); wash.addColorStop(.64,'#113b2510'); wash.addColorStop(1,'#071a33ac');
  ctx.fillStyle = wash; ctx.fillRect(0,0,width,height);
  ctx.strokeStyle = '#bfeaba0c';ctx.lineWidth = 1;
  for (let y = 17; y < height; y += 4) line(ctx, [[0,y], [width,y]]);
  ctx.strokeStyle = '#d9f5ceac'; ctx.lineWidth = 2.25;
  ctx.strokeRect(left, top, right - left, bottom - top);
  line(ctx, [[middle, top], [middle, bottom]]);
  circle(ctx, middle, center, 64); ctx.stroke();
  ctx.fillStyle = '#d9f5cee0'; circle(ctx, middle, center, 3.6); ctx.fill();
  for (const sign of [1,-1]) {
    const end = sign === 1 ? left : right;
    const start = (len: number) => sign === 1 ? end : end - len;
    ctx.strokeRect(start(133), center - 115, 133, 230);
    ctx.strokeRect(start(48), center - 83, 48, 166);
    circle(ctx, end + sign * 93, center, 3); ctx.fill();
    ctx.beginPath();
    ctx.arc(end + sign * 86, center, 74, sign === 1 ? -.88 : Math.PI-.88, sign === 1 ? .88 : Math.PI+.88);
    ctx.stroke();
    for (const y of [top,bottom]) {
      ctx.beginPath(); ctx.arc(end,y,11,y === top ? (sign === 1 ? 0 : Math.PI/2) : (sign === 1 ? -Math.PI/2 : Math.PI),y === top ? (sign === 1 ? Math.PI/2 : Math.PI) : (sign === 1 ? 0 : 3*Math.PI/2)); ctx.stroke();
      ctx.fillStyle = '#d0ff75'; ctx.fillRect(end-2,y-2,4,4);
    }
    goalNet(ctx,end,-sign);
    ctx.strokeStyle = '#d9f5ceac'; ctx.lineWidth = 2.25; ctx.fillStyle = '#d9f5cee0';
  }
}

const looks: Record<string, [string, string]> = {
  haaland: ['#f2bd9c','#e5c277'], son: ['#e2a279','#211e26'], raya: ['#bf8466','#392720'],
  mbappe: ['#a36b51','#1e1d24'], dembele: ['#a06549','#171a23'], courtois: ['#ecc0a3','#513727'],
  messi: ['#e0a27d','#493127'], vinicius: ['#aa684f','#211e26'], bounou: ['#d3936d','#272027'],
  ronaldo: ['#c9926d','#332722'], yamal: ['#c98e63','#bc8d4b'],
};
function shape(ctx: Ctx, color: string, ...points: [number, number][]) {
  ctx.fillStyle = color;
  ctx.beginPath(); points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y)); ctx.closePath(); ctx.fill();
}

function athlete(ctx: Ctx, runner: Runner, pose: Pose, color: string, active: boolean, receiver: boolean, scale: number) {
  const { x,y,angle,stride,pace } = pose;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const swing = Math.sin(stride)*pace, bob = Math.abs(Math.cos(stride))*pace*2;
  const lean = dx*(1 + pace*2.7), width = 8 + Math.abs(dy)*2;
  const [skin,hair] = looks[runner.id] ?? ['#dca07c','#342724'];
  const keeper = runner.slot === 0;
  const shirt = keeper ? '#ffd363' : color;
  ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const stroke = (color: string, width: number, ...points: [number, number][]) => { ctx.strokeStyle = color; ctx.lineWidth = width; line(ctx,points); };
  ctx.fillStyle = '#071d27a3'; ctx.beginPath(); ctx.ellipse(4,3,15,6,0,0,2*Math.PI); ctx.fill();
  if (active || receiver) {
    ctx.strokeStyle = active ? '#eaffad' : '#efffcea8'; ctx.lineWidth = 1.65;
    if (receiver) ctx.setLineDash([3,3]);
    ctx.beginPath(); ctx.ellipse(0,2,15,7,0,0,2*Math.PI); ctx.stroke(); ctx.setLineDash([]);
  }
  function leg(side: number) {
    const step = swing*side;
    const hip: [number, number] = [lean*.45+side*4,-15-bob];
    const knee: [number, number] = [side*4+step*7*dx,-8-bob+step*2.5*dy];
    const ankle: [number, number] = [side*6+step*12*dx,-1+step*5*dy-Math.max(0,step)*3];
    stroke('#142136',7,hip,knee); stroke('#36435b',4.8,hip,knee);
    stroke('#172639',5.5,knee,ankle); stroke(shirt,3.5,knee,ankle);
    stroke('#101a2a',4,ankle,[ankle[0]+dx*4,ankle[1]+dy*2]);
  }
  function arm(side: number) {
    const step = -swing*side;
    const shoulder: [number, number] = [lean+side*width*.76,-29-bob];
    const elbow: [number, number] = [lean+side*(width+2)+step*4*dx,-22-bob+step*3*dy];
    const hand: [number, number] = [elbow[0]+dx*(1+step*4),elbow[1]+5-step*2];
    stroke('#152337',6.5,shoulder,elbow,hand); stroke(shirt,4.8,shoulder,elbow); stroke(keeper ? '#f5ffff' : skin,3.4,elbow,hand);
  }
  const far = dx >= 0 ? -1 : 1;
  leg(far); arm(far); leg(-far);
  const top = -33-bob, hem = -16-bob;
  shape(ctx,'#182639',[lean-width-1,top+3],[lean-5,top-1],[lean+5,top-1],[lean+width+1,top+3],[lean+6,hem+1],[lean-6,hem+1]);
  shape(ctx,shirt,[lean-width,top+3],[lean-5,top],[lean+5,top],[lean+width,top+3],[lean+5,hem],[lean-5,hem]);
  shape(ctx,'#263e5f40',[lean+dx,top],[lean+width,top+3],[lean+5,hem],[lean-1,hem]);
  stroke(keeper ? color : '#fff9',2,[lean-width*.7,top+3],[lean+width*.7,top+3]);
  ctx.font = '900 8px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#17253a';
  ctx.fillText(String(runner.number),lean,top+10);
  arm(-far);
  const hx = lean+dx*1.4, hy = -40-bob;
  ctx.fillStyle = '#182639'; circle(ctx,hx,hy,8.7); ctx.fill();
  ctx.fillStyle = skin; circle(ctx,hx,hy+.5,7.6); ctx.fill();
  ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(hx-dx*.7,hy-(dy < -.4 ? .6 : 3.6),7.6,dy < -.4 ? 7.7 : 4.5,0,0,2*Math.PI); ctx.fill();
  if (dy >= -.4) { ctx.fillStyle = '#20232d'; circle(ctx,hx+dx*3-1.2,hy+1,.85); ctx.fill(); }
  if (active) {
    const markerY = Math.max(hy-16, (4-y)/scale);
    shape(ctx,'#102736',[hx-7,markerY],[hx+7,markerY],[hx,markerY+8]);
    shape(ctx,'#edffb0',[hx-4.5,markerY+1],[hx+4.5,markerY+1],[hx,markerY+6]);
  }
  ctx.restore();
}

export function drawMatch(ctx: Ctx, ground: HTMLCanvasElement, match: Match, small: boolean, previous?: MatchFrame, alpha = 1) {
  ctx.drawImage(ground,0,0,field.width,field.height);
  const b = match.ball;
  const past = previous?.formation === match.formation ? previous : undefined;
  const bx = mix(past?.ball.x ?? b.x,b.x,alpha), by = mix(past?.ball.y ?? b.y,b.y,alpha);
  const lift = mix(past?.ball.height ?? b.height,b.height,alpha);
  const poses = match.runners.map((runner,index) => {
    const old = past?.players[index], angle = Math.atan2(runner.facing.y,runner.facing.x);
    const delta = old ? angle-old.angle : 0;
    return { runner, index, x: mix(old?.x ?? runner.x,runner.x,alpha), y: mix(old?.y ?? runner.y,runner.y,alpha),
      angle: old ? old.angle+Math.atan2(Math.sin(delta),Math.cos(delta))*alpha : angle,
      stride: mix(old?.stride ?? runner.stride,runner.stride,alpha), pace: mix(old?.pace ?? runner.pace,runner.pace,alpha) };
  });
  const player = poses[match.selected];
  ctx.fillStyle = '#08182888'; ctx.beginPath(); ctx.ellipse(bx+2,by+2,small ? 9 : 6.7,3,0,0,2*Math.PI); ctx.fill();
  poses.sort((a,z) => a.y-z.y).forEach(p => athlete(ctx,p.runner,p,match.teams[p.runner.side].color,p.index === match.selected,p.index === b.recipient && p.runner.side === 0,small ? 1.53 : 1.18));
  if (player) {
    const label = player.runner.name;
    const font = small ? 23 : 14;
    ctx.font = `800 ${font}px 'Pretendard Variable', system-ui, sans-serif`;
    const w = ctx.measureText(label).width + font*1.05;
    const labelY = Math.min(field.height-font*1.55,player.y+10);
    const labelX = Math.min(field.right-w/2,Math.max(field.left+w/2,player.x));
    ctx.fillStyle = '#101b2eea'; ctx.beginPath(); ctx.roundRect(labelX-w/2,labelY,w,font*1.5,5); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f6fff3'; ctx.fillText(label,labelX,labelY+font*.77);
  }
  const size = small ? 8 : 6, ballY = by-lift-1;
  ctx.fillStyle = '#fffbf0';circle(ctx,bx,ballY,size); ctx.fill();ctx.strokeStyle='#283d49'; ctx.lineWidth=1.2; ctx.stroke();
  shape(ctx,'#213142',[bx,ballY-size*.59],[bx+size*.55,ballY-size*.17],[bx+size*.32,ballY+size*.5],[bx-size*.36,ballY+size*.5],[bx-size*.54,ballY-size*.19]);
}
