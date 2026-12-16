import * as T from './vendor/three.module.js';
import {mergeVertices} from './vendor/addons/utils/BufferGeometryUtils.js';
export function makeRevolver(){
 const gun=new T.Group(),steel=new T.MeshStandardMaterial({color:0x8f9b9e,metalness:.92,roughness:.22}),blue=new T.MeshStandardMaterial({color:0x26323b,metalness:.95,roughness:.3}),black=new T.MeshStandardMaterial({color:0x080b0d,roughness:.65}),brass=new T.MeshStandardMaterial({color:0xc29752,metalness:.8,roughness:.3}),walnut=new T.MeshStandardMaterial({color:0x422219,roughness:.48});
 const add=(parent,g,m,x=0,y=0,z=0)=>{const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;};
 const box=(p,m,x,y,z,w,h,d)=>add(p,new T.BoxGeometry(w,h,d),m,x,y,z);
 const tube=(p,m,points,r)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),24,r,8,false),m);
 // Side profile is authored as forward/up coordinates, then extruded across width.
 const profile=(parent,shape,mat,width=.09)=>{const g=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelSegments:10,steps:1,bevelSize:.009,bevelThickness:.009,curveSegments:48});g.translate(0,0,-width/2);g.applyMatrix4(new T.Matrix4().set(0,0,1,0,-1,0,0,0,0,-1,0,0,0,0,0,1));g.deleteAttribute('normal');g.deleteAttribute('uv');const smoothed=mergeVertices(g,1e-5);smoothed.computeVertexNormals();return add(parent,smoothed,mat);};
 const sideTube=(parent,mat,points,r=.009,x=0)=>tube(parent,mat,points.map(([u,v])=>[x,-u,-v]),r);
 // Sculpted elliptical grip sections replace flat extruded side panels.
 const gripVertices=[],gripIndices=[],rows=36,sides=48;
 for(let j=0;j<=rows;j++){const t=j/rows,v=-.065-.325*t,center=-.19-.12*Math.sin(t*Math.PI/2),half=.055+.035*Math.pow(t,3),thick=.039+.013*Math.sin(Math.PI*t);for(let i=0;i<=sides;i++){const a=i/sides*Math.PI*2;gripVertices.push(Math.sin(a)*thick,-(center+Math.cos(a)*half),-v);}}
 for(let j=0;j<rows;j++)for(let i=0;i<sides;i++){const a=j*(sides+1)+i,b=a+sides+1;gripIndices.push(a,a+1,b,a+1,b+1,b);}
 for(const j of [0,rows]){const centerIndex=gripVertices.length/3,t=j/rows;gripVertices.push(0,.19+.12*Math.sin(t*Math.PI/2),.065+.325*t);for(let i=0;i<sides;i++){const a=j*(sides+1)+i;gripIndices.push(centerIndex,...(j?[a,a+1]:[a+1,a]));}}
 const gripGeometry=new T.BufferGeometry();gripGeometry.setAttribute('position',new T.Float32BufferAttribute(gripVertices,3));gripGeometry.setIndex(gripIndices);gripGeometry.computeVertexNormals();const grip=add(gun,gripGeometry,walnut);grip.name='curved-walnut-grip';
 for(const side of [-1,1]){const screw=add(gun,new T.CylinderGeometry(.008,.008,.004,24),steel,side*.054,.275,.22);screw.rotation.z=Math.PI/2;}
 const frameShape=new T.Shape();frameShape.moveTo(-.14,-.135);frameShape.quadraticCurveTo(.01,-.12,.15,-.085);frameShape.quadraticCurveTo(.18,-.075,.18,-.045);frameShape.lineTo(.18,.12);frameShape.quadraticCurveTo(.18,.151,.13,.153);frameShape.lineTo(-.085,.153);frameShape.quadraticCurveTo(-.148,.135,-.145,.025);frameShape.quadraticCurveTo(-.142,-.06,-.14,-.135);frameShape.closePath();
 const window=new T.Path();window.moveTo(-.078,-.06);window.quadraticCurveTo(-.09,-.06,-.09,-.04);window.lineTo(-.09,.113);window.quadraticCurveTo(-.09,.132,-.07,.132);window.lineTo(.124,.132);window.quadraticCurveTo(.145,.132,.145,.11);window.lineTo(.145,-.04);window.quadraticCurveTo(.145,-.06,.125,-.06);window.closePath();frameShape.holes.push(window);
 const frame=profile(gun,frameShape,steel,.075);frame.name='open-cylinder-frame';frame.userData.cylinderOpening=true;
 sideTube(gun,blue,[[-.135,-.13],[-.10,-.205],[-.025,-.225],[.055,-.205],[.06,-.13],[.025,-.105]],.009);sideTube(gun,blue,[[-.035,-.105],[-.05,-.16],[-.025,-.202]],.008);
 const hammer=new T.Group();hammer.position.set(0,.125,-.085);gun.add(hammer);
 const hs=new T.Shape();hs.moveTo(-.014,-.045);hs.lineTo(.023,-.005);hs.quadraticCurveTo(.015,.04,-.03,.045);hs.quadraticCurveTo(-.065,.038,-.09,.075);hs.quadraticCurveTo(-.108,.09,-.12,.078);hs.quadraticCurveTo(-.085,.065,-.075,.025);hs.lineTo(-.026,-.02);hs.closePath();profile(hammer,hs,steel,.037);
 for(let i=0;i<5;i++)box(hammer,blue,0,.075+i*.007,-.06-i*.003,.044,.003,.012);
 // A rigid frame: the retained assembly group never breaks open.
 const hinge=new T.Group();gun.add(hinge);
 const cylinder=new T.Group();cylinder.position.set(0,-.035,-.04);hinge.add(cylinder);
 const cylinderGeometry=new T.CylinderGeometry(.089,.089,.19,96,16);const cp=cylinderGeometry.attributes.position;for(let i=0;i<cp.count;i++){const x=cp.getX(i),z=cp.getZ(i),y=cp.getY(i),r=Math.hypot(x,z);if(r<.08)continue;const a=Math.atan2(z,x),d=Math.atan2(Math.sin(a*6),Math.cos(a*6))/6,end=1-T.MathUtils.smoothstep(Math.abs(y),.055,.084),groove=.012*Math.exp(-d*d/.018)*end;cp.setXYZ(i,x*(r-groove)/r,y,z*(r-groove)/r);}cylinderGeometry.computeVertexNormals();add(cylinder,cylinderGeometry,blue).name='six-shot-cylinder';
 for(let i=0;i<6;i++){const a=i*Math.PI/3,x=Math.cos(a),z=Math.sin(a);add(cylinder,new T.CylinderGeometry(.021,.021,.004,16),black,x*.055,.098,z*.055);add(cylinder,new T.CylinderGeometry(.012,.012,.006,12),brass,x*.055,.102,z*.055);}
 const barrel=add(hinge,new T.CylinderGeometry(.034,.034,.49,32),blue,0,-.445,-.085);barrel.name='long-round-barrel';
 add(hinge,new T.CylinderGeometry(.036,.036,.025,32),steel,0,-.695,-.085);add(hinge,new T.CylinderGeometry(.023,.023,.027,24),black,0,-.697,-.085);
 // Ejector rod housing runs beneath the barrel, like the reference.
 add(hinge,new T.CylinderGeometry(.016,.016,.405,20),blue,0,-.415,-.025);
 const muzzle=new T.Object3D();muzzle.position.set(0,-.714,-.085);hinge.add(muzzle);
 const sightShape=new T.Shape();sightShape.moveTo(.61,.118);sightShape.lineTo(.66,.118);sightShape.quadraticCurveTo(.65,.16,.615,.16);sightShape.closePath();profile(hinge,sightShape,blue,.017);
 box(hinge,blue,0,.08,-.15,.04,.024,.016);
 for(const side of [-1,1]){for(const [u,v] of [[-.115,-.075],[-.055,-.10],[.13,-.07]]){const screw=add(gun,new T.CylinderGeometry(.01,.01,.006,16),blue,side*.06,-u,-v);screw.rotation.z=Math.PI/2;}sideTube(gun,brass,[[-.11,-.125],[-.015,-.11],[.12,-.09]],.0018,side*.06);}
 const cockingThumb=new T.Group();gun.add(cockingThumb);const thumb=add(cockingThumb,new T.CapsuleGeometry(.026,.075,5,10),new T.MeshStandardMaterial({color:0xbf906b,roughness:.75}),0,0,0);thumb.rotation.z=.6;cockingThumb.visible=false;
 const latch=box(gun,blue,.06,.105,-.015,.012,.04,.028);
 const shells=new T.Group();cylinder.add(shells);for(let i=0;i<6;i++){const a=i*Math.PI/3;add(shells,new T.CylinderGeometry(.018,.018,.11,12),brass,Math.cos(a)*.055,.17,Math.sin(a)*.055);}shells.visible=false;
 const loader=new T.Group();loader.position.set(0,.29,-.04);hinge.add(loader);add(loader,new T.CylinderGeometry(.088,.088,.045,20),black);for(let i=0;i<6;i++){const a=i*Math.PI/3;add(loader,new T.CylinderGeometry(.019,.019,.12,12),brass,Math.cos(a)*.055,-.085,Math.sin(a)*.055);}loader.visible=false;
 const flash=new T.Group();flash.position.copy(muzzle.position);hinge.add(flash);const glow=new T.MeshBasicMaterial({color:0xffe9b0,transparent:true,opacity:.95,depthWrite:false});const flame=add(flash,new T.ConeGeometry(.12,.36,7),glow,0,-.16,0);flame.rotation.z=Math.PI;const core=add(flash,new T.SphereGeometry(.09,8,6),new T.MeshBasicMaterial({color:0xffffff}),0,-.025,0);core.scale.y=1.5;flash.visible=false;
 return {gun,muzzle,flash,hinge,cylinder,hammer,cockingThumb,latch,shells,loader};
}

export function applyRevolverReload(rig,motion){
 // The frame and barrel stay rigid; only the cylinder moves out to the left.
 rig.hinge.rotation.set(0,0,0);
 rig.cylinder.position.x=motion.open?-motion.open*.25:0;
 rig.loader.position.x=rig.cylinder.position.x;
 rig.loader.position.y=.33-motion.load*.24;
 rig.shells.visible=motion.eject>.01;rig.shells.position.y=motion.eject*.35;
 rig.loader.visible=motion.loading;
 rig.latch.rotation.x=motion.open*.18;
}
