import {makeRevolver,applyRevolverReload} from './revolver.mjs?v=lasso-1';
import {revolverMotion} from './revolver-motion.mjs?v=lasso-1';
import * as T from './vendor/three.module.js';
import {dressRider,updateRealHorse} from './realism.mjs?v=lasso-1';
const sphere=new T.SphereGeometry(1,18,12),box=new T.BoxGeometry(1,1,1);
const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra});
function part(parent,geo,mat,p=[0,0,0],scale=[1,1,1]){const m=new T.Mesh(geo,mat);m.position.set(...p);m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function ball(parent,mat,p,s){return part(parent,sphere,mat,p,s);}
function beam(parent,mat,a,b,r=.08){const av=new T.Vector3(...a),bv=new T.Vector3(...b);const m=part(parent,new T.CylinderGeometry(r,r*.9,av.distanceTo(bv),8),mat,av.clone().add(bv).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bv.sub(av).normalize());return m;}
function curve(parent,mat,pts,r=.025){return part(parent,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),24,r,5,false),mat);}
export function makeRider(scene,color,coat){
 const group=new T.Group(),horse=new T.Group();scene.add(group);group.add(horse);
 const body=material(color),shade=material(new T.Color(color).multiplyScalar(.72)),hair=material(0x211c1a),leather=material(0x382820),trim=material(0xbc9358,{metalness:.55,roughness:.35}),cloth=material(coat),skin=material(0xbf906b),boot=material(0x211f21),white=material(0xe8ddc7);
 // Barrel, shoulders and haunches blend into a narrower neck and long equine head.
 ball(horse,body,[0,2.12,.05],[.67,.76,1.35]);ball(horse,body,[0,2.2,-.9],[.67,.8,.68]);ball(horse,body,[0,2.15,1.03],[.7,.78,.69]);
 const neck=ball(horse,body,[0,2.85,-1.12],[.4,.95,.51]);neck.rotation.x=.38;
 ball(horse,body,[0,3.57,-1.51],[.34,.48,.39]);const face=ball(horse,body,[0,3.39,-1.93],[.3,.33,.63]);face.rotation.x=-.35;ball(horse,shade,[0,3.19,-2.35],[.29,.25,.29]);
 for(const side of [-1,1]){ball(horse,hair,[side*.23,3.2,-2.49],[.065,.045,.035]);ball(horse,white,[side*.306,3.64,-1.73],[.065,.065,.035]);ball(horse,hair,[side*.335,3.64,-1.75],[.035,.044,.03]);const ear=ball(horse,body,[side*.22,4.04,-1.4],[.13,.4,.14]);ear.rotation.z=side*-.18;ball(horse,shade,[side*.22,4.05,-1.52],[.07,.25,.03]);}
 // Mane follows the crest rather than a single lump.
 for(let i=0;i<12;i++){const f=i/11;const strand=ball(horse,hair,[0,2.45+f*1.22,-.72-f*.62],[.13,.21,.14]);strand.rotation.x=.4;}
 ball(horse,white,[0,3.52,-2.06],[.065,.27,.035]);
 const tail=new T.Group();tail.position.set(0,2.45,1.6);horse.add(tail);curve(tail,hair,[[0,0,0],[0,-.3,.5],[.05,-1.05,.8],[0,-1.6,.6]],.14);
 const legs=[];for(const side of [-1,1])for(const front of [true,false]){const z=front?-.93:1.05;const pivot=new T.Group();pivot.position.set(side*.48,2.15,z);horse.add(pivot);ball(pivot,body,[0,-.38,front?.07:-.18],[front?.22:.29,.55,.27]);beam(pivot,body,[0,-.15,0],[0,-.95,front?.12:-.28],.16);const knee=new T.Group();knee.position.set(0,-.95,front?.12:-.28);pivot.add(knee);ball(knee,shade,[0,0,0],[.14,.16,.15]);beam(knee,body,[0,0,0],[0,-.8,.06],.1);ball(knee,white,[0,-.7,.06],[.12,.14,.13]);ball(knee,boot,[0,-.92,-.02],[.19,.17,.25]);legs.push({pivot,knee,front,side});}
 // Saddle, girth, bridle, reins and metal stirrups.
 part(horse,box,cloth,[0,2.74,.22],[1.32,.13,1.32]);ball(horse,leather,[0,2.87,.25],[.58,.16,.63]);ball(horse,leather,[0,3,.75],[.58,.27,.14]);ball(horse,leather,[0,3,-.28],[.48,.17,.15]);beam(horse,leather,[0,3,-.3],[0,3.27,-.32],.08);
 const girth=part(horse,new T.TorusGeometry(.72,.055,6,32),leather,[0,2.12,.1]);girth.scale.y=1.1;
 for(const side of [-1,1]){curve(horse,leather,[[side*.34,3.85,-1.5],[side*.37,3.5,-1.95],[side*.29,3.18,-2.42]],.035);beam(horse,leather,[side*.28,3.24,-2.35],[side*.31,3.45,-.54],.025);beam(horse,leather,[side*.52,2.9,.15],[side*.86,2.05,.2],.045);const stirrup=part(horse,new T.TorusGeometry(.19,.035,6,16),trim,[side*.86,1.95,.2]);stirrup.rotation.y=Math.PI/2;}
 // Articulated, clothed rider with boots, belt, coat tails and scarf.
 const human=new T.Group();human.position.set(0,2.9,.18);horse.add(human);ball(human,cloth,[0,.62,0],[.43,.66,.29]);part(human,box,leather,[0,.15,0],[.8,.1,.55]);part(human,box,trim,[0,.15,-.3],[.13,.1,.04]);ball(human,skin,[0,1.38,-.08],[.25,.32,.24]);ball(human,skin,[0,1.02,-.04],[.13,.19,.13]);ball(human,hair,[0,1.53,.02],[.27,.21,.24]);part(human,new T.CylinderGeometry(.48,.48,.055,24),leather,[0,1.63,-.06]);part(human,new T.CylinderGeometry(.27,.31,.23,20),leather,[0,1.76,-.06]);part(human,new T.CylinderGeometry(.3,.31,.05,20),trim,[0,1.68,-.06]);
 const scarf=material(0xd7a265);curve(human,scarf,[[-.25,.98,-.2],[0,.93,-.33],[.25,1,-.15]],.085);const scarfTail=part(human,box,scarf,[.24,.72,.35],[.16,.5,.04]);scarfTail.rotation.x=.4;
 const arms=[];
 for(const side of [-1,1]){const arm=new T.Group();arm.position.set(side*.37,.88,0);human.add(arm);ball(arm,cloth,[0,-.2,0],[.14,.28,.14]);beam(arm,cloth,[0,-.36,0],[0,-.65,-.04],.105);ball(arm,skin,[0,-.72,-.04],[.1,.12,.1]);arms.push(arm);beam(human,cloth,[side*.22,.05,.05],[side*.68,-.35,-.07],.19);beam(human,boot,[side*.68,-.35,-.07],[side*.77,-.94,.17],.13);ball(human,boot,[side*.77,-1,.03],[.16,.15,.29]);const coatTail=part(human,box,cloth,[side*.39,-.05,.49],[.42,.7,.08]);coatTail.rotation.x=-.2;}
 const weaponRig=makeRevolver(),{gun,muzzle,flash}=weaponRig;gun.position.set(0,-.76,-.04);arms[1].add(gun);
 const whipHand=new T.Group();whipHand.position.set(0,-.82,-.05);arms[0].add(whipHand);part(whipHand,new T.CylinderGeometry(.045,.045,.35,8),leather,[0,-.1,0]);const coil=new T.Group();whipHand.add(coil);for(let i=0;i<4;i++){const ring=part(coil,new T.TorusGeometry(.2+i*.025,.018,5,28),leather,[0,-.44,i*.018]);ring.scale.y=1.4;}part(human,box,leather,[.48,.05,.08],[.16,.45,.2]);

 const rider={group,horse,body,legs,tail,human,scarfTail,arms,gun,muzzle,flash,weaponRig,whipHand,coil,shot:0,whip:0};dressRider(rider);return rider;
}
export function animateRider(r,speed,t){if(updateRealHorse(r,speed,t))return;const move=Math.min(1,speed/7),phase=t*(speed>10?14:9);r.legs.forEach((leg,i)=>{const wave=phase+(leg.front?0:1.3)+(leg.side<0?Math.PI:0);leg.pivot.rotation.x=Math.sin(wave)*.65*move;leg.knee.rotation.x=Math.max(0,Math.cos(wave))*.8*move;});r.horse.position.y=Math.sin(phase*2)*.055*move;r.horse.rotation.x=Math.sin(phase)*.025*move;r.tail.rotation.x=Math.sin(t*4)*.16;r.tail.rotation.z=Math.sin(t*5)*.14;r.human.rotation.x=-move*.12;r.scarfTail.rotation.x=.4+move*.4+Math.sin(t*13)*move*.15;}
export function animateWeapons(r,dt,{aim=false,reload=0,aimPitch=0}={}){
 r.shot=Math.max(0,r.shot-dt);r.whip=Math.max(0,r.whip-dt);r.gun.visible=!r.equipped||r.equipped==='revolver';r.whipHand.visible=r.equipped==='whip'||r.whip>0;r.whipHand.rotation.z=r.whip>0?Math.sin(r.whip*24)*.25:0;
 const motion=revolverMotion(r.shot,typeof reload==='number'?reload:0),up=aim||r.shot>0,right=r.arms[1],left=r.arms[0];
 const cocking=(r.weapon?.cockRemaining??0)>0,cocked=!!r.weapon?.cocked;const base=motion.tilt?1.9:up||cocking||cocked?Math.PI/2+aimPitch:0;
 r.aimPose=T.MathUtils.damp(r.aimPose??base,base,18,dt);if(r.shot>.2)r.aimPose=base;
 right.position.set(r.firstPersonView?.25:.37,r.firstPersonView?1.1:.88,0);right.rotation.set(r.aimPose+motion.kick*.17+(r.firstPersonView&&!motion.tilt?.1:0),0,-motion.tilt*.42-motion.kick*.025);
 r.gun.position.set(0,-.76+motion.kick*.055,-.04);r.gun.rotation.set(-motion.kick*.08,motion.tilt*.85,motion.tilt*.1);
 left.rotation.x=T.MathUtils.damp(left.rotation.x,r.whip>0?2.7:motion.support?1.85:.1,16,dt);left.rotation.z=r.whip>0?Math.sin(r.whip*20)*.5:motion.support*.72;
 const rig=r.weaponRig;applyRevolverReload(rig,motion);const cockProgress=cocking?1-r.weapon.cockRemaining/.32:cocked?1:0;rig.hammer.rotation.x=cockProgress*.72;rig.cockingThumb.visible=cocking;rig.cockingThumb.position.set(.065,.125+cockProgress*.045,-.16+cockProgress*.025);rig.cockingThumb.rotation.x=-cockProgress*.55;
 rig.cylinder.rotation.y=T.MathUtils.damp(rig.cylinder.rotation.y,(r.weapon?.cylinderIndex??0)*Math.PI/3,24,dt);
 r.flash.visible=motion.flash;r.flash.rotation.y=Math.random()*Math.PI;r.flash.scale.setScalar(.85+motion.kick*.4);r.coil.visible=r.whip<=0;
}
