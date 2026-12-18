import * as T from 'three';
import type { Runner } from './match';
import type { Team } from './teams';

const appearance: Record<string, [string,string,number,number]> = {
  haaland:['#e3ad90','#b99855',1.11,2], son:['#c79572','#242126',1,1], kangin:['#c99a7c','#201d1c',.95,1], raya:['#b47f63','#31251e',.98,3],
  mbappe:['#86573e','#221c1a',1,0], dembele:['#79513b','#221c1a',.99,0], olise:['#92664d','#241c1b',1.03,2], courtois:['#ddac91','#594334',1.13,1],
  messi:['#bc8565','#39261f',.94,3], vinicius:['#845740','#201915',1,0], neymar:['#b58360','#422c21',.97,2], bounou:['#a57150','#251e1a',1.04,1],
  ronaldo:['#b98763','#2b211b',1.07,1], yamal:['#a97558','#2f221b',.98,2], bellingham:['#916347','#2c221c',1.07,2],
};

export function playerFactory() {
  const orb = new T.SphereGeometry(1,18,14);
  const hairCap = new T.SphereGeometry(1,18,14,0,Math.PI*2,0,Math.PI*.66);
  const tube = new T.CylinderGeometry(1,1,1,12);
  const taper = new T.CylinderGeometry(1,.82,1,12);
  const jersey = new T.LatheGeometry([
    [.0,-.51],[.86,-.51],[.92,-.42],[.83,-.23],[.78,-.03],[.87,.17],[.99,.35],[.92,.43],[.64,.49],[.32,.55],[0,.55],
  ].map(([x,y])=>new T.Vector2(x,y)),20);
  const sleeveShape = new T.LatheGeometry([[0,-.5],[.84,-.5],[.88,-.40],[.92,-.04],[1,.25],[.85,.5],[0,.5]].map(([x,y])=>new T.Vector2(x,y)),14);
  const calfShape = new T.LatheGeometry([[0,-.5],[.62,-.5],[.65,-.33],[.80,-.15],[1,.12],[.98,.29],[.83,.49],[0,.49]].map(([x,y])=>new T.Vector2(x,y)),14);
  const up = new T.Vector3(0,1,0), vector=new T.Vector3();
  const numberGeometry = new T.PlaneGeometry(.19,.20);
  const markGeometry = new T.RingGeometry(.41,.48,32);
  const shadowGeometry = new T.PlaneGeometry(2,2);
  const white = new T.MeshStandardMaterial({color:'#e3eced',roughness:.8});
  const boot = new T.MeshStandardMaterial({color:'#151a22',roughness:.55});
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
  const ctx=shadowCanvas.getContext('2d')!;const gradient=ctx.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,'#142f23a9');gradient.addColorStop(.47,'#142f2349');gradient.addColorStop(1,'#142f2300');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const shadowMap=new T.CanvasTexture(shadowCanvas);shadowMap.colorSpace=T.SRGBColorSpace;
  const shadow = new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.82,depthWrite:false});
  const detail = new T.MeshStandardMaterial({color:'#382c2b',roughness:.9});
  const weave=document.createElement('canvas');weave.width=weave.height=48;
  const fabric=weave.getContext('2d')!;fabric.fillStyle='#fff';fabric.fillRect(0,0,48,48);
  fabric.strokeStyle='#ebefee';fabric.lineWidth=1;
  for(let i=-48;i<48;i+=4){fabric.beginPath();fabric.moveTo(i,0);fabric.lineTo(i+48,48);fabric.stroke();}
  const textile=new T.CanvasTexture(weave);textile.colorSpace=T.SRGBColorSpace;
  const bands=document.createElement('canvas');bands.width=96;bands.height=32;
  const inks=bands.getContext('2d')!;
  for(let i=0;i<8;i++){inks.fillStyle=i%2?'#b82452':'#294caa';inks.fillRect(i*12,0,12,32);}
  const stripes=new T.CanvasTexture(bands);stripes.colorSpace=T.SRGBColorSpace;
  return function player(number:number){
    const root = new T.Group(), body=new T.Group(); root.add(body);
    const material=(color:string)=>new T.MeshStandardMaterial({color,roughness:.82});
    const shirt=material('#fff'),shorts=material('#222a38'), stripe=material('#174e41'),skin=material('#bd8b69'),hair=material('#39302a'),socks=material('#fff');
    shirt.map=textile;shorts.map=textile;
    function mesh(geometry:T.BufferGeometry, mat:T.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number,parent:T.Object3D=body){const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
    const shade=mesh(shadowGeometry,shadow,.30,.016,.24,.83,.29,1,root);shade.rotation.set(-Math.PI/2,0,-.62);
    const ring=mesh(markGeometry,new T.MeshBasicMaterial({color:'#d9ff87',side:T.DoubleSide}),0,.021,0,1,1,1,root);ring.rotation.x=-Math.PI/2;
    mesh(orb,shorts,0,.885,0,.202,.155,.139);
    mesh(jersey,shirt,0,1.171,0,.228,.499,.145);
    mesh(orb,stripe,0,1.443,.004,.089,.014,.083);
    mesh(tube,skin,0,1.48,.003,.075,.13,.078);
    const head=mesh(orb,skin,0,1.65,.004,.113,.151,.111);
    const scalp=mesh(hairCap,hair,0,1.656,-.016,.116,.156,.123);
    const crown=mesh(orb,hair,-.026,1.774,-.019,.104,.037,.091);crown.rotation.z=.18;
    const tied=mesh(orb,hair,0,1.696,-.128,.043,.082,.037);
    const beard=mesh(orb,hair,0,1.58,.069,.075,.055,.045);
    mesh(orb,skin,0,1.647,.109,.026,.031,.025);
    for(const s of [-1,1]){
      mesh(orb,skin,s*.104,1.645,-.005,.022,.039,.026);
      mesh(orb,detail,s*.043,1.669,.097,.013,.008,.009);
      mesh(orb,hair,s*.044,1.686,.097,.021,.006,.008);
    }
    const badge=mesh(orb,stripe,-.087,1.337,.135,.028,.03,.011);badge.rotation.y=-.19;
    const c=document.createElement('canvas');c.width=c.height=64;
    const ctx=c.getContext('2d')!;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 49px system-ui';ctx.fillStyle='#fff';ctx.fillText(String(number),32,33);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace; const print=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
    mesh(numberGeometry,print,0,1.201,.145,.73,.73,1);const back=mesh(numberGeometry,print,0,1.209,-.152,1.33,1.33,1);back.rotation.y=Math.PI;
    function segment(o:T.Object3D,a:T.Vector3,b:T.Vector3,sx:number,sz=sx){vector.subVectors(b,a);o.position.copy(a).addScaledVector(vector,.5);o.scale.set(sx,vector.length(),sz);o.quaternion.setFromUnitVectors(up,vector.normalize());}
    const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
    const a=v(0,0,0),b=v(0,0,0),c2=v(0,0,0),middle=v(0,0,0),band=v(0,0,0);
    const limbs=[-1,1].map(side=>({side,
      upper:mesh(sleeveShape,shorts,0,0,0,1,1,1), thigh:mesh(taper,skin,0,0,0,1,1,1), knee:mesh(orb,skin,0,0,0,.054,.06,.061),
      sock:mesh(calfShape,socks,0,0,0,1,1,1), sockBand:mesh(taper,stripe,0,0,0,1,1,1), shoe:mesh(orb,boot,0,0,0,.061,.049,.125), sole:mesh(orb,white,0,0,0,.063,.014,.13),
      sleeve:mesh(sleeveShape,shirt,0,0,0,1,1,1), cuff:mesh(tube,stripe,0,0,0,1,1,1), upperArm:mesh(taper,skin,0,0,0,1,1,1), forearm:mesh(calfShape,skin,0,0,0,1,1,1), hand:mesh(orb,skin,0,0,0,.035,.063,.032),
    }));
    let identity='';
    return { root, ring, update(p:Runner,team:Team,angle:number,stride:number,pace:number){
      const kit=`${team.id}:${p.id}:${p.side}:${p.slot}`;
      if(kit!==identity){
        identity=kit;
        const [tone,cut,height,style]=appearance[p.id]??['#bd8b69','#39302a',1,1];
        const striped=p.slot!==0&&team.id==='barca';
        shirt.map=striped?stripes:textile;
        shirt.color.set(p.slot===0?(p.side===0?'#efab38':'#60db97'):'#fff');
        shorts.color.set(p.slot===0||striped?team.base:'#e9eadf');
        socks.color.copy(striped?shorts.color:shirt.color);stripe.color.set(striped?'#f5ce68':team.base);print.color.set(striped?'#fff0a3':'#18212b');
        skin.color.set(tone);hair.color.set(cut);beard.visible=style===3;
        scalp.scale.set(.117,style===2?.169:style===0?.145:.157,style===2?.124:.116);
        scalp.position.y=style===0?1.665:1.66;crown.visible=style===1||style===2;tied.visible=p.id==='haaland';
        head.scale.x=style===2?.107:.113;body.scale.setScalar(height);limbs.forEach(l=>{l.hand.material=p.slot===0?white:skin;});
      }
      body.rotation.y=Math.PI/2-angle;
      const lunge=Math.sin(Math.PI*(1-p.tackle/.26));
      body.rotation.x=pace*.095+Math.sin(stride)*pace*.021+lunge*.38;
      body.rotation.z=Math.cos(stride)*pace*.043;
      const bob=(.014+Math.abs(Math.cos(stride*2))*.023)*pace;
      body.position.y=bob;
      for(const l of limbs){
        const cycle=stride+(l.side===1?0:Math.PI), step=Math.sin(cycle)*pace, lift=Math.max(0,Math.cos(cycle))*pace;
        a.set(l.side*.112,.909,0);b.set(l.side*.116,.474+lift*.095,step*.245+.045);c2.set(l.side*.121,.102+lift*.273-bob,step*.39-.070*lift+(l.side===1?lunge*.34:0));
        middle.copy(a).lerp(b,.63);segment(l.upper,a,middle,.092,.097);segment(l.thigh,middle,b,.068,.071);l.knee.position.copy(b);
        middle.copy(b).lerp(c2,.15);segment(l.sock,middle,c2,.060,.065);band.copy(middle).lerp(c2,.11);segment(l.sockBand,middle,band,.052,.057);
        l.shoe.position.set(c2.x,c2.y-.039,c2.z+.057);l.shoe.rotation.x=lift*.58+step*.20;l.sole.position.copy(l.shoe.position).y-=.028;l.sole.rotation.copy(l.shoe.rotation);
        a.set(l.side*.201,1.386,.012);b.set(l.side*.272,1.134,-step*.185-.055);c2.set(l.side*.285,1.00+pace*.11,-step*.29+.105*pace);
        middle.copy(a).lerp(b,.57);segment(l.sleeve,a,middle,.071,.076);band.copy(middle).lerp(b,.13);segment(l.cuff,middle,band,.06,.064);
        segment(l.upperArm,middle,b,.05,.053);segment(l.forearm,b,c2,.046,.049);
        l.hand.position.copy(c2);l.hand.rotation.x=-step*.42;
      }
    }};
  };
}
