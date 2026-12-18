import * as T from 'three';
import { pitch as f, selectedFor, type Match, type Side } from './match';
import { buildStadium, worldX, worldZ } from './stadium3d';
import { playerFactory } from './player3d';

export type Frame = { formation: number; runners: { x:number;y:number;angle:number;stride:number;pace:number }[]; x:number;y:number;h:number };
export const newFrame = (): Frame => ({formation:0,runners:[],x:0,y:0,h:0});
export function captureFrame(match: Match, frame: Frame) {
  frame.formation=match.formation;
  match.runners.forEach((p,i)=>{
    const pose= frame.runners[i] ?? (frame.runners[i]={x:0,y:0,angle:0,stride:0,pace:0});
    pose.x=p.x;pose.y=p.y;pose.angle=Math.atan2(p.facing.y,p.facing.x);pose.stride=p.stride;pose.pace=p.pace;
  });
  frame.x=match.ball.x;frame.y=match.ball.y;frame.h=match.ball.height;
}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;

export function createArena(canvas: HTMLCanvasElement, playerTag: HTMLElement) {
  const context = canvas.getContext('webgl2', {antialias:true,alpha:false, powerPreference:'high-performance'});
  if(!context) return null;
  const scene=new T.Scene(); buildStadium(scene);
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true});
  renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
  const camera=new T.PerspectiveCamera(48,1,.07,200);
  const makePlayer=playerFactory(), athletes: ReturnType<typeof makePlayer>[]=[];
  const football = new T.Group(); scene.add(football);
  const shell = new T.Mesh(new T.SphereGeometry(.145,20,14),new T.MeshStandardMaterial({color:'#fcfff7',roughness:.55}));football.add(shell);
  const patch=new T.CircleGeometry(.055,5), black=new T.MeshStandardMaterial({color:'#222b35',roughness:.53});
  const ico=new T.IcosahedronGeometry(1,0);
  const positions=ico.getAttribute('position'), seen=new Set<string>(), normal=new T.Vector3(0,0,1);
  for(let i=0;i<positions.count;i++){
    const p=new T.Vector3().fromBufferAttribute(positions,i), key=p.toArray().join(':');
    if(seen.has(key))continue;
    seen.add(key);const tile=new T.Mesh(patch,black);tile.position.copy(p).multiplyScalar(.138);tile.quaternion.setFromUnitVectors(normal,p);football.add(tile);
  }
  ico.dispose();
  const ballShadow=new T.Mesh(new T.CircleGeometry(.175,20),new T.MeshBasicMaterial({color:'#1b3429',transparent:true,opacity:.37,depthWrite:false}));
  ballShadow.rotation.x=-Math.PI/2;scene.add(ballShadow);
  const carrierHalo=new T.Mesh(new T.RingGeometry(.68,.85,40),new T.MeshBasicMaterial({color:'#cefc8c',side:T.DoubleSide}));
  carrierHalo.rotation.x=-Math.PI/2;scene.add(carrierHalo);
  const trailPoints=new Float32Array(27*3), trailGeometry=new T.BufferGeometry();
  trailGeometry.setAttribute('position',new T.BufferAttribute(trailPoints,3).setUsage(T.DynamicDrawUsage));
  const trail = new T.Line(trailGeometry,new T.LineBasicMaterial({color:'#f8e9a9',transparent:true,opacity:.62}));
  trail.frustumCulled=false;scene.add(trail);
  let samples=0,sampleAt=-1,lastShot=-1;
  let oldX=0,oldZ=0,lastMatch:Match|undefined,lastFormation=0,lastReady=false;
  const rollAxis=new T.Vector3(), rollMoment=new T.Quaternion();
  let centerX=0,centerZ=0;
  const screenPoint=new T.Vector3();
  let aspect=1;
  function resize(width:number,height:number) {
    if(!width||!height)return;
    aspect=width/height;camera.aspect=aspect;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,width<600?1.5:1.55));renderer.setSize(width,height,false);
  }
  function draw(match:Match,previous:Frame,alpha:number,dt:number,reduced:boolean,side:Side=0){
    const prior=previous.formation===match.formation?previous:undefined;
    const changed=lastMatch!==match||lastFormation!==match.formation;
    const ready=match.phase==='ready';
    const localIndex=selectedFor(match,side);
    match.runners.forEach((p,i)=>{
      let m=athletes[i];
      if(!m){m=athletes[i]=makePlayer(p.number);scene.add(m.root);}
      const old=prior?.runners[i],heading=Math.atan2(p.facing.y,p.facing.x),diff=heading-(old?.angle??heading);
      const angle=(old?.angle??heading)+Math.atan2(Math.sin(diff),Math.cos(diff))*alpha;
      m.root.position.set(worldX(lerp(old?.x??p.x,p.x,alpha)),0,worldZ(lerp(old?.y??p.y,p.y,alpha)));
      m.ring.visible=i===localIndex||i===match.ball.recipient&&p.side===side;
      m.update(p,match.teams[p.side],angle,lerp(old?.stride??p.stride,p.stride,alpha),lerp(old?.pace??p.pace,p.pace,alpha));
    });
    const ball=match.ball;
    carrierHalo.visible=ball.owner!==null && match.phase==='play';
    if(ball.owner!==null){
      carrierHalo.position.copy(athletes[ball.owner].root.position);carrierHalo.position.y=.024;
      carrierHalo.material.color.set(match.runners[ball.owner].side===side?'#cefc8c':'#ff9c84');
    }
    const bx=worldX(lerp(prior?.x??ball.x,ball.x,alpha)),bz=worldZ(lerp(prior?.y??ball.y,ball.y,alpha));
    football.position.set(bx,.145+lerp(prior?.h??ball.height,ball.height,alpha)*f.scale,bz);
    if(!changed){
      const dx=bx-oldX,dz=bz-oldZ,travel=Math.hypot(dx,dz);
      if(travel>0.0001){
        const airborne=football.position.y>.155;
        rollAxis.set(dz,0,-dx).multiplyScalar(1/travel);
        rollMoment.setFromAxisAngle(rollAxis,travel/.145*(airborne?.24:1));
        football.quaternion.premultiply(rollMoment);
      }
    }else football.quaternion.identity();
    oldX=bx;oldZ=bz;
    ballShadow.position.set(bx+.08,.019,bz+.075);
    trail.visible=Boolean(ball.spin&&ball.owner===null&&match.phase==='play');
    if(!trail.visible||changed||ball.looseTime<lastShot){samples=0;sampleAt=-1;}
    lastShot=ball.looseTime;
    if(trail.visible&&ball.looseTime-sampleAt>.017){
      if(samples===27)trailPoints.copyWithin(0,3);else samples++;
      football.position.toArray(trailPoints,(samples-1)*3);trailGeometry.attributes.position.needsUpdate=true;trailGeometry.setDrawRange(0,samples);
      sampleAt=ball.looseTime;
    }
    const selected=athletes[localIndex].root.position;
    const towardX=ready?0:T.MathUtils.clamp(bx*.78+selected.x*.22,-32,32);
    const towardZ=ready?0:T.MathUtils.clamp(bz*.6+selected.z*.15,-11,11);
    const blend=lastMatch!==match||lastReady!==ready||reduced?1:1-Math.exp(-5.7*dt);
    centerX=lerp(centerX,towardX,blend);centerZ=lerp(centerZ,towardZ,blend);
    camera.fov=ready?43:47;
    const wide=ready?Math.max(1,1.7/aspect):Math.max(1,Math.min(1.45,Math.sqrt(1.7/aspect)));
    camera.position.set(centerX-(ready?0:3.5), (ready?58:31)*wide,centerZ+(ready?41:20)*wide);
    camera.lookAt(centerX,0,centerZ);
    camera.updateProjectionMatrix();renderer.render(scene,camera);
    screenPoint.set(selected.x,2.23,selected.z).project(camera);
    playerTag.hidden=Math.abs(screenPoint.x)>.94||Math.abs(screenPoint.y)>.86||match.phase==='end';
    if(!playerTag.hidden){
      playerTag.textContent=match.runners[localIndex].name;
      playerTag.style.left=`${(1+screenPoint.x)*50}%`;playerTag.style.top=`${(1-screenPoint.y)*50}%`;
    }
    lastMatch=match;lastFormation=match.formation;lastReady=ready;
  }
  function dispose(){
    const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
    scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line){geometries.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{materials.add(m);if('map' in m&&m.map instanceof T.Texture)textures.add(m.map);});}});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(m=>m.dispose());renderer.dispose();
  }
  return {resize,draw,dispose};
}

export function drawRadar(ctx:CanvasRenderingContext2D, match:Match, side:Side=0){
  const w=180,h=84,p=6;
  const x=(x:number)=>p+(x-f.left)/(f.right-f.left)*(w-2*p),y=(y:number)=>p+(y-f.top)/(f.bottom-f.top)*(h-2*p);
  ctx.clearRect(0,0,w,h); ctx.fillStyle='#102a22db';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#cce6c078';ctx.lineWidth=.9;
  ctx.strokeRect(p,p,w-2*p,h-2*p);ctx.beginPath();ctx.moveTo(w/2,p);ctx.lineTo(w/2,h-p);ctx.stroke();
  ctx.beginPath();ctx.arc(w/2,h/2,12,0,Math.PI*2);ctx.stroke();
  ctx.strokeRect(p,h/2-21,24,42);ctx.strokeRect(w-p-24,h/2-21,24,42);
  match.runners.forEach((r,i)=>{
    const ax=x(r.x),ay=y(r.y);
    const local=i===selectedFor(match,side);
    ctx.beginPath();ctx.arc(ax,ay,local?4.1:3,0,Math.PI*2);ctx.fillStyle=match.teams[r.side].color;ctx.fill();
    if(local || i===match.ball.owner){ctx.strokeStyle=i===match.ball.owner?(r.side===side?'#cefc8c':'#ff9c84'):'#fff';ctx.lineWidth=1.5;ctx.stroke();}
  });
  ctx.beginPath();ctx.arc(x(match.ball.x),y(match.ball.y),2.3,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#142333';ctx.stroke();
}
