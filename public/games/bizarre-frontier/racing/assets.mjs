import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/loaders/GLTFLoader.js';
import {clone} from '../vendor/addons/utils/SkeletonUtils.js';
import {garment} from '../rider-detail.mjs';
import {organicLimb,faceGeometry} from '../tactical/anatomy.mjs';
import {mergeDetail} from '../tactical/character.mjs';
import {createRider} from './characters.mjs?v=forgiving-race-1';
import {CHARACTERS} from './sim.mjs?v=forgiving-race-1';
export async function loadRaceAssets(renderer,onProgress){
 const manager=new T.LoadingManager();manager.onProgress=(url,n,total)=>onProgress(n,total);const loader=new T.TextureLoader(manager),textures={};
 const horsePromise=new GLTFLoader(manager).loadAsync('assets/racing/warhorse.glb');const pinePromise=new GLTFLoader(manager).loadAsync('assets/models/pine.glb').catch(()=>null);
 await Promise.all(['old_planks_02','brown_leather','denim_fabric','rock_face','forest_floor','rocky_terrain_02'].map(async n=>{try{const t=await loader.loadAsync(`assets/racing/${n}.jpg`);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());textures[n]=t;}catch{textures[n]=null;}}));
 const [horse,pine]=await Promise.all([horsePromise,pinePromise]);
 function material(name,color=0xffffff,repeat=1){const map=textures[name]?.clone();if(map){map.repeat.set(repeat,repeat);map.needsUpdate=true;}return new T.MeshStandardMaterial({color,map,roughness:.92});}
 return {horse,pine,material};
}
function add(root,g,m,p=[0,0,0],s=[1,1,1]){const mesh=new T.Mesh(g,m);mesh.position.set(...p);mesh.scale.set(...s);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return mesh;}
function ell(root,m,p,s){return add(root,new T.SphereGeometry(1,20,16),m,p,s);}
function cord(root,mat,points,r=.025){return add(root,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),16,r,5,false),mat);}
export function makeRaceRider(assets,character){
 const archetype=['dandy','outlaw','noble','drifter'][character],c=CHARACTERS[character],root=new T.Group(),horse=clone(assets.horse.scene);horse.rotation.y=Math.PI;horse.scale.setScalar(1.65);root.add(horse);
 horse.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;o.material=o.material.clone();o.material.color.lerp(new T.Color(c.horse),.28);o.material.roughness=.85;}});
 const human=new T.Group();root.add(human);const body=new T.Group();human.add(body);const bones={},attachments=[];
 const bone=(name,parent,x=0,y=0,z=0)=>{const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);bones[name]=b;return b;};
 const hips=bone('Hips',body),spine=bone('Spine',hips,0,.15),spine1=bone('Spine1',spine,0,.32),chest=bone('Spine2',spine1,0,.35),neck=bone('Neck',chest,0,.24),head=bone('Head',neck,0,.32,-.04);
 for(const side of [-1,1]){const n=side<0?'Left':'Right',leg=bone(n+'UpLeg',hips,side*.2,0,0),knee=bone(n+'Leg',leg,side*.48,-.48,-.15);bone(n+'Foot',knee,side*.06,-.56,.13);const arm=bone(n+'Arm',chest,side*.34,.01,0);bone(n+'Hand',arm,-side*.14,-.48,-.71);}

 const coat=assets.material(character===1?'brown_leather':'denim_fabric',c.coat,2),shirt=assets.material('denim_fabric',c.shirt,2),denim=assets.material('denim_fabric',0x4c514c,2),leather=assets.material('brown_leather',0x49382a,2),skin=new T.MeshStandardMaterial({color:c.skin,roughness:.87}),hair=new T.MeshStandardMaterial({color:c.hair,roughness:1}),metal=new T.MeshStandardMaterial({color:0xb39c72,metalness:.6,roughness:.55}),eyes=new T.MeshStandardMaterial({color:0x25231f,roughness:.9});
 coat.name='jacket';shirt.name='shirt';denim.name='pants';coat.side=shirt.side=leather.side=T.DoubleSide;
 add(body,garment([[0,.3,.21],[.4,.34,.21],[.8,.38,.2],[.98,.22,.16],[1.05,.12,.1]]),shirt);
 const hem=character===0?.14:character===3?-.22:0;
 add(body,garment([[hem,.35,.24],[.32,.35,.25],[.75,.39,.23],[.94,.38,.21],[1.03,.14,.12]],true),coat);
 add(body,garment([[1.00,.145,.12],[1.1,.14,.12]]),shirt);
 add(body,garment([[.02,.36,.255],[.11,.36,.255]]),leather);add(body,new T.BoxGeometry(.105,.075,.027),metal,[0,.065,-.267]);
 const torsoParts=body.children.filter(o=>o.isMesh);attachments.push([torsoParts,spine]);
 for(const side of [-1,1]){const n=side<0?'Left':'Right';
  const legMesh=add(body,organicLimb([[side*.2,.03,.05],[side*.45,-.19,-.14],[side*.7,-.48,-.15],[side*.74,-.88,.14]],[.2,.185,.14,.11],{depth:.9,segments:24,sides:16}),denim);attachments.push([[legMesh],bones[n+'UpLeg']]);const bootStart=body.children.length;
  add(body,garment([[-1.06,.125,.12],[-.84,.13,.13],[-.64,.15,.14]]),leather,[side*.74,0,.14]);
  ell(body,leather,[side*.74,-1.05,-.02],[.14,.12,.28]);ell(body,hair,[side*.74,-1.14,-.02],[.145,.035,.29]);
  attachments.push([body.children.slice(bootStart),bones[n+'Foot']]);const armStart=body.children.length;
  // Bent sleeves and hands lie naturally around the reins.
  add(body,organicLimb([[side*.34,.83,.01],[side*.48,.57,-.09],[side*.43,.33,-.35],[side*.22,.36,-.65]],[.16,.145,.12,.085],{segments:28,sides:18}),coat);
  add(body,organicLimb([[side*.24,.36,-.6],[side*.21,.36,-.67]],[.09,.09],{segments:6,sides:16}),shirt);
  attachments.push([body.children.slice(armStart),bones[n+'Arm']]);const hand=ell(body,skin,[side*.2,.35,-.71],[.087,.065,.1]);attachments.push([[hand],bones[n+'Hand']]);
  cord(body,leather,[[side*.2,.35,-.73],[side*.3,.17,-1.05],[side*.34,.2,-1.55]],.016);
  // Fitted pocket flaps and understated seams, no combat equipment.
  cord(body,shirt,[[side*.18,.31,-.26],[side*.31,.31,-.23]],.008);
 }
 const headStart=body.children.length;const face=faceGeometry();face.scale(2.35*c.face,2.35,2.35);add(body,face,skin,[0,1.38,-.04]);ell(body,skin,[0,1.08,-.02],[.12,.15,.1]);
 ell(body,hair,[0,1.47,.055],[.235,.22,.17]);
 for(const side of [-1,1]){ell(body,skin,[side*.235*c.face,1.38,-.02],[.035,.078,.03]);ell(body,hair,[side*.091,1.46,-.252],[.048,.012,.012]);ell(body,eyes,[side*.091,1.42,-.265],[.018,.011,.01]);}
 cord(body,hair,[[-.04,1.255,-.251],[0,1.249,-.258],[.04,1.255,-.251]],.0035);
 if(character===1||character===3)ell(body,hair,[0,1.27,-.224],[.13,.06,.045]);
 attachments.push([body.children.slice(headStart),head]);
 if(character===0){for(const side of [-1,1])ell(body,leather,[side*.55,-.08,.55],[.18,.26,.26]);}
 if(character===2){cord(body,shirt,[[-.22,.9,-.21],[0,.62,-.27],[.22,.9,-.21]],.018);}
 if(character===3){add(body,new T.PlaneGeometry(.16,.15),leather,[.28,.5,-.25]);for(let i=0;i<4;i++)cord(body,shirt,[[.21+i*.04,.55,-.255],[.22+i*.04,.58,-.255]],.004);}
 // Weight continuous garments to the seated spine so collar and shoulders follow the S-curve.
 root.updateMatrixWorld(true);const garmentBones=[hips,spine,spine1,chest,neck],skeleton=new T.Skeleton(garmentBones),heights=[0,.15,.47,.82,1.06];
 for(const mesh of [...torsoParts])if(mesh.material===coat||mesh.material===shirt){const p=mesh.geometry.attributes.position,indices=[],weights=[];for(let i=0;i<p.count;i++){const y=p.getY(i)+mesh.position.y;let lo=0;while(lo<heights.length-2&&y>heights[lo+1])lo++;const hi=lo+1,t=T.MathUtils.clamp((y-heights[lo])/(heights[hi]-heights[lo]),0,1);indices.push(lo,hi,0,0);weights.push(1-t,t,0,0);}mesh.geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));mesh.geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));const garmentMesh=new T.SkinnedMesh(mesh.geometry,mesh.material);garmentMesh.position.copy(mesh.position);garmentMesh.quaternion.copy(mesh.quaternion);garmentMesh.scale.copy(mesh.scale);garmentMesh.castShadow=garmentMesh.receiveShadow=true;garmentMesh.frustumCulled=false;body.add(garmentMesh);root.updateMatrixWorld(true);garmentMesh.bind(skeleton,garmentMesh.matrixWorld);mesh.removeFromParent();torsoParts.splice(torsoParts.indexOf(mesh),1);}
 root.updateMatrixWorld(true);for(const [meshes,parent]of attachments){const group=new T.Group();parent.add(group);for(const mesh of meshes)group.attach(mesh);mergeDetail(group);}
 const remaining=body.children.filter(o=>o.isMesh&&!o.isSkinnedMesh);if(remaining.length){const accessories=new T.Group();hips.add(accessories);for(const mesh of remaining)accessories.attach(mesh);mergeDetail(accessories);}
 root.updateMatrixWorld(true);const feet=['LeftFoot','RightFoot'].map(n=>({bone:bones[n],target:bones[n].getWorldPosition(new T.Vector3())}));
 const characterStyle=createRider(body,archetype,{headRadius:.23,slots:{jacket:/jacket|coat/i,pants:/pants/i}});root.updateMatrixWorld(true);for(const {bone:foot,target}of feet)foot.position.copy(foot.parent.worldToLocal(target));

 const mixer=new T.AnimationMixer(horse),actions={};for(const clip of assets.horse.animations)actions[clip.name]=mixer.clipAction(clip);actions.idle_loop.play();
 return {character,characterStyle,skeleton,root,horse,human,body,mixer,actions,current:'idle_loop',socket:horse.getObjectByName('saddle_socket'),seat:new T.Vector3(),phase:0};
}
export function animateRaceRider(model,r,dt){
 const next=r.speed>5?'canter_loop':r.speed>.4?'walk_loop':'idle_loop';
 if(next!==model.current){model.actions[model.current].fadeOut(.2);model.actions[next].reset().fadeIn(.2).play();model.current=next;}
 const action=model.actions[next];action.timeScale=next==='canter_loop'?Math.max(.65,r.speed/13):next==='walk_loop'?Math.max(.5,r.speed/4):1;model.mixer.update(dt);
 const tuck=Math.min(1,r.y/.8);if(tuck>0)for(const name of ['upperarm_L','upperarm_R','forearm_L','forearm_R','calf_L','calf_R']){const b=model.horse.getObjectByName(name);if(b)b.rotation.x+=tuck*(name.startsWith('fore')?-.6:.35);}
 model.root.position.set(r.x,r.y,r.z);model.root.rotation.set(0,r.heading,0);
 const weightShift=T.MathUtils.clamp(r.turn*r.speed*.009,-.16,.16);
 model.human.rotation.z=T.MathUtils.damp(model.human.rotation.z,weightShift,10,dt);
 model.root.updateMatrixWorld(true);model.socket.getWorldPosition(model.seat);model.root.worldToLocal(model.seat);model.human.position.copy(model.seat);model.human.rotation.x=-(r.boosting?.34:Math.min(.19,r.speed*.009))-tuck*.08;model.human.position.y-=r.landed*.2;model.phase+=dt;model.characterStyle.update(model.phase,Math.min(1,r.speed/35.7),false);
}
