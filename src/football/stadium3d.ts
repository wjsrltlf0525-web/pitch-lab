import * as T from 'three';
import { pitch as f } from './match';

export const worldX = (x: number) => (x-f.middle)*f.scale;
export const worldZ = (y: number) => (y-f.center)*f.scale;
const px = worldX(f.right), pz = worldZ(f.bottom);
const standard = (color: T.ColorRepresentation) => new T.MeshStandardMaterial({color,roughness:.86});
export function box(parent: T.Object3D, mat: T.Material, width: number,height: number,depth: number,x: number,y: number,z: number) {
  const mesh = new T.Mesh(new T.BoxGeometry(width,height,depth),mat);
  mesh.position.set(x,y,z); parent.add(mesh); return mesh;
}
function texture(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width=c.height=size;
  paint(c.getContext('2d')!); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; return map;
}

export function buildStadium(scene: T.Scene) {
  const sky = new T.Color('#9fbfd6');
  scene.background = sky; scene.fog = new T.Fog(sky, 72, 165);
  const dome=new T.Mesh(new T.SphereGeometry(169,24,14),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    uniforms:{horizon:{value:new T.Color('#bdd7e4')},zenith:{value:new T.Color('#6698bf')}},
    vertexShader:'varying vec3 direction; void main() { direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:`varying vec3 direction; uniform vec3 horizon; uniform vec3 zenith;
      void main() { float t = smoothstep(-0.04, 0.62, normalize(direction).y); gl_FragColor = vec4(mix(horizon, zenith, t), 1.0);
      #include <colorspace_fragment>
      }`,
  }));dome.renderOrder=-10;scene.add(dome);
  scene.add(new T.HemisphereLight('#ebf7ff','#6a7560',2.4));
  const sun = new T.DirectionalLight('#fff0d6',2.1); sun.position.set(-38,50,25); scene.add(sun);
  const grain = texture(128, ctx => {
    let seed=1483;
    const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    ctx.fillStyle='#ababab';ctx.fillRect(0,0,128,128);
    for(let i=0;i<7800;i++){const shade=Math.round(133+next()*70);ctx.fillStyle=`rgb(${shade} ${shade} ${shade})`;ctx.fillRect(next()*128,next()*128,1+next()*2,1+next()*3);}
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(4,24);grain.anisotropy=4;
  const greens=['#416836','#4b763c'].map(color=>new T.MeshStandardMaterial({color,map:grain,roughness:1}));
  box(scene,standard('#34523d'),px*2+15,.2,pz*2+14,0,-.13,0);
  for(let i=0;i<14;i++){
    const w=px/7;
    const plane=new T.Mesh(new T.PlaneGeometry(w,pz*2+4),greens[i%2]); plane.rotation.x=-Math.PI/2;plane.position.set(-px+(i+.5)*w,0,0);scene.add(plane);
  }
  const shadeMap=texture(128,ctx=>{
    const shade=ctx.createLinearGradient(128,0,20,72);
    shade.addColorStop(0,'#102b31a8');shade.addColorStop(.56,'#102b314f');shade.addColorStop(.67,'#102b3111');shade.addColorStop(.72,'#102b3100');
    ctx.fillStyle=shade;ctx.fillRect(0,0,128,128);
  });
  const standShade=new T.Mesh(new T.PlaneGeometry(px*2,pz*2+4),new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false}));
  standShade.rotation.x=-Math.PI/2;standShade.position.y=.009;scene.add(standShade);
  const lines = new T.MeshBasicMaterial({color:'#dfebd6'});
  function marking(x1:number,z1:number,x2:number,z2:number){
    const mark=new T.Mesh(new T.PlaneGeometry(Math.hypot(x2-x1,z2-z1)+.1,.105),lines);
    mark.rotation.order='YXZ';mark.rotation.x=-Math.PI/2;mark.rotation.y=-Math.atan2(z2-z1,x2-x1);
    mark.position.set((x1+x2)/2,.014,(z1+z2)/2);scene.add(mark);
  }
  function arc(x:number,z:number,r:number,begin:number,end:number){
    const ring=new T.Mesh(new T.RingGeometry(r-.055,r+.055,56,1,begin,end-begin),lines);
    ring.rotation.x=-Math.PI/2;ring.position.set(x,.015,z);scene.add(ring);
  }
  function spot(x:number,z:number){const s=new T.Mesh(new T.CircleGeometry(.13,20),lines);s.rotation.x=-Math.PI/2;s.position.set(x,.016,z);scene.add(s);}
  marking(-px,-pz,px,-pz); marking(-px,pz,px,pz); marking(0,-pz,0,pz); arc(0,0,6.8,0,Math.PI*2);spot(0,0);
  const post = standard('#eef5f8');
  for(const sign of [-1,1]){
    const end=sign*px, z= f.goal*f.scale, d=2.3, h=2.48;
    marking(end,-pz,end,pz);
    for(const [length,wide] of [[14.5,12.2],[5.1,6.1]]){
      const x=end-sign*length;
      marking(end,-wide,x,-wide);marking(end,wide,x,wide);marking(x,-wide,x,wide);
    }
    spot(end-sign*9.8,0);
    arc(end-sign*9.8,0,6.6,sign===1?2.36:-.78,sign===1?3.92:.78);
    for(const side of [-1,1]){
      box(scene,post,.14,h,.14,end,h/2,side*z);
      box(scene,post,.082,1.82,.082,end+sign*d,.91,side*z);
    }
    box(scene,post,.14,.14,z*2+.14,end,h,0);
    const net:number[]=[];
    const segment=(x1:number,y1:number,z1:number,x2:number,y2:number,z2:number)=>net.push(x1,y1,z1,x2,y2,z2);
    for(let i=0;i<=30;i++){
      const k=z*i/15-z;
      segment(end,h,k,end+sign*d,1.82,k);segment(end+sign*d,0,k,end+sign*d,1.82,k);
    }
    for(let i=0;i<=10;i++){
      const t=i/10,x=end+sign*d*t, high=h+(1.82-h)*t;
      segment(x,high,-z,x,high,z);
      for(const side of [-1,1]){segment(x,0,side*z,x,high,side*z);segment(end,h*t,side*z,end+sign*d,1.82*t,side*z);}
      segment(end+sign*d,1.82*t,-z,end+sign*d,1.82*t,z);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(net,3));
    scene.add(new T.LineSegments(g,new T.LineBasicMaterial({color:'#e1edde',transparent:true,opacity:.48})));
    for(const side of [-1,1]){
      const k=side*pz;
      box(scene,post,.033,1.5,.033,end,.75,k);
      box(scene,standard('#ffd261'),.34,.23,.035,end-sign*.17,1.43,k);
    }
  }
  const terrace=standard('#303e48'), rail=standard('#a9bac2'), fascia=standard('#193d37'), roof=standard('#46565f');
  for(const side of [-1,1]){
    const apron=side*(pz+4.8);
    box(scene,fascia,px*2+12,1.05,.65,0,.53,apron);
    box(scene,rail,px*2+12,.08,.18,0,1.09,apron);
    box(scene,roof,px*2+16,.4,7,0,11.1,side*(pz+17));
    for(const x of [-px-3,-px/2,0,px/2,px+3])box(scene,rail,.19,10.6,.22,x,5.5,side*(pz+19.5));
    for(const x of [-px-3,-px/2,0,px/2,px+3])box(scene,rail,.23,5.8,.23,x,8,side*(pz+14.5));
    for(let row=0;row<12;row++)box(scene,terrace,px*2+12,.48,.94,0,1.2+row*.44,side*(pz+6.8+row*.89));
    box(scene,fascia,.62,.93,pz*2+10,side*(px+5.5),.52,0);
    for(let row=0;row<8;row++)box(scene,terrace,.95,.48,pz*2+12,side*(px+7+row*.89),1.2+row*.44,0);
  }
  const rows = new T.InstancedMesh(new T.BoxGeometry(.43,.31,.31),standard('#fff'), 12*126*2+8*65*2);
  const stamp=new T.Object3D();let n=0;
  const colors=['#274852','#547985','#99afb1','#365765','#d5a063','#253e4e'].map(c=>new T.Color(c));
  function seat(x:number,y:number,z:number,angle:number,c:number){stamp.position.set(x,y,z);stamp.rotation.y=angle;stamp.updateMatrix();rows.setMatrixAt(n,stamp.matrix);rows.setColorAt(n++,colors[c]);}
  for(const side of [-1,1]){
    for(let r=0;r<12;r++)for(let i=0;i<126;i++)if(i%32<30)seat(-px-4+i*.8,1.52+r*.44,side*(pz+6.8+r*.89),0,(i*31+r*19+Math.floor(i/7)*13)%6);
    for(let r=0;r<8;r++)for(let i=0;i<65;i++)if(i%22<20)seat(side*(px+7+r*.89),1.52+r*.44,-pz-4+i*.76,Math.PI/2,(i*37+r*19)%6);
  }
  rows.count=n; scene.add(rows);
  const badge=texture(256,ctx=>{ctx.fillStyle='#153e35';ctx.fillRect(0,0,256,256);ctx.fillStyle='#b9eabb';ctx.font='bold 29px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('PITCH LAB',128,128);ctx.fillStyle='#58a578';ctx.fillRect(65,153,126,3);});
  const board=new T.MeshBasicMaterial({map:badge,side:T.DoubleSide});
  for(const side of [-1,1])for(let i=-4;i<=4;i++){
    const sign=new T.Mesh(new T.PlaneGeometry(9.8,8),board);sign.position.set(i*11,.54,side*(pz+4.45));
    sign.rotation.y=side>0?Math.PI:0;sign.scale.y=.135;scene.add(sign);
  }
}
