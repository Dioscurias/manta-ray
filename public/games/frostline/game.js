const $=id=>document.getElementById(id),pi=Math.PI,{sin,cos,abs,min,max,floor,round}=Math,clamp=(x,a,b)=>max(a,min(x,b)),V=T.Vector3,
renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true}),scene=new T.Scene,cam=new T.PerspectiveCamera(56,1,.06,1100),sky=new T.Group,world=new T.Group,rider=new T.Group,body=new T.Group
const ambient=new T.HemisphereLight(0xaccaff,0xbac9e2,1.65),slope=new T.Group;slope.add(rider);scene.add(sky,world,slope,ambient)
const sun=new T.DirectionalLight(0xfff1d9,2.15);sun.position.set(7,10,-3);scene.add(sun)
let seed=42,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const color=c=>new T.Color(c),mix=(a,b,t)=>color(a).lerp(color(b),t)
let pos=[],cols=[]
function tri(a,b,c,col){pos.push(...a,...b,...c);let v=color(col);for(let i=0;i<3;i++)cols.push(v.r,v.g,v.b)}
function quad(a,b,c,d,col){tri(a,b,c,col);tri(c,d,a,col)}
function batch(parent,fog=true){let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));let m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog}));parent.add(m);pos=[];cols=[];return m}
function mesh(parent,g,c,x=0,y=0,z=0,basic=false){let m=new T.Mesh(g,basic?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,flatShading:false,roughness:.8}));parent.add(m);m.position.set(x,y,z);return m}
function ball(p,c,x,y,z,w,h,d,n=12){let m=mesh(p,new T.SphereGeometry(1,n,9),c,x,y,z);m.scale.set(w,h,d);return m}
function pipe(p,c,a,b,r,s=r,n=10){let u=new V(...a),v=new V(...b),m=mesh(p,new T.CylinderGeometry(s,r,u.distanceTo(v),n),c,...u.clone().lerp(v,.5).toArray());m.quaternion.setFromUnitVectors(new V(0,1,0),v.sub(u).normalize());return m}
function clear(p){p.traverse(m=>{if(m.geometry){if(m.isInstancedMesh)m.dispose();m.customDepthMaterial?.dispose();m.geometry.dispose();m.material.dispose()}});p.clear()}
const courses=[
['Pine Ridge','Easy',1050,65,3400,0x2977bf,0xfff8ed,0x7898c9,0xe2efff],
['Solar Bowl','Medium',1460,78,6500,0x695eaf,0xffc374,0x8776a7,0xffe7dc],
['Polar Pass','Expert',1850,91,10000,0x071637,0x66ccb9,0x324779,0xb6d9ff]]
let index=0,C,mode='home',style=0,muted=false,save={}
try{save=JSON.parse(localStorage.frostlineV3||'{}');style=save.style||0;muted=!!save.muted;index=save.course||0}catch{}
function persist(){try{localStorage.frostlineV3=JSON.stringify(save)}catch{}}
function texture(src){
let m=typeof Image==='undefined'?new T.Texture():new T.TextureLoader().load(src)
m.colorSpace=T.SRGBColorSpace;return m}
const firs=texture('assets/firs.webp');let spruceMap=null;const spruce=()=>spruceMap??=texture('assets/spruce.webp');const env=null;
const textile=texture('assets/textile.webp'),granite=texture('assets/granite.webp'),powderMap=texture('assets/powder.webp')
for(let map of [textile,granite,powderMap]){map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.anisotropy=8}
const snowMap=(()=>{
let n=512,data=new Uint8Array(n*n*4)
for(let i=0;i<n*n;i++){
let x=i%n,y=floor(i/n),a=2*pi*x/n,b=2*pi*y/n
let k=229+rand()*15+4*sin(a*3+sin(b*2))+3*sin(18*a+3*sin(b)+sin(5*b))+3*sin(123*a+sin(b*3))
data.set([min(k,255),min(k,255),min(k+3,255),255],4*i)}
let m=new T.DataTexture(data,n,n);m.wrapS=m.wrapT=T.RepeatWrapping;m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter;m.generateMipmaps=true;m.anisotropy=4;m.needsUpdate=true;return m})()
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);scene.add(sun.target)
Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:.1,far:140});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.028;sun.shadow.bias=-.00014
let skyTime={value:0},ranges=[],currentSky=-1
const weatherNoise=`
float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float billow(vec2 p){float v=0.,a=.55;for(int i=0;i<5;i++){v+=a*noise2(p);p=mat2(1.73,-1.19,1.19,1.73)*p+4.6;a*=.49;}return v;}
`
function hashLand(x,y){
let n=Math.imul(x,374761393)+Math.imul(y,668265263)
n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/2147483648-1}
function crag(x,y){
let i=floor(x),j=floor(y),u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v)
return (hashLand(i,j)*(1-u)+hashLand(i+1,j)*u)*(1-v)+(hashLand(i,j+1)*(1-u)+hashLand(i+1,j+1)*u)*v}
function rangeMesh(layer){
let radius=[405,890,1680][layer],cols=[768,1856,1232][layer],rows=[38,78,49][layer],verts=[],faces=[]
let phase=17*index+layer*47
for(let i=0;i<cols;i++){
let angle=i/cols*2*pi,s=sin(angle),c=cos(angle)
let lobe=crag(s*5+phase,c*5+6)
let crest=.065+.059*lobe
if(layer===1)crest=.07+.09*lobe+.16*Math.exp(-abs(s-.47)*6)+.16*Math.exp(-abs(s+.43)*7)-.092*Math.exp(-abs(s+.01)*7)
if(layer===0)crest=-.134+.083*lobe+.18*abs(s)**3-.045*c
if(layer===2)crest=.102+.059*lobe
for(let j=0;j<=rows;j++){
let f=j/rows,depth=(f-.74)*.57
let r=1+depth+.067*crag(s*3+phase,c*3)+.012*crag(s*13,c*13-phase)
let xx=r*s,zz=r*c
let px=xx*9+phase+1.04*crag(xx*6,zz*6),pz=zz*9+3.2+.82*crag(zz*5,xx*5)
let ridges=0,a=.082
for(let k=0;k<6;k++){let v=crag(px,pz);ridges+=a*(.48-abs(v));let tx=px;px=px*1.84+pz*.97+19;pz=pz*1.84-tx*.97+13;a*=.49}
let h=crest*(layer===0?1:.74)+(layer===0?-.015:-.047)+ridges*(layer===0?.48:.81)-abs(depth+.048*crag(xx*9,zz*9+phase))*(layer===0?.84:1.02)
if(index!==2&&c>0)h-=.179*Math.exp(-((s+.34)**2)/.043);if(j===0)h=-.83
verts.push(radius*xx,radius*h,-radius*zz)
if(j){let b=i*(rows+1)+j,e=((i+1)%cols)*(rows+1)+j;faces.push(b-1,e-1,b,e-1,e,b)}
}}
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(faces);g.computeVertexNormals()
let mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{rock:{value:granite},snow:{value:powderMap},sunny:{value:color([0xfff0d8,0xffbb82,0x8bb9e5][index])},haze:{value:color([0xc3d5ee,0xf0c8b8,0x526f96][index])},layer:{value:layer},radius:{value:radius}},vertexShader:`
varying vec3 point,n;void main(){point=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*(.9999+.00009*min(1.,gl_Position.w/2400.));}`,fragmentShader:`
uniform sampler2D rock,snow;uniform vec3 haze,sunny;uniform float layer,radius;varying vec3 point,n;
void main(){
vec3 N=normalize(n);if(N.y<0.)N=-N;
float around=atan(point.x,-point.z)*radius;vec2 q=vec2(around,length(point.xz)-radius+point.y*1.4);
vec3 detail=texture2D(rock,q/53.).rgb;
float coarse=texture2D(rock,q/173.).r;
float fleck=texture2D(snow,q/64.).r;
float h=point.y/radius;
float cover=smoothstep(.16,.44,N.y+.34*(detail.r-.21)+.42*(coarse-.22)+.62*h);
float sunlight=dot(N,normalize(vec3(-.62,.45,-.64)));
float glow=smoothstep(.02,.32,sunlight+coarse*.16-.06);
vec3 dark=mix(vec3(.075,.095,.15)+detail*.16,vec3(.36,.47,.72)*(.82+.14*fleck),cover);
vec3 bright=mix(vec3(.13,.125,.13)+detail*.6,vec3(.94+.1*fleck),cover)*sunny;
vec3 rgb=mix(dark*mix(.49,.98,N.y),bright*(.68+sunlight*.38),glow);
float mist=clamp(.05+layer*.12+smoothstep(.08,-.37,h)*.59,0.,.93);
if(layer<.5){rgb=mix(rgb,vec3(.12,.17,.25)+.2*detail,clamp(.6-2.*coarse,0.,.45));}
vec3 valley=mix(rgb,haze,mist);
float hazeSun=max(0.,dot(normalize(point),normalize(vec3(-.36,.137,-1.))));
valley+=sunny*pow(hazeSun,12.)*(.054+.11*layer)*step(.6,sunny.r);
gl_FragColor=vec4(valley,1.);
#include <colorspace_fragment>
}`.replace('smoothstep(.08,-.37,h)','(1.-smoothstep(-.37,.08,h))')})
let m=new T.Mesh(g,mat);sky.add(m);ranges.push(m)
}
function panorama(){
if(currentSky===index)return;currentSky=index;clear(sky);ranges=[];cam.far=11000
let dome=new T.Mesh(new T.SphereGeometry(3000,48,28),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{clock:skyTime,blue:{value:color([0x1f5aa6,0x434d8c,0x081a36][index])},horizon:{value:color([0xdbe6f6,0xffc79c,0x88a7c4][index])},light:{value:color([0xfff6ea,0xffbe86,0xbde5ff][index])},elevation:{value:[.137,.105,.178][index]},night:{value:index===2?1:0}},
vertexShader:'varying vec3 sight;void main(){sight=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
varying vec3 sight;uniform float clock,elevation,night;uniform vec3 blue,light,horizon;
${weatherNoise}
void main(){
vec3 v=normalize(sight);float h=max(0.,v.y);
vec3 sun=normalize(vec3(-.36,elevation,-1.));float r=distance(sun,v);
vec3 col=mix(horizon,blue,1.-exp(-h*5.4));
vec2 p=v.xz/(h+.055);float c=billow(p*vec2(1.28,1.76)+vec2(clock*.009,7.));
float streak=billow(p*vec2(.72,3.2)+c*1.83+clock*.009);
col=mix(col,mix(horizon,light,.43),.42*smoothstep(.52,.9,.6*c+.4*streak)*smoothstep(.05,.2,h));
vec2 bank=vec2(atan(v.x,-v.z)*3.1+clock*.0016,h*9.);
float turn=atan(v.x,-v.z),wrap_=.5*smoothstep(2.35,3.14159,abs(turn));vec2 other=bank-vec2(sign(turn)*6.28319*3.1,0.);
float puff=billow(bank+billow(bank*1.9)*.7);if(wrap_>0.)puff=mix(puff,billow(other+billow(other*1.9)*.7),wrap_);float top=smoothstep(.36,.03,h)*smoothstep(-.02,.05,h);
float body=smoothstep(.44,.74,puff+.16*top)*top;
float shine=billow(bank+vec2(-.16,.2));if(wrap_>0.)shine=mix(shine,billow(other+vec2(-.16,.2)),wrap_);
float lit=smoothstep(.3,.8,shine-puff*.35+.42);
col=mix(col,mix(mix(horizon,blue,.22),light*1.08,lit)*(1.-night*.62),body*.86);
col+=light*(.10*exp(-3.*r)+.42*exp(-10.*r)+1.3*exp(-40.*r)+16.*(1.-smoothstep(.022,.027,r)))*(1.-night*.68);
if(night>.5&&h>.03){
 float a=atan(v.x,-v.z),w=clock*.033;
 float wave=.232+.063*sin(a*5.+w)+.034*sin(a*11.-w)+.014*sin(29.*a+w);
 float z=h-wave;
 float folds=.38+.62*mix(noise2(vec2(96.*a+13.*z,w)),noise2(vec2(96.*(a-sign(a)*6.28319)+13.*z,w)),wrap_);
 float bands=smoothstep(-.03,.018,z)*exp(-max(0.,z)*9.)*folds;
 col+=mix(vec3(.024,.47,.29),vec3(.21,.12,.44),smoothstep(.012,.19,z))*bands*(.56+.37*sin(4.*a+w));
}
col+=night*step(.999,hash(floor(p*280.)))*smoothstep(.14,.43,h);
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`}))
dome.renderOrder=-5;sky.add(dome);for(let k=0;k<3;k++)rangeMesh(k)
scene.background=color(C[5]);sun.color.set([0xffe3bd,0xffb47a,0xb4d0ff][index]);ambient.color.set([0xa9c2ff,0xa6a4ee,0xa3b4d6][index]);ambient.groundColor.set([0xb4bfe0,0xc2a9c4,0x8c9cbc][index]);sun.intensity=SUN[index]
}
const SUN=[6.1,5.6,1.5]
function scenery(x,d,now){
let day=index!==2&&mode!=='home'
ambient.intensity=inside||!day?2.06:1.62
if(day&&!inside)sun.position.copy(sun.target.position).add(new V(-20,17,-41))
else if(mode==='home')sun.intensity=[5.2,4.7,1.5][index]
if(day)sun.intensity=inside?2.8:SUN[index]
if(free){forestDetail(x,d);if(massif.visible){farStream(x,d);fitNearBox(x,d)}}skyTime.value=now;sky.position.copy(cam.position);sky.rotation.y=0
for(let k=0;k<3;k++){
let radius=[405,890,1680][k]
ranges[k].visible=!exploring();ranges[k].position.set(-.14*radius*sin(x/(radius*.32)),.025*radius*sin(d/480),.14*radius*sin(d/(radius*.32)))
}}

function snowChunk(start){
let g=new T.PlaneGeometry(114,60,114,60),a=g.attributes.position
g.rotateX(-pi/2);g.translate(0,0,-start-30)
for(let i=0;i<a.count;i++){let x=a.getX(i),d=-a.getZ(i)
a.setY(i,height(x,d)+.014*sin(x*4+d*1.53));g.attributes.uv.setXY(i,x/7,d/7)}
g.computeVertexNormals()
let m=new T.Mesh(g,new T.MeshStandardMaterial({map:snowMap,bumpMap:snowMap,bumpScale:.047,color:[0xf6faff,0xffdfda,0x91acda][index],roughness:.79}))
m.receiveShadow=true;m.userData.chunk=start;world.add(m)
}
let forest=[]
function plant(start){
if(!forest.length)return
let m=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:spruce(),alphaTest:.52,side:T.DoubleSide,color:[0xffffff,0xffcaa2,0x7793c1][index]}),forest.length*2)
let inst=new T.Object3D
forest.forEach(([x,y,z,h],i)=>{
for(let k=0;k<2;k++){
inst.position.set(x,y+h*.5,z);inst.scale.set(h*(.46+.16*rand()),h,1);inst.rotation.y=.43*sin(x+z)+k*1.57;inst.updateMatrix()
m.setMatrixAt(i*2+k,inst.matrix);m.setColorAt(i*2+k,color(0xffffff).multiplyScalar(.69+.31*rand()))}})
m.castShadow=true;m.userData.chunk=start;world.add(m);forest=[]
}

const center=d=>[8,13,16][index]*sin(d*[.016,.018,.019][index])+(2+index)*sin(d*.035)
const width=d=>[17,19,14][index]+3*sin(.021*d)+2*cos(.041*d)
function height(x,d){if(free){let h=alpine(x,d)-summitZero();return exploring()?terminalSnow(x,d,hutSnow(x,d,trailHeight(x,d,h))):h}
let z=x-center(d),b=max(0,abs(z)-width(d)*.59),s=sin(.056*d),f=.5+.5*sin(.031*d)
return -d*(.245+.027*index)+2.28*sin(d*.039)+1.31*sin(.071*d)+.37*sin(x*.19+d*.058)+.18*cos(.37*x-.133*d)-.18+
 z*z*(.003+.003*f)+min(1,b*.15)*(.42*sin(.42*x+.18*d)+.23*cos(.73*x-.32*d))+min(17,b*b*.027)*(.83+.25*s+.14*sin(x*.25))
}
const at=(x,d,y=0)=>[x,height(x,d)+y,-d]
let items=[],ramps=[],total,free=true
function pine(x,d,h){forest.push([x,height(x,d)-.39,-d,h])}
function rock(x,d,r){
let geo=new T.IcosahedronGeometry(1,2),v=geo.attributes.position
let posAt=j=>{
let a=v.getX(j),b=v.getY(j),c=v.getZ(j),k=r*(1+.095*sin(9*a+4*b)*cos(7*c)+.085*cos(7*a-6*b))
return [x+a*k*1.23,height(x,d)+b*k*.88-.23*r,-d+c*k*.88]}
for(let j=0;j<v.count;j+=3){
let a=posAt(j),b=posAt(j+1),c=posAt(j+2),h=(a[1]-height(x,d))/r
let n=new V(...b).sub(new V(...a)).cross(new V(...c).sub(new V(...a))).normalize()
let light=clamp(.42+n.x*.45+n.y*.34-n.z*.18,0,1)
tri(a,b,c,h>.34&&n.y>.08?mix(C[7],C[8],light):mix(0x202938,index===2?0x394459:0x605857,light*.85+rand()*.12))}
geo.dispose()}
function flag(x,d,s){
let y=height(x,d),h=2.65
quad([x-.035,y-.1,-d],[x+.035,y-.1,-d],[x+.035,y+h,-d],[x-.035,y+h,-d],0x182337)
let pt=(i,k)=>[x+s*(.49+.13*sin(i*.33))*k,y+.43+i*.137,-d+.12*k*sin(i*.59)]
for(let i=0;i<16;i++)quad(pt(i,0),pt(i,1),pt(i+1,1),pt(i+1,0),i===4||i===6?0xfffbef:mix(0xff3108,0xff7914,.5+.5*sin(i*.59)))
}
function kicker(X,D){
ramps.push({x:X,d:D})
for(let j=0;j<16;j++){
let a=D-8+j*.5,b=a+.5
let pt=(s,d)=>at(X+s*3.25,d,2.04*((d-D+8)/8)**2+.034)
quad(pt(-1,a),pt(1,a),pt(1,b),pt(-1,b),j===15?0x2693b0:mix(C[7],C[8],.66+j/50))
for(let s of [-1,1]){
quad(pt(s,a),pt(s,b),at(X+s*3.9,b),at(X+s*3.9,a),s>0?C[8]:C[7])
quad(pt(s,a),pt(.965*s,a),pt(.965*s,b),pt(s,b),0x318eac)}
}
quad(at(X-3.25,D),at(X+3.25,D),at(X+3.25,D,2.075),at(X-3.25,D,2.075),0x9eb6cc)
}
const routes=[
['Summit',9,'#3ad89d',[[-25,0],[0,0],[28,4],[54,0]]],
['Cedar Creek',8,'#3ad89d',[[54,0],[102,-30],[151,-42],[217,-42],[263,-23],[317,8]]],
['High Traverse',6,'#54bfff',[[54,0],[93,24],[142,31],[203,66],[253,54],[317,8]]],
['Lodge Run',10,'#3ad89d',[[317,8],[360,4],[408,-9]]],
['Stone Gate',6,'#54bfff',[[408,-9],[459,-44],[504,-68],[555,-68],[633,-33],[710,0]]],
['Lookout',8,'#3ad89d',[[408,-9],[482,31],[555,62],[623,48],[710,0]]],
['The Chute',4,'#ffc66b',[[408,-9],[483,-3],[536,-16],[624,9],[710,0]]],
['Crossroads',9,'#3ad89d',[[710,0],[741,5],[802,0]]],
['Timberline',8,'#3ad89d',[[802,0],[875,-44],[966,-57],[1020,-27],[1074,-36],[1142,0]]],
['Lift Line',6,'#54bfff',[[802,0],[868,36],[932,45],[1008,45],[1086,24],[1142,0]]],
['Base Village',13,'#3ad89d',[[1142,0],[1220,3],[1280,0]]]]
const expertColor='#ff6178'
const blackRuns=[
{label:'Breakaway',desc:'Two cliff drops',spawn:79,from:54,to:317,features:[131,206],route:[[54,0],[91,-3],[139,-3],[169,-2],[211,-2],[241,-2],[278,14],[317,8]],w:4.5},
{label:'Needle Eye',desc:'Steep rock canyon',spawn:495,from:459,to:633,features:[],route:[[459,-44],[485,-87],[508,-100],[531,-102],[551,-93],[575,-99],[601,-78],[633,-33]],w:3.65},
{label:'Skyline',desc:'Three big-air jumps',spawn:839,from:802,to:1142,features:[887,967,1055],route:[[802,0],[847,0],[901,0],[950,0],[1003,0],[1055,0],[1094,0],[1142,0]],w:6.4}]
blackRuns.forEach((r,j)=>{r.id=j+11;routes.push([r.label,r.w,expertColor,r.route])})
const blackName=r=>r.label
function dropBlack(r){
start();P.sport=ground
P.blackStart=r.id;P.d=r.spawn;P.x=pathX(r.id,P.d);P.y=height(P.x,P.d);P.v=14
P.yaw=Math.atan((pathX(r.id,P.d+8)-P.x)/8);rig.camera=P.yaw
stream(P.x,P.d);say(blackName(r),1.35)}
function blackChoices(target){
for(let r of blackRuns){
let b=document.createElement('button');b.className='blackPick'
b.innerHTML='<strong>'+blackName(r)+'</strong><small>'+r.desc+'</small>'
b.onclick=()=>dropBlack(r);$(target).append(b)}}
function blackMenu(){
dialog('Extreme trails','<div id="blackList"></div><p>Drop into a branch or follow the red markers in Free Ride. Brake before tight turns. Ride over the lip to launch, then release the spin keys before touching down. R retries your selected line.</p>',[['Back',home]])
blackChoices('blackList')}
$('extreme').onclick=blackMenu
$('mapStart').onclick=()=>openMap()
function shapeBlack(r,d,v){
let strength=smooth((d-r.from-17)/21)*smooth((r.to-d-17)/21)
if(r.id===12){
let step=4.6*smooth((d-480)/34)-11.6*smooth((d-517)/31)+7*smooth((d-554)/45)
return (step+smooth((v-2.1)/4)*3.2+.19*sin(d*.37))*strength}
let y=0
for(let lip of r.features){
let a=d-lip
if(r.id===11){
let depth=lip===131?5:7
y+=(depth*.42*smooth((a+36)/30)-depth*smooth(a/3)+depth*.58*smooth((a-17)/38))*smooth((9-v)/5)
}else{
let size=lip===887?1.62:lip===967?2.1:2.65
let kicker=a<0?clamp((a+10)/10,0,1)**2:1-smooth(a/4)
y+=size*kicker*smooth((3.5-v)/1.45)}
}
return y*strength}
function hitBlack(p,old){
if(!exploring()||p.air||p.crash||p.v<5)return
for(let r of blackRuns)for(let lip of r.features){
if(old>=lip||p.d<lip)continue
let v=abs(p.x-pathX(r.id,lip))
if(v>(r.id===11?4:2.85))continue
let direction=cos(p.yaw),x=p.x-sin(p.yaw),z=p.d-direction
let grade=height(x,z)-height(x-sin(p.yaw),z-direction)
if(r.id===13)grade=height(p.x,p.d)-height(x,z)
leaveSnow(p,r.id===11?p.v*grade+1.55:clamp(p.v*grade+.45,-1,5.4)+(p.load?min(1,p.load/.6)*1.9:0),true);p.load=0
p.y=height(p.x,p.d)+.145;p.land=0
}}
function blackInfo(path){
if(!path||path.id<11)return ''
let r=blackRuns[path.id-11]
if(r.id===12)return P.d<522?'Brake before the bend':'Narrow rock walls'
let lip=r.features.find(d=>d>P.d)
if(!lip)return 'Rejoin the trail below'
let i=r.features.indexOf(lip)
return (r.id===11?(i===0?'5 m drop':'7 m drop'):'Jump '+(i+1)+'/3')+' · '+Math.ceil(lip-P.d)+' m ahead'}

const spots=[['Summit',0,0],['Creek Bridge',1,184],['Trapper’s Hut',2,204],['Mid Lodge',3,356],['Stone Gate',4,529],['Lookout Tower',5,553],['The Chute',6,544],['Crossroads',7,748],['Timber Camp',8,960],['Chairlift',9,956],['Base Village',10,1200]]
let lines=[],trailRows=[],stops=[],found=[],mapReturn='',lastPlace='',routeHUD='',trailBuilt=false
const exploring=()=>free&&!chase
function pathX(id,d){
let pts=lines[id][3]
for(let j=1;j<pts.length;j++){
let [e,b]=pts[j], [f,a]=pts[j-1];if(d>e)continue
let u=clamp((d-f)/(e-f),0,1),u2=u*u,u3=u*u2
let l=pts[j-2]||pts[j-1],r=pts[j+1]||pts[j]
let slope0=(b-l[1])/(e-l[0]),slope1=(r[1]-a)/(r[0]-f)
if(a===b)slope0=slope1=0
return a+(b-a)*(3*u2-2*u3)+(e-f)*(slope0*(u3-2*u2+u)+slope1*(u3-u2))}
return pts[pts.length-1][1]}
function network(){
lines=routes.map(([n,w,c,pts],i)=>[n,w*(1-index*.07),c,pts.map(([d,x])=>[d,x*(1+index*.09)+(d>80&&d<1140?index*4*sin(d*.035)*(i===13&&d>802?.15:i===11&&d<317?.25:i===12&&d>459&&d<633?.4:1):0)])])
trailRows=[]
for(let d=0;d<=1280;d++){
let row=[];lines.forEach(([n,w,c,pts],i)=>{if(d<pts[0][0]||d>pts[pts.length-1][0])return
let x=pathX(i,d);row.push({id:i,x,w,dx:pathX(i,d+1)-x})});trailRows.push(row)}
stops=spots.map(([name,id,d])=>({name,id,d,x:pathX(id,d)}))
found=save['visited'+index]||[0];planHuts()
}
function nearest(x,d){
if(!exploring()||d< -20||d>=1280)return null
let row=trailRows[max(0,floor(d))],best=1e9,point=null
for(let path of row){let q=x-path.x-path.dx*max(0,d-floor(d)),t=abs(q)-path.w
if(t<best){best=t;point=path}}
return point}
function offset(path,x,d){return x-path.x-path.dx*(d-floor(d))}
function smooth(v){v=clamp(v,0,1);return v*v*(3-2*v)}
function trailHeight(x,d,h){
let path=nearest(x,d);if(!path)return h
let v=abs(offset(path,x,d)),u=v-path.w
if(u>15)return h
let base=-d*[.295,.318,.384][index]+1.17*sin(d*.042)+.35*sin(d*.088)+.14*sin(x*.24+d*.026)
let blend=smooth((15-u)/16)*smooth((d+20)/17)*smooth((1280-d)/48)
let cut=.006*v*v+.63*Math.exp(-((u-1)**2)/3)
if(path.id>=11)cut+=shapeBlack(blackRuns[path.id-11],d,v)
if(path.id===6)cut+=.86*sin(.18*d)*smooth((d-438)/30)*smooth((680-d)/40)
if(path.id===1&&d>170&&d<198)cut-=smooth((v-4.65)/3.6)*smooth((14-abs(d-184))/5)*4.1
return h+(base+cut-h)*blend}
function discover(p){
if(!exploring())return
if(!p.baseReached&&p.d>1210&&p.d<1211&&abs(p.x-pathX(10,1210))<22){p.baseReached=true;bankLine(true);say('Base Village'+(p.score?'  ·  '+p.score.toLocaleString()+' pts':'')+'  ·  M  ·  Lift',3)}
for(let i=1;i<stops.length;i++){
let a=stops[i]
if(abs(p.d-a.d)<12&&abs(p.x-a.x)<15&&!found.includes(i)){
found.push(i);save['visited'+index]=found;milestone(a.name+'  ·  '+found.length+'/'+stops.length)}}
}
function routeStatus(){
let path=nearest(P.x,P.d)
return path&&abs(offset(path,P.x,P.d))<path.w+3?path:null}
// The run as one line: summit at the top, village at the bottom, forks as ticks.
function runLine(){
let y=d=>round(4+clamp(d,0,1200)/1200*152),here=nearest(P.x,P.d),s=''
for(let a of stops)s+='<path d="M1 '+y(a.d)+'h'+(found.includes(stops.indexOf(a))?10:5)+'" stroke="#fff" stroke-opacity="'+(found.includes(stops.indexOf(a))?.95:.5)+'"/>'
for(let r of blackRuns)s+='<path d="M1 '+y(r.from)+'V'+y(r.to)+'" stroke="#ff6178" stroke-width="3"/>'
return '<svg viewBox="0 0 22 160"><path d="M1 4V156" stroke="#fff" stroke-opacity=".55"/>'+s+'<path d="M22 '+(y(P.d)-5)+'L13 '+y(P.d)+'L22 '+(y(P.d)+5)+'Z" fill="#fff" stroke="none"/></svg>'}
function updateCompass(){
if(liftTrip)return
$('trailMap').hidden=!exploring()||immersive||mode!=='ride'
if($('trailMap').hidden)return
let name=routeStatus()
let nextFork=[54,408,459,802].find(d=>d>P.d&&d-P.d<55)
$('junction').hidden=!nextFork||!name
if(nextFork&&name)put('junction','Fork in '+Math.ceil(nextFork-P.d)+' m' )
if(name?.id>=11){$('junction').hidden=false;put('junction',blackInfo(name))}
if(!name&&P.t>=(P.nextArea||0)){P.nextArea=P.t+.5;P.area=region(P.x,P.d)}
$('mini').style.visibility=wildness(P.x,P.d)>.6?'hidden':''
$('trailName').textContent=name?lines[name.id][0]:P.area||'Backcountry'
$('trailName').style.setProperty('--c',name?lines[name.id][2]:'#fff')
if(P.t>=(P.nextMap||0)){
P.nextMap=P.t+.105;$('mini').innerHTML=runLine()
put('trailCount',altitude(P.y).toLocaleString()+' m')}
}
function dropAt(i){
let a=stops[i];start()
P.d=max(0,a.d-18);P.x=pathX(a.id,P.d);P.y=height(P.x,P.d);P.v=7
P.yaw=Math.atan((pathX(a.id,P.d+6)-P.x)/6);setMark(P,7)
stream(P.x,P.d);say(a.name,1.2)}
$('trailMap').onclick=()=>openMap()
const signMaps=new Map()
function signTexture(text,paint){
if(!document.createElement('canvas').getContext)return null
let id=text+paint
if(signMaps.has(id))return signMaps.get(id)
let t=printMap('wayfinding'+id,1024,186,(c,w,h)=>{
c.fillStyle=paint;c.fillRect(0,0,w,h)
let grad=c.createLinearGradient(0,0,0,h)
for(let [x,a] of [[0,'#11130c99'],[.09,'#fff9e61a'],[.64,'#21312f18'],[1,'#00061262']])grad.addColorStop(x,a)
c.fillStyle=grad;c.fillRect(0,0,w,h)
c.strokeStyle='#e6dcc255';c.lineWidth=2;c.strokeRect(11,11,1002,164)
for(let i=0;i<900;i++){
c.fillStyle=i%2?'#00061117':'#fbecd617'
c.fillRect(1024*abs(sin(i*7)),186*abs(cos(i*43)),1+7*sin(i),1)}
let branded=!/[↑↗↖]/.test(text)&&!text.includes('DROP')&&!text.includes('JUMP')
if(branded){mark(c,56,63,108,'#ffbd70');c.fillStyle='#ffdeb688';c.fillRect(191,36,2,114)}
c.fillStyle='#fff2db';c.textAlign='center';c.textBaseline='middle'
c.font='bold 92px Helvetica,Arial';c.fillText(text,branded?583:512,98,branded?710:904)
for(let x of [26,998])for(let y of [25,161]){c.fillStyle='#101418';c.beginPath();c.arc(x,y,8,0,7);c.fill();c.fillStyle='#c4b9a8';c.beginPath();c.arc(x-1,y-2,5,0,7);c.fill()}})
signMaps.set(id,t);return t}
let huts=[],foot=false,lookPitch=0,pace=0,dragLook=null,inside=null,nearHut=null
const warm=new T.PointLight(0xffd3a4,0,10,1.7)
scene.add(warm)
function planHuts(){
huts=[]
function add(id,side,forward,name,type=0){
let a=stops[id],x=a.x+side,d=a.d+forward
huts.push({id,x,d,name,type,y:trailHeight(x,d-3,alpine(x,d-3)-summitZero())+.27})}
add(0,13,19,'Summit Lodge')
add(2,12,0,'Trapper’s Hut',1);add(3,13,0,'Mid Lodge');add(3,-14,10,'Pine Café',2)
add(7,15,0,'Crossroads Cabin',1);add(8,-15,0,'Timber Camp',1)
add(10,15,0,'Village Inn',2);add(10,-16,10,'Base Lodge')
}
function hutSnow(x,d,y){
for(let a of huts){
let u=abs(x-a.x),v=d-a.d
if(u>9||v>15||v< -11)continue
let blend=smooth((9-u)/4.2)*smooth((v+11)/5.6)*smooth((8-v)/4.4)
y+=(a.y-.19-y)*blend;if(v>3)y-=max(0,y-a.y+.24+(v-3)*.26)*smooth((8-u)/3.6)*smooth((15-v)/3.5)*smooth((v-3)/3)}
return y}
const timberTex=(()=>{
let w=1024,h=256,t=new Uint8Array(w*h*4)
let r=3529,grain=()=>((r=Math.imul(r,1664525)+1013904223>>>0)/4294967296)
for(let y=0;y<h;y++){
let cut=grain()*12
for(let x=0;x<w;x++){
let k=y+5*sin(x*.006+.015*y)+2.05*cos(.012*x-.04*y)+1.13*sin(.026*x+.032*y),knot=0
for(let [a,b] of [[147,90],[698,217],[843,47]]){
let dx=(x-a)*.38,dy=y-b,d2=dx*dx+dy*dy,ring=Math.sqrt(d2)
k+=dy*1.7*Math.exp(-.0012*d2)
knot+=Math.exp(-.013*d2)*91+Math.exp(-.00092*d2)*18*sin(1.28*ring)}
let f=.67*sin(.38*k+.8*sin(x*.003))+sin(.93*k+.22*sin(.07*x))+.83*sin(1.87*k)+.3*sin(k*3.45)
let v=clamp(186+cut+14*f-14*max(0,f-1.7)-knot+grain()*21,53,255)
t.set([v,v*.978,v*.947,255],4*(x+w*y))}}
let m=new T.DataTexture(t,w,h);m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter;m.generateMipmaps=true;m.anisotropy=8;m.wrapS=m.wrapT=T.MirroredRepeatWrapping;m.needsUpdate=true;return m})()
const boardStand={x:1.66,pitch:.49,d:6.83,seat:.18,lean:.095}
function standSlot(index){
let {x,pitch,d,seat,lean}=boardStand
let q=new T.Quaternion().setFromAxisAngle(new V(1,0,0),-lean)
q.multiply(new T.Quaternion().setFromEuler(new T.Euler(0,pi/2,pi/2,'YXZ')))
// Account for the upturned tail, including the steel edge on the player's board.
let rise=.83*cos(lean)-(index?.100:.098)*sin(lean)
return {x:x+pitch*index,y:seat+rise,d,q}}
// ---- The log chalet ----
// Stacked round logs that cross at the corners, on a stone footing, under a winter's worth of snow.
const cabinShade=`outgoingLight+=diffuseColor.rgb*(vec3(.085,.105,.155)+vec3(.10,.085,.065)*max(0.,normal.y));`
function logWood(){
let m=new T.MeshStandardMaterial({color:0xffffff,map:timberTex,bumpMap:timberTex,bumpScale:.9,roughness:.86,vertexColors:true});m.customProgramCacheKey=()=>'logs'
m.onBeforeCompile=s=>{s.vertexShader='varying vec3 at_;varying vec3 up_;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat_=position;up_=normal;')
s.fragmentShader='varying vec3 at_;varying vec3 up_;\n'+clothNoise+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
float along_=vMapUv.x*4.,round_=vMapUv.y*6.;
float grey=vn(vec2(along_*.7,round_*2.)),check=smoothstep(.62,.72,vn(vec2(along_*.55,round_*9.)))*smoothstep(.35,.7,vn(vec2(along_*1.9+7.,round_*2.)));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.4,.2)))*vec3(.98,.95,.92),.18+.42*grey);
diffuseColor.rgb*=(1.-.62*check)*(.80+.34*vn(vec2(along_*2.3,round_*14.)));
float seat=smoothstep(-.75,.1,up_.y);diffuseColor.rgb*=mix(.42,1.,seat);
float dust=smoothstep(.72,.93,up_.y+.38*(vn(at_.xz*5.+at_.y*3.)-.5)+.16*(vn(at_.xz*31.)-.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.91,.98),dust*.9);`).replace('#include <opaque_fragment>',cabinShade+'\n#include <opaque_fragment>')}
return m}
function masonry(){
let m=new T.MeshStandardMaterial({color:0xffffff,roughness:.93});m.customProgramCacheKey=()=>'masonry'
m.onBeforeCompile=s=>{s.uniforms.grit={value:granite}
s.vertexShader='varying vec3 at_;varying vec3 up_;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat_=position;up_=normal;')
s.fragmentShader='varying vec3 at_;varying vec3 up_;uniform sampler2D grit;float bed_;\n'+clothNoise+`
// Rough-laid fieldstone: irregular cells, squashed into courses, with recessed mortar.
vec3 stones(vec2 p){p*=vec2(2.5,3.9);p.x+=.35*sin(floor(p.y)*2.4);vec2 c=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=c;
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),o=vec2(hsh(c+g),hsh(c+g+17.))*.72+.14;vec2 r=g+o-f;float d=max(abs(r.x)*.92,abs(r.y))*.62+length(r)*.42;if(d<a){b=a;a=d;id=c+g;}else if(d<b)b=d;}
return vec3(b-a,hsh(id+3.1),hsh(id+9.7));}
`+s.fragmentShader.replace('#include <map_fragment>',`
vec2 wall_=abs(up_.x)>.6?vec2(at_.z,at_.y):abs(up_.y)>.6?at_.xz:vec2(at_.x,at_.y);wall_+=.035*vec2(vn(wall_*7.),vn(wall_*7.+5.));
vec3 st=stones(wall_);bed_=smoothstep(.02,.13,st.x);
vec3 rock_=texture2D(grit,wall_*.55+st.yz).rgb;
vec3 hue=mix(mix(vec3(.50,.47,.44),vec3(.39,.42,.47),st.y),vec3(.56,.47,.37),step(.72,st.z)*.7);
diffuseColor.rgb=mix(vec3(.20,.195,.20),hue*(.55+1.05*rock_.r)*(.74+.5*st.z),bed_);
float drift_=smoothstep(.55,.9,up_.y+.3*(vn(wall_*6.)-.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.92,.99),max(drift_,.75*(1.-bed_)*smoothstep(.52,.75,vn(wall_*2.3))));`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float h=.030*smoothstep(.0,.22,st.x)+.010*rock_.r;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);vec3 gr=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(det)*normal-gr*.8);}`).replace('#include <opaque_fragment>',cabinShade+'\n#include <opaque_fragment>')}
return m}
function drifted(){
let m=new T.MeshStandardMaterial({color:0xf3f7ff,roughness:.72});m.customProgramCacheKey=()=>'drift'
m.onBeforeCompile=s=>{s.uniforms.fleck={value:powderMap};s.vertexShader='varying vec3 at_;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat_=(modelMatrix*vec4(position,1.)).xyz;')
s.fragmentShader='varying vec3 at_;uniform sampler2D fleck;\n'+clothNoise+s.fragmentShader.replace('#include <map_fragment>',`
float soft_=texture2D(fleck,at_.xz*.31).r,fine_=texture2D(fleck,at_.xz*1.7+at_.y*.6).r;diffuseColor.rgb*=vec3(.80,.86,.95)*(.84+.20*soft_+.10*fine_);`).replace('#include <opaque_fragment>',`${POWDER_GLOW}
float spark=smoothstep(.985,1.,fract(52.982*fract(dot(floor(at_.xz*120.),vec2(.06711,.005837)))))*smoothstep(8.,2.,length(vViewPosition));outgoingLight+=vec3(1.,.98,.93)*spark*1.4*litSnow;
#include <opaque_fragment>`)}
return m}
// Window glass: clear when you face it, sky and ridgeline when you do not.
function paneGlass(){return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{night:{value:index===2?1:0},dusk:{value:index===1?1:0}},
vertexShader:'varying vec3 ray_,n_;void main(){vec4 w=modelMatrix*vec4(position,1.);ray_=w.xyz-cameraPosition;n_=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
fragmentShader:`varying vec3 ray_,n_;uniform float night,dusk;${weatherNoise}
void main(){vec3 n=normalize(n_),d=normalize(ray_);n+=.012*vec3(noise2(ray_.xy*3.)-.5,noise2(ray_.zy*3.)-.5,0.);vec3 r=reflect(d,n);float f=.045+.955*pow(1.-abs(dot(d,n)),4.);
float a=atan(r.x,r.z),ridge=.05+.10*sin(a*3.)+.07*sin(a*8.+1.)+.05*noise2(vec2(a*19.,2.));
vec3 sky=mix(mix(vec3(.86,.90,.97),vec3(1.,.72,.55),dusk),mix(vec3(.20,.38,.68),vec3(.34,.33,.55),dusk),smoothstep(0.,.7,r.y));sky=mix(sky,vec3(.05,.09,.18),night*.85);
vec3 far=mix(vec3(.55,.63,.80),vec3(.90,.93,1.),smoothstep(.0,.5,noise2(vec2(a*30.,r.y*22.))))*mix(1.,.25,night);
vec3 c=mix(far,sky,smoothstep(ridge-.01,ridge+.01,r.y));
gl_FragColor=vec4(c,clamp(f+.05,0.,.86));
#include <colorspace_fragment>
}`})}
function chalet(root,a,caps){
let seed_=a.id*97+13,R=()=>((seed_=Math.imul(seed_^(seed_>>>15),2246822519)+374761393>>>0)/4294967296)
let P=[],N=[],U=[],K=[],I=[],tone=new T.Color
// One log: a tapering, slightly wandering round with sawn ends.
function log(ax,x,y,d,from,to,r=.137){
if(to-from<.12)return
let segs=max(2,Math.ceil((to-from)/.55)),n=14,base=P.length/3,phase=R()*9,shift=R()*5,v0=R(),lean=(R()-.5)*.012,shade=.80+.34*R(),warm_=R()
tone.set(0xb98552).lerp(new T.Color(0x9a6a3f),warm_).multiplyScalar(shade)
for(let i=0;i<=segs;i++){let q=from+(to-from)*i/segs,wob=.006*sin(q*1.7+phase),rr=r*(1+.045*sin(q*1.1+phase*2)+lean*(q-from))
for(let j=0;j<=n;j++){let t=2*pi*j/n,k=rr*(1+.018*sin(3*t+phase+q)),u=cos(t)*k,w=sin(t)*k
if(ax==='x'){P.push(q,y+w+wob,-(d+u));N.push(0,sin(t),-cos(t))}else{P.push(x+u,y+w+wob,-q);N.push(cos(t),sin(t),0)}
U.push(q*.21+shift,v0+j/n*.62);K.push(tone.r,tone.g,tone.b)
if(i&&j){let c=base+i*(n+1)+j,b=c-n-1;ax==='x'?I.push(b-1,b,c,c,c-1,b-1):I.push(b-1,c,b,c,b-1,c-1)}}}
for(let e of [0,1]){let q=e?to:from,c=P.length/3,s=e?1:-1;for(let j=0;j<=n+1;j++){let t=2*pi*(j-1)/n,k=j?r*(1+lean*(q-from)*e):0,u=j?cos(t)*k:0,w=j?sin(t)*k:0,f=j?.62:.92
if(ax==='x'){P.push(q,y+w,-(d+u));N.push(s,0,0)}else{P.push(x+u,y+w,-q);N.push(0,0,-s)}
U.push(.5+u*1.2,.5+w*1.2);K.push(tone.r*1.25*f,tone.g*1.2*f,tone.b*1.1*f)
if(j>1)(ax==='x')===(e===1)?I.push(c,c+j,c+j-1):I.push(c,c+j-1,c+j)}}}
// Walls, course by course, leaving the doors and windows open.
const lift=.247,roofY=x=>4.52-.342*abs(x)
function course(ax,fixed,y,from,to,holes){
let cuts=holes.filter(h=>y>h[2]-.05&&y<h[3]+.05).sort((p,q)=>p[0]-q[0]),s=from
for(let h of cuts){log(ax,fixed,y,fixed,s,h[0]);s=h[1]}
log(ax,fixed,y,fixed,s,to)}
for(let j=0;j<14;j++){let y=.10+j*lift
for(let s of [-1,1])if(y<3.3)course('z',s*4.02,y,-3.50-.1*R(),8.32+.1*R(),[[3.02,7.78,.70,2.74]])}
for(let j=0;j<19;j++){let y=.10+(j-.5)*lift;if(y<.0)continue
let half=min(4.44+.09*R(),(4.40-y)/.342);if(half<.2)break
course('x',-3.07,y,-half,half,[[-3.18,-1.52,.90,2.58],[-.97,.97,-.2,2.44],[1.52,3.18,.90,2.58]])
course('x',7.90,y,-half,half,[[-3.50,-1.44,-.2,2.52]])}
// Every face looks outward, whichever way its log lies.
const outward=()=>{for(let i=0;i<I.length;i+=3){let [p,q,o]=[I[i]*3,I[i+1]*3,I[i+2]*3],ax=P[q]-P[p],ay=P[q+1]-P[p+1],az=P[q+2]-P[p+2],bx=P[o]-P[p],by=P[o+1]-P[p+1],bz=P[o+2]-P[p+2]
if((ay*bz-az*by)*N[o]+(az*bx-ax*bz)*N[o+1]+(ax*by-ay*bx)*N[o+2]<0){let t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}}}
outward();let g=new T.BufferGeometry();for(let [k,v,n] of [['position',P,3],['normal',N,3],['uv',U,2],['color',K,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,n));g.setIndex(I)
let logs=new T.Mesh(g,logWood());logs.castShadow=logs.receiveShadow=true;root.add(logs)
// Footing and chimney.
let stone_=masonry(),slab=(x,y,d,w,h,l)=>{let m=new T.Mesh(new T.BoxGeometry(w,h,l),stone_);m.geometry.translate(x,y,-d);m.castShadow=m.receiveShadow=true;root.add(m)}
slab(0,-1.73,2.42,8.36,3.30,11.36)
slab(0,5.30,7.42,1.16,1.36,.98);slab(0,5.94,7.42,1.34,.16,1.16)
// Everything that carries snow gets a rounded, uneven cushion of it.
let SP=[],SI=[]
function cushion(cx,cy,cd,w,l,h,rot=0,nu=8,nv=8){
let base=SP.length/3,ph=R()*20,c=cos(rot),s=sin(rot)
for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){let u=i/nu*2-1,v=j/nv*2-1,e=(1-abs(u)**6)*(1-abs(v)**6),x=u*w*.5*(1+.02*sin(v*9+ph)),q=v*l*.5*(1+.02*sin(u*7+ph)),y=h*Math.pow(max(0,e),.42)*(.78+.22*sin(u*w*2.1+ph)*cos(v*l*1.7+ph))-(e<=0?.012:0)
SP.push(cx+x*c-y*s,cy+x*s+y*c,-(cd+q));if(i&&j){let k=base+i*(nv+1)+j,b=k-nv-1;SI.push(b-1,k,b,k,b-1,k-1)}}}
for(let [x,y,d,w,h,l,rot] of caps){let long=max(w,l),n=k=>clamp(Math.ceil(k/.16),4,40);cushion(x,y-h*.5,d,w+.03,l+.03,max(.055,h*1.25),rot,n(w),n(l))}
cushion(0,6.02,7.42,1.36,1.18,.20,0,10,10)
let sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(SP,3));sg.setIndex(SI);sg.computeVertexNormals()
let snowMat=drifted(),little=new T.Mesh(sg,snowMat);little.castShadow=little.receiveShadow=true;root.add(little)
// The roof load: deep on the ridge, slumping over the eaves, scoured by wind.
let RP=[],RI=[],nx=72,nd=84,X=4.62,D0=-4.05,D1=8.86,phase=a.id*3.7
for(let i=0;i<=nx+2;i++)for(let j=0;j<=nd+2;j++){
let u=clamp((i-1)/nx,0,1),v=clamp((j-1)/nd,0,1),x=(u*2-1)*X,d=D0+(D1-D0)*v,rim=i===0||i===nx+2||j===0||j===nd+2
let out=.05*crag(d*.9+phase,x*.7)+.045*crag(d*2.7,x*2.1+phase)
if(u===0||u===1)x+=Math.sign(x)*(.05+out);if(v===0||v===1)d+=(v?1:-1)*(.05+out)
let deck_=4.98-.342*Math.sqrt(x*x+.30),e=min(1,min(X-abs(clamp(x,-X,X)),d-D0,D1-d)/.34),thick=(.30+.085*crag(x*.55+phase,d*.42)+.04*crag(x*1.7,d*1.4+phase)+.10*abs(x)/X)*(.36+.64*Math.sqrt(max(0,1-(1-clamp(e,0,1))**2)))
let gap=Math.hypot(x*.9,(d-7.42)*1.0);thick*=smooth((gap-.62)/.35)*.96+.04
let y=deck_-.12+thick;if(rim){y=deck_-.17-.05*crag(d*1.6+x*1.6,phase);x*=.988;d+=v===0?.06:v===1?-.06:0}
RP.push(x,y,-d);if(i&&j){let k=i*(nd+3)+j,b=k-nd-3;RI.push(b-1,k,b,k,b-1,k-1)}}
let rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(RP,3));rg.setIndex(RI);rg.computeVertexNormals()
let load=new T.Mesh(rg,snowMat);load.castShadow=load.receiveShadow=true;root.add(load)
// Icicles along the eaves.
let ice=[],push=(x,y,d,l,r)=>{let c=new T.ConeGeometry(r,l,7,3,true);let q=c.attributes.position;for(let i=0;i<q.count;i++){let t=.5-q.getY(i)/l;q.setX(i,q.getX(i)*(1+.35*sin(t*9+l*40))+.006*sin(t*5+d));}c.rotateX(pi);c.translate(x,y-l*.5,-d);ice.push(c)}
for(let s of [-1,1])for(let d=D0+.15;d<D1-.1;d+=.10+.2*R())if(R()<.74)push(s*(X+.02),4.98-.342*X-.12,d,.08+.34*R()**2.2*(1+.6*sin(d*1.3+phase)),.013+.014*R())
for(let s of [-1,1])for(let x=.2;x<4.5;x+=.13+.22*R())if(R()<.55)push(s*x,4.98-.342*Math.sqrt(x*x+.3)-.13,D0-.02,.05+.2*R()**2,.011+.010*R())
let ip=[],inr=[],ii=[];for(let c of ice){c.computeVertexNormals();let b=ip.length/3;ip.push(...c.attributes.position.array);inr.push(...c.attributes.normal.array);for(let k of c.index.array)ii.push(b+k);c.dispose()}
let ig=new T.BufferGeometry();ig.setAttribute('position',new T.Float32BufferAttribute(ip,3));ig.setAttribute('normal',new T.Float32BufferAttribute(inr,3));ig.setIndex(ii)
let hang=new T.Mesh(ig,new T.MeshStandardMaterial({color:0xcfe6fb,roughness:.08,metalness:.05,transparent:true,opacity:.72,side:T.DoubleSide,emissive:0x27425e,emissiveIntensity:.5}));root.add(hang)
// Split logs stacked by the door.
let wood=[],WI=[],WN=[],WU=[],WC=[],kept=[P,N,U,K,I];P=wood;N=WN;U=WU;K=WC;I=WI
for(let j=0;j<5;j++)for(let i=0;i<10-(j>3?3:0);i++)log('z',1.62+i*.172+(j%2)*.086,.14+j*.150,0,-3.66+.05*R(),-3.24,.074+.012*R())
outward();let wg=new T.BufferGeometry();for(let [k,v,n] of [['position',P,3],['normal',N,3],['uv',U,2],['color',K,3]])wg.setAttribute(k,new T.Float32BufferAttribute(v,n));wg.setIndex(I);[P,N,U,K,I]=kept
let stack_=new T.Mesh(wg,logs.material);stack_.castShadow=stack_.receiveShadow=true;root.add(stack_)
// Smoke from the fire below.
let smoke=new T.Mesh(new T.PlaneGeometry(2.6,5.4).translate(.55,2.7,0),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:lightingTime,dim:{value:index===2?.35:1}},vertexShader:`varying vec2 st;void main(){st=uv;vec4 o=modelMatrix*vec4(0.,0.,0.,1.);vec3 d=normalize(vec3(cameraPosition.x-o.x,0.,cameraPosition.z-o.z));vec3 r=vec3(d.z,0.,-d.x);vec4 w=vec4(o.xyz+r*position.x+vec3(0.,position.y,0.),1.);gl_Position=projectionMatrix*viewMatrix*w;}`,
fragmentShader:`varying vec2 st;uniform float t,dim;${weatherNoise}
void main(){float y=st.y,c=.29+.38*y*y+.05*sin(y*7.-t*.9)*y,w=.085+.27*y;float body=exp(-pow((st.x-c)/w,2.)*1.6);float n=billow(vec2((st.x-c)/w*1.1+3.,y*4.2-t*.55)+billow(vec2(st.x*5.,y*5.-t*.4)));
float a_=body*smoothstep(.22,.80,n+.20*(1.-y))*smoothstep(0.,.05,y)*pow(1.-y,1.1)*.70;gl_FragColor=vec4(mix(vec3(.62,.67,.76),vec3(.93,.93,.95),n)*dim,a_);
#include <colorspace_fragment>
}`}));smoke.position.set(0,6.0,-7.42);smoke.renderOrder=4;root.add(smoke)}
function buildHut(parent,a){
const root=group(parent,a.x,a.y,-a.d),oak=0x875639,post=0x452c21,metal=0x252931,snow=0xedf6ff,accent=[0x8b352b,0x296456,0x25516c][a.type],lit=0xffcf83
let ext=0,blocks=[[],[],[],[]],shape=new T.Object3D(),caps=[]
function b(x,y,d,w,h,l,c,rot=0,mat=0){
if(c===snow){caps.push([x,y,d+ext,w,h,l,rot]);return}
shape.position.set(x,y,-d-ext);shape.scale.set(w,h,l);shape.rotation.set(0,0,rot);shape.updateMatrix()
blocks[mat].push([shape.matrix.clone(),c])}
function glow(x,y,d,w,h,l,c=lit){b(x,y,d,w,h,l,c,0,2)}
function panel(x,y,d,w,str,c){
let m=mesh(root,new T.PlaneGeometry(w,w/5.49),0xffffff,x,y,-d,true)
m.material.map=signTexture(str,c)}
function wall(x,y,d,w,h,l,c=oak){
let n=Math.ceil(h/.245)
for(let j=0;j<n;j++)b(x,y-h/2+h*(j+.5)/n,d,w,h/n-.005,l,color(c).multiplyScalar(.83+.18*cos(j*17)))}
for(let j=0;j<46;j++)b(0,-.045,-3+j*.24,8,.09,.235,j%2?0xa87750:0xb27f52)
for(let j=0;j<6;j++)b(0,-.103,-3.22-j*.26,5.2,.15,.255,oak)
for(let s of [-1,1]){
wall(s*3.96,1.66,0,.18,3.34,6)
wall(s*2.42,.46,-3,3.09,.94,.2)
wall(s*2.42,2.96,-3,3.09,.8,.2)
for(let f of [1.22,3.49])wall(s*f,1.735,-3,.76,1.65,.2)
for(let f of [1.61,2.35,3.10])b(s*f,1.71,-3,.076,1.7,.26,post)
for(let f of [.92,1.76,2.55])b(s*2.34,f,-3,1.69,.089,.27,post)
let pane=new T.Mesh(new T.PlaneGeometry(1.62,1.66),paneGlass());pane.position.set(s*2.36,1.73,3.06);pane.rotation.y=0;root.add(pane)
for(let q of [-2.86,7.66])b(s*3.80,1.65,q,.16,3.46,.16,post)
b(s*.89,1.21,-3,.144,2.48,.31,post)
for(let j=0;j<26;j++)b(s*2.16,4.10,-3.62+j*.482,4.72,.24,.474,j%2?0x4a3327:0x543a2b,-s*.33)
for(let q of [-3.65,-1.8,0,1.8,3.65,5.4,7.2,8.4])b(s*2.13,3.82,q,4.6,.19,.18,post,-s*.33)
}

wall(0,2.89,-3,1.86,.93,.2)
for(let j=0;j<6;j++)for(let f of [-2.96,7.76])b(0,3.4+.2*j,f,7.6-1.17*j,.21,.16,oak)
b(0,3.32,2.4,.27,.28,12.7,post)
b(0,2.88,-3.17,3.15,.616,.15,post)
panel(0,2.88,-3.256,3.03,a.name,'#205043')
panel(-2.52,2.36,2.86,2.1,a.name,'#233746')
for(let s of [-1,1]){
b(s*1.24,2,-3.26,.28,.54,.24,metal,0,1)
glow(s*1.24,2,-3.39,.20,.34,.065)
b(s*1.24,2.28,-3.31,.39,.08,.4,metal)}
let hinge=group(root,-.81,0,3)
a.hinge=hinge
function door(x,y,z,w,h,l,c){return mesh(hinge,new T.BoxGeometry(w,h,l),c,x,y,z)}
door(.81,1.205,0,1.62,2.41,.112,post)
for(let i=0;i<6;i++)door(.14+.267*i,1.2,0,.254,2.31,.129,oak)
door(.81,1.714,0,.91,.88,.14,metal)
door(.81,1.714,0,.78,.75,.15,0xe1a55d).material.emissive.set(0x724223)
for(let k of [-1,0,1]){door(.81+.276*k,1.714,0,.034,.78,.168,post);door(.81,1.714+.266*k,0,.8,.033,.169,post)}
for(let side of [-1,1]){
door(.81+side*.316,.677,0,.522,.735,.135,post)
door(.81+side*.316,.677,0,.455,.665,.141,oak)
door(.81,.156,0,1.46,.128,.138,0x574237)
for(let y of [.34,1.18,2.21])door(.24,y,.076,.47,.059,.026,0x292622)}
for(let m of hinge.children)if(m.material.color.getHex()===oak){m.material.map=timberTex;m.material.bumpMap=timberTex;m.material.bumpScale=.026}
for(let s of [-1,1]){
let x=1.24*s
for(let k of [-1,1])b(x+.076*k,2,-3.431,.012,.355,.018,metal,0,1)
for(let y of [1.84,2,2.16])b(x,y,-3.44,.214,.012,.016,metal,0,1)
for(let y of [.895,2.61]){b(2.35*s,y,-3.17,1.95,.096,.25,post);b(2.35*s,y+.062,-3.196,1.99,.054,.29,snow,0,1)}
b(s*3.16,3.16,-3.39,2.03,.165,.18,post,-s*.72)
b(s*2.62,.02,-4.02,.27,.27,1.87,oak)
b(s*2.62,.175,-4.10,.274,.075,1.80,snow,0,1)
for(let j=0;j<30;j++){
let f=(j+.5)/30
}
// casings stand proud of the round logs
for(let y of [.86,2.62])b(s*2.35,y,-3.16,1.92,.13,.24,post)
for(let x of [1.47,3.23])b(s*x,1.74,-3.16,.13,1.80,.24,post)
b(s*.94,1.23,-3.14,.16,2.5,.26,post)
for(let q of [3.0,7.80])b(s*4.06,1.71,q,.22,2.14,.13,post)
for(let y of [.69,2.75])b(s*4.06,y,5.4,.22,.13,4.93,post)}
b(0,2.47,-3.14,2.04,.14,.26,post)
for(let j=-14;j<=14;j++){
let x=j*.281,y=3.31+.48*abs(sin(j*.225))
b(x,y,-3.55,.298,.017,.019,metal,.354*cos(j*.225)*Math.sign(j),1)
b(x,y-.039,-3.55,.033,.091,.04,metal,0,1)
glow(x,y-.099,-3.55,.055,.071,.058,0xffcb78)}

door(1.41,1.09,0,.17,.094,.27,0xdfad5c)
door(.62,1.11,.072,.19,.32,.017,0xb39369)
b(0,.016,-.25,3.2,.03,3.33,accent,0,1)

for(let q of [-1.85,1.85])b(0,3.11,q,7.93,.25,.17,post)

ext=4.8;let hearth=group(root,0,0,-ext)
for(let j=0;j<6;j++)for(let i=-1;i<=1;i++)b(i*.61,.19+j*.316,2.62,.595,.304,.44,[0x777477,0x5b5758,0x897869][(j+i+3)%3],0,1)
b(0,.068,2.19,2.4,.13,1.46,0x555254,0,1)

b(0,.73,2.13,1.43,1.28,.76,metal,0,1)
b(0,3.45,2.6,.98,2.2,.62,0xb9b5b6,0,3)
let fire=new T.Mesh(new T.PlaneGeometry(1.17,.83),new T.ShaderMaterial({uniforms:{t:lightingTime},vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
varying vec2 st;uniform float t;
${weatherNoise}
void main(){
vec2 q=st*vec2(5.,2.7)-vec2(0.,t*2.);
float flicker=billow(q+vec2(billow(q)*1.2,0.));
float m=clamp(1.04-st.y*.94+.96*(flicker-.58)-.24*abs(st.x-.5),0.,1.);
gl_FragColor=vec4(mix(vec3(.038,.009,.004),vec3(1.7*m,m*m,.1*m*m*m),smoothstep(.12,.7,m)),1.);
#include <colorspace_fragment>
}`}))
hearth.add(fire);fire.position.set(0,.752,-1.733)
for(let i=-2;i<=2;i++)b(i*.22,.72,1.68,.032,.86,.04,metal)
for(let s of [-1,1])b(s*.62,.75,1.67,.089,.94,.08,metal)
const brass=0xd99a4e,ivory=0xffedc6,green=0x254136
// Stone surround and a timber mantel
for(let j=0;j<13;j++){
let n=j%2?5:4,w=2.25/n
for(let i=0;i<n;i++)b((i-(n-1)/2)*w,.133+j*.257,2.56,w-.012,.25,.61+.045*sin(17*i+3*j),[0xede0cf,0xc9beb5,0xb9b5b6,0xfbeace][(i+j*3)%4],0,3)}
for(let side of [-1,1]){
b(.671*side,.716,1.719,.116,1.21,.102,0x252329,0,1)
for(let y of [.31,.61,.91,1.21])b(.67*side,y,1.66,.04,.04,.034,brass,0,1)
for(let j=0;j<3;j++)b((.798+j*.174)*side,.215,1.627,.058,.188,.082,metal,0,1)}
for(let y of [.21,1.26])b(0,y,1.67,1.3,.068,.048,0x7c5b34,0,1)
for(let y of [.168,1.41])b(0,y,1.82,1.59,.088,.56,0x252022,0,1)
b(0,1.63,2.1,2.61,.16,.66,post)
b(0,1.72,2.1,2.68,.045,.69,oak)
for(let s of [-1,1]){
b(s*.98,1.47,2.15,.15,.27,.32,post)
for(let i=0;i<3;i++){
let x=s*(.65+i*.188),h=.18+.12*(i%2)
pipe(hearth,ivory,[x,1.75,-1.96],[x,1.75+h,-1.96],.053,.05,16)
pipe(hearth,brass,[x,1.74,-1.96],[x,1.78,-1.96],.071,.061,16)
let flame=ball(hearth,lit,x,1.795+h,-1.96,.019,.048,.019)
flame.material.emissive.setHex(0xffdc91);flame.material.emissiveIntensity=2}
for(let j=0;j<3;j++)for(let i=0;i<2;i++){
let x=s*(.857+i*.183),y=.23+j*.165
pipe(hearth,post,[x,y,-2.31],[x,y,-1.69],.093)
pipe(hearth,0xd09b67,[x,y,-1.69],[x,y,-1.68],.076,.076,17)
pipe(hearth,0x704528,[x+.01,y,-1.68],[x+.01,y,-1.678],.021,.02,11)}}
for(let i=0;i<5;i++)b(0,.25+i*.207,1.65,1.18,.019,.035,metal,0,1)
for(let j=0;j<3;j++)b(0,.22+j*.109,1.702,.94,.091,.05,0x321814,.09*(j-1),1)
pipe(hearth,post,[0,2.38,-2.08],[0,2.38,-1.88],.366,.366,40)
pipe(hearth,ivory,[0,2.38,-1.88],[0,2.38,-1.86],.313,.313,40)
for(let j=0;j<12;j++)b(.265*sin(j*pi/6),2.38+.265*cos(j*pi/6),1.85,.021,.059,.02,post,-j*pi/6)
for(let theta of [-.95,1.16])b(.1*sin(theta),2.38+.1*cos(theta),1.83,.023,.225,.02,metal,-theta,1)
ext=0
// Pine boughs and warm bulbs along the beam
for(let j=0;j<=100;j++){
let x=-3.78+.0756*j,y=2.99-.23*abs(sin(x*.84))
b(x,y,1.735,.19,.088,.1,j%2?green:0x345843,.54*sin(j*2),1)
if(j%4===0)glow(x,y-.079,1.66,.053,.068,.052,j%8?lit:0xfff2bb)}
for(let s of [-1,1]){
for(let j=-2;j<=2;j+=2)b(s*3.78,1.54,j,.19,3.25,.16,post)
b(s*3.77,.112,0,.21,.21,6,post)
b(s*3.77,2.88,0,.21,.19,6,post)
for(let j of [-1.86,1.86]){
b(s*3.67,2.02,j,.18,.62,.25,metal)
glow(s*3.54,2.02,j,.21,.36,.22)
for(let q of [-1,1])b(s*3.54,2.02+q*.192,j,.28,.06,.29,brass)}
}
// Illustrated local prints
function print(x,y,d,w,h,angle,title,variant){
let id='print'+title+variant
if(!signMaps.has(id)){
let cv=document.createElement('canvas');cv.width=768;cv.height=640
let c=cv.getContext?.('2d');if(!c)return
c.fillStyle='#f9e6c6';c.fillRect(0,0,768,640)
c.fillStyle=['#82aeb5','#b65c40','#264558'][variant%3];c.fillRect(24,24,720,506)
c.fillStyle='#ffd78a';c.beginPath();c.arc(538,150,85,0,2*pi);c.fill()
for(let j=0;j<4;j++)for(let i=24;i<744;i++){
let y=182+j*79+64*sin(i*.012+j*7+variant*1.85)+24*cos(i*.036+j)+7*sin(i*.23)+4*cos(i*.75)
c.fillStyle=['#f4e6ce','#80a3aa','#335365','#112f34'][j]
c.fillRect(i,y,1,530-y)}
c.fillStyle='#102e30'
for(let i=36;i<738;i+=17){
let h=45+102*(.5+.5*sin(i*7))
for(let k=1;k<6;k++){let y=530-h+k*h/8;c.beginPath();c.moveTo(i,y-25);c.lineTo(i-k*2.6,y+15);c.lineTo(i+k*2.6,y+15);c.fill()}}
c.textAlign='center';c.font='900 55px Helvetica,Arial';c.fillText(title.toUpperCase(),384,603,689)
let map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;signMaps.set(id,map)}
let frame=group(root,x,y,-d);frame.rotation.y=angle
mesh(frame,new T.BoxGeometry(w+.085,h+.085,.075),post)
mesh(frame,new T.PlaneGeometry(w,h),0xffffff,0,0,.041).material.map=signMaps.get(id)}

for(let s of [-1,1])for(let j of [-1,1])print(s*3.82,2.12,j*.95,1.34,1.12,s*-pi/2,['Skyline','Breakaway','Needle Eye','Frostline'][1+(s+1)+(j-1)/2],j+1+(s+1)/2)
for(let j=0;j<3;j++){
b(-2.55,.26+j*.55,2.55,2.02,.09,.61,post)
for(let i=0;i<15;i++){
let x=-3.41+i*.122,h=.29+.156*abs(cos(i*13+j)),y=.31+j*.55
b(x,y+h/2,2.5,.112,h,.32,[accent,green,0xa46535,0xc49b64,0x274258][(i+j*3)%5],0,1)
for(let n of [.053,h-.042])b(x,y+n,2.334,.104,.014,.013,brass,0,1)}}
for(let s of [-1,1])b(-2.55+s,1,2.55,.085,1.94,.59,post)
b(-2.55,1.92,2.55,2.17,.11,.65,oak)
for(let i=0;i<3;i++){
let slot=standSlot(i+1),deckDisplay=group(root,slot.x,slot.y,-slot.d)
deckDisplay.quaternion.copy(slot.q)
deck(deckDisplay,i+1,true)
for(let s of [-1,1]){
let bind=group(deckDisplay,.296*s,0,0);bind.rotation.y=-s*.25
roundPart(bind,ink,0,.046,-.018,.154,.026,.244,.011)
roundPart(bind,0x334047,0,.121,.099,.148,.171,.023,.011)
for(let z of [-.091,.009])cable(bind,ivory,[[-.077,.054,z],[-.061,.108,z],[0,.127,z],[.061,.108,z],[.077,.054,z]],.014)
roundPart(bind,ivory,s*.075,.098,-.073,.033,.026,.048)}
fuse(deckDisplay)}
function mug(x,y,d,c){
pipe(root,c,[x,y,-d],[x,y+.145,-d],.068,.078,24)
pipe(root,0x341912,[x,y+.145,-d],[x,y+.15,-d],.067,.067,24)
mesh(root,new T.TorusGeometry(.047,.012,6,16),c,x+.079,y+.074,-d)}
for(let j=0;j<3;j++)mug(-2.49,.85,j-.96,j===1?accent:ivory)
if(a.type!==1){
mug(2.05,.602,-.43,ivory)
for(let i=0;i<3;i++)b(2.07,.64+i*.072,.27,.39,.067,.49,[green,ivory,accent][i])
for(let i=-1;i<=1;i++){
let pad=shell(root,accent,3.21,.654,i-.1,.551,.157,.498,.45)
let cushion=shell(root,i?ivory:green,3.5,1.064,i-.1,.176,.334,.362,.53);cushion.rotation.z=.31;cushion.rotation.x=.13*i}
}else for(let i=0;i<6;i++)b(2.29,.27+i*.279,-1.31,.12,.06,.65,oak)

b(-2.92,.38,-.05,1.5,.75,2.78,post)
b(-2.92,.78,-.05,1.59,.13,2.95,0xd49b64)

if(a.type===1){
for(let h of [.47,1.61]){
b(2.99,h,0,1.28,.18,3.4,post)
b(2.99,h+.17,0,1.23,.21,3.26,accent)
b(2.99,h+.34,1.18,1,.15,.56,0xefe5d7)}
for(let x of [2.34,3.65])for(let d of [-1.71,1.71])b(x,1,d,.12,2,.12,post)
}else{
b(3.26,.27,-.1,1.13,.52,3.06,post)
b(3.24,.569,-.1,1.09,.19,3.01,accent,0,1)
b(3.74,1,-.1,.23,1,3.1,accent)

b(2.07,.27,-.12,.14,.52,.14,post)
b(2.07,.54,-.12,.85,.12,1.68,oak)}
wall(1.25,1.67,7.8,5.5,3.35,.22)
wall(-3.72,1.67,7.8,.56,3.35,.22)
wall(-2.47,2.92,7.8,1.96,.85,.22)
for(let x of [-3.45,-1.49])b(x,1.26,7.8,.15,2.54,.34,post)
panel(-2.47,2.86,7.65,1.8,'BALCONY','#205043')
for(let s of [-1,1]){
wall(s*3.96,.36,5.4,.18,.74,4.8)
wall(s*3.96,3.03,5.4,.18,.63,4.8)
for(let j=0;j<=4;j++)b(s*3.96,1.69,3+j*1.2,.23,2.22,.105,post)
for(let h of [.75,2.16,2.72])b(s*3.96,h,5.4,.26,.1,4.85,post)
let glass=new T.Mesh(new T.PlaneGeometry(4.7,2),paneGlass());glass.position.set(s*3.99,1.71,-5.4);glass.rotation.y=s*pi/2;root.add(glass)
b(s*3.88,.71,5.4,.52,.1,4.93,oak)
b(s*3.88,.55,9.51,.12,1.1,.14,post)
for(let j=0;j<=13;j++)b(s*3.88,.5,7.94+j*.26,.053,.95,.053,metal)
for(let h of [.12,1.03,1.115])b(s*3.88,h,9.56,.16,.09,3.64,h>1.1?snow:post)
for(let j of [7.89,11.25])b(s*3.88,-1.95,j,.21,6.1,.21,post)
}
for(let j=0;j<14;j++)b(0,-.065,8.03+j*.25,8,.123,.24,j%2?0x9c6744:0x885333)
for(let j=0;j<=32;j++)b(-3.84+.24*j,.51,11.25,.055,1,.055,metal)
for(let h of [-.2,.1,1,1.095])b(0,h,11.25,8,h<0?.3:.1,.18,h>1?snow:post)
for(let x of [-3.85,-1.92,0,1.92,3.85]){
b(x,.57,11.25,.15,1.14,.15,post);glow(x,1.23,11.25,.125,.19,.125)
b(x,1.35,11.25,.23,.057,.23,metal)}
for(let j of [3.2,5.4,7.52])b(0,3.11,j,7.93,.25,.17,post)

// Cocoa counter, copper urn, cups and toppings
b(-2.6,.49,3.17,2.13,.98,.67,post)
b(-2.6,1,3.17,2.23,.105,.83,oak)
b(-2.6,1.59,2.86,2.04,1.22,.1,oak)
let menu=mesh(root,new T.PlaneGeometry(1.94,.353),0xffffff,-2.6,1.96,-2.924,true)
menu.rotation.y=pi;menu.material.map=signTexture('HOT COCOA','#51251e')
pipe(root,0xb85c2c,[-3.24,1.06,-3.23],[-3.24,1.64,-3.23],.209,.188,24)
for(let y of [1.11,1.64])pipe(root,brass,[-3.24,y,-3.23],[-3.24,y+.05,-3.23],.218,.218,24)
b(-3.24,1.26,3.47,.057,.063,.19,metal)
pipe(root,brass,[-3.24,1.264,-3.562],[-3.24,1.19,-3.562],.026,.035)
pipe(root,post,[-3.24,1.271,-3.54],[-3.24,1.37,-3.552],.015,.022)
pipe(root,post,[-3.24,1.68,-3.23],[-3.24,1.735,-3.23],.04,.055)
for(let i of [-1,1])b(-3.24+i*.189,1.498,3.26,.044,.081,.177,metal)
for(let i of [0,1,2]){
let x=-2.72+.273*i
b(x,1.44,3.02,.244,.044,.204,post)
pipe(root,[0x723827,0xbaa27d,0x8e391f][i],[x,1.465,-3.02],[x,1.63,-3.02],.073,.073,18)
pipe(root,brass,[x,1.63,-3.02],[x,1.649,-3.02],.079,.079,18)
b(x,1.539,3.093,.086,.067,.009,ivory,0,1)}
for(let x of [-3.59,-1.613])b(x,1.44,3.01,.036,.783,.154,post)
b(-2.63,1.77,3.041,2.076,.064,.214,post)
b(-2.6,1.015,3.59,2.228,.02,.017,brass,0,1)
for(let x of [-3.46,-3.02,-2.58,-2.14,-1.7])b(x,.53,3.52,.041,.78,.078,oak)

for(let j of [0,2,3])mug(-2.85+.28*j,1.055,3.21,j%2?accent:ivory)
a.hot=group(root,-2.48,1.055,-3.48)
pipe(a.hot,0xb73d25,[0,0,0],[0,.14,0],.071,.083,22)
pipe(a.hot,ivory,[0,.135,0],[0,.148,0],.085,.085,24)
pipe(a.hot,0x492012,[0,.148,0],[0,.15,0],.074,.074,24)
mesh(a.hot,new T.TorusGeometry(.05,.011,7,16),0xb73d25,.083,.07,0)
crest(a.hot,.088,0,.073,-.078,pi,'FROSTLINE')
a.glass=group(root,-2.47,0,-7.69)
let panelGlass=mesh(a.glass,new T.BoxGeometry(1.87,2.47,.035),0xbddfff,0,1.24,0,true)
panelGlass.material.transparent=true;panelGlass.material.opacity=.24;panelGlass.material.depthWrite=false
for(let x of [-.89,0,.89])mesh(a.glass,new T.BoxGeometry(.075,2.5,.085),post,x,1.25,0)
for(let y of [.12,1.05,2.4])mesh(a.glass,new T.BoxGeometry(1.89,.088,.082),post,0,y,0)
mesh(a.glass,new T.BoxGeometry(.045,.42,.18),brass,-.73,1.21,0)
b(0,.015,4.71,3.04,.03,2.18,accent,0,1)
// The wool runner has raised edging and a woven, stepped pattern.
const linen=['#a23828','#226154','#27516a'][a.type]
let kilim=printMap('kilim'+a.type,1024,1024,(c,w,h)=>{
let sand='#efce96',dark='#1e3031',rust='#d08248'
c.fillStyle=linen;c.fillRect(0,0,w,h)
function diamond(x,y,r,v,col){
c.fillStyle=col
for(let k=-v;k<=v;k++){
let half=(v-abs(k)+.5)*r
c.fillRect(x-half,y+(k-.5)*r,2*half,r)}}
for(let [i,col] of [[9,dark],[16,sand],[26,dark],[70,sand],[81,rust],[87,dark],[116,sand],[124,dark]]){
c.lineWidth=[9,26,87].includes(i)?9:4;c.strokeStyle=col;c.strokeRect(i,i,w-2*i,h-2*i)}
for(let j=0;j<4;j++){
for(let x=48;x<1000;x+=32){
diamond(x,48,5,3,sand);diamond(x,48,5,1,dark)
if(x>=112&&x<=912)diamond(x,102,4,1,rust)}
c.translate(w,0);c.rotate(pi/2)}
for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
let x=512+248*i,y=512+248*j
for(let [r,col] of [[14,dark],[13,sand],[12,dark],[10,linen],[9,rust],[8,linen],[6,sand],[5,dark],[3,rust],[1,sand]])diamond(x,y,8,r,col)
for(let f of [-1,1])for(let g of [-1,1]){
diamond(x+f*93,y+g*93,6,4,sand);diamond(x+f*93,y+g*93,6,2,linen)}}
for(let i=0;i<w;i++){c.fillStyle=i%3?'#240d0636':'#fff4ce30'
c.fillRect(i,0,1,h);c.fillRect(0,i,w,1)}
for(let i=0;i<45000;i++){c.fillStyle=i%2?'#fff9cd19':'#190f0928';c.fillRect((i*971)%w,floor(512+511*sin(i*41)),3,2)}})
function textilePlane(x,y,d,w,len,map){
let r=mesh(root,new T.PlaneGeometry(w,len),0xffffff,x,y,-d)
r.rotation.x=-pi/2;r.material.map=map;r.material.bumpMap=map;r.material.bumpScale=.009;r.material.roughness=1;r.receiveShadow=true
r.material.onBeforeCompile=sh=>{
sh.uniforms.walker={value:baseShadow}
sh.vertexShader='varying vec3 clothPos;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothPos=(modelMatrix*vec4(position,1.)).xyz;')
sh.fragmentShader='varying vec3 clothPos;uniform vec3 walker;\n'+sh.fragmentShader.replace('#include <opaque_fragment>','vec2 f=(clothPos.xz-walker.xz)*vec2(1.48,1.);outgoingLight*=1.-.63*exp(-dot(f,f)*4.);\n#include <opaque_fragment>')}}
for(let [d,w,len] of [[-.25,3.2,3.33],[4.71,3.04,2.18]]){
textilePlane(0,.033,d,w,len,kilim)
for(let k=0;k<75;k++)for(let s of [-1,1])b((k-37)*w/76,.018,d+s*(len/2+.033),.021,.013,.075+.024*sin(k*3.8),k%5===0?accent:0xd5b58a,0,1)}
let props=group(root)
function lath(x,y,d,r,h,c){pipe(props,c,[x,y,-d],[x,y+h,-d],r,r,20)}
function hoop(x,y,d,r,thick,c,flat=false){
let ring=mesh(props,new T.TorusGeometry(r,thick,6,28),c,x,y,-d)
if(flat)ring.rotation.x=pi/2;return ring}
// Padded stools, panelled bar, brass kick rail and a breakfast setting
for(let q of [-.96,.04,1.04]){
lath(-1.84,.012,q,.197,.04,metal)
lath(-1.84,.055,q,.069,.38,metal)
hoop(-1.84,.198,q,.19,.014,brass,true)
for(let s of [-1,1])b(-1.84+.097*s,.198,q,.19,.019,.019,brass,0,1)
lath(-1.84,.413,q,.255,.066,post)
let seat=shell(root,accent,-1.84,.521,-q,.261,.073,.261,.79)
hoop(-1.84,.521,q,.265,.005,0xe3c593,true)
b(-2.161,.38,q,.038,.56,.82,oak)
b(-2.135,.38,q,.03,.49,.75,post)
for(let h of [.12,.633])b(-2.102,h,q,.008,.014,.774,brass,0,1)
b(-2.049,.167,q,.23,.032,.036,brass,0,1)
lath(-2.49,.847,q,.104,.008,post)}
pipe(props,brass,[-1.95,.166,-1.336],[-1.95,.166,1.384],.018)
b(-2.114,.781,-.05,.022,.026,2.91,brass,0,1)
for(let d of [-.56,.495]){
let x=-2.746
lath(x,.851,d,.194,.012,green);lath(x,.866,d,.176,.009,ivory)
hoop(x,.876,d,.164,.005,brass,true)
for(let z of [-.046,.048]){
ball(props,0xbf6220,x,.92,-d+z,.127,.046,.049)
for(let i of [-1,0,1])ball(props,0xf2b863,x+.058*i,.941,-d+z,.026,.025,.045)}
for(let k of [-1,1]){
b(x+.238*k,.856,d,.017,.012,.218,0xcebea2,0,1)
ball(props,ivory,x+.238*k,.862,-d-.108,.023,.009,.04)}}
// Bindings and spine labels on the books
let spines=printMap('clothbound',1500,480,(c,w,h)=>{
let names=['SNOW','ALPINE','THE PASS','NORTH','TRAILS','ALMANAC','ASCENT','ICE','SUMMIT','RIDGES','CLIMB','FIR','WILD','DRIFT','FROST']
c.fillStyle='#ffdea3';c.textAlign='center'
for(let j=0;j<3;j++)for(let i=0;i<15;i++){
c.save();c.translate(i*100+50,80+j*160);c.rotate(-pi/2);c.font='bold 23px Georgia';c.fillText(names[(i+3*j)%15],0,6,56);c.restore()}})
let books=mesh(root,new T.PlaneGeometry(1.83,1.65),0xffffff,-2.556,1.011,-2.322)
books.material.map=spines;books.material.transparent=true;books.material.depthWrite=false
for(let s of [-1,1]){
b(-2.55+s*.997,1.01,2.219,.087,1.92,.048,oak)
for(let y of [.22,.81,1.36,1.86])b(-2.55+s*.997,y,2.189,.023,.023,.013,brass,0,1)}
// A pair of enamel pendant lamps with wire guards
for(let x of [-2.7,2.7,-2.82,2.91]){
let d=abs(x)===2.7?5.4:.02
lath(x,2.71,d,.016,.56,metal);lath(x,2.84,d,.059,.116,brass)
pipe(props,green,[x,2.58,-d],[x,2.88,-d],.342,.074,30)
hoop(x,2.584,d,.343,.014,brass,true)
hoop(x,2.307,d,.136,.012,metal,true)
let bulb=ball(root,lit,x,2.501,-d,.118,.178,.118,20)
bulb.material.emissive.setHex(0xffcb79);bulb.material.emissiveIntensity=1.65
for(let j=0;j<8;j++){
let u=cos(j*pi/4),v=sin(j*pi/4)
pipe(props,metal,[x+.212*u,2.581,-d+.212*v],[x+.132*u,2.305,-d+.132*v],.008)}}
for(let x of [-3.54,3.54])for(let d of [-1.86,1.86]){
for(let i of [-1,1])for(let j of [-1,1])b(x+i*.111,2.02,d+j*.115,.019,.368,.019,metal,0,1)
for(let h of [1.88,2.15])b(x,h,d,.247,.017,.262,metal,0,1)}

for(let y of [1.133,1.156,1.548,1.592])hoop(-3.24,y,3.23,y<1.2?.211:.192,.008,brass,true)
hoop(-3.24,1.466,3.436,.061,.009,brass)
pipe(props,ivory,[-3.24,1.466,-3.41],[-3.24,1.466,-3.439],.057,.057,24)
b(-3.251,1.48,3.445,.004,.052,.005,metal,.68,1)
for(let k=0;k<3;k++){
let tin=mesh(root,new T.PlaneGeometry(.084,.045),0xffffff,-2.72+.273*k,1.54,-3.101)
tin.rotation.y=pi;tin.material.map=printMap('spices'+k,256,128,c=>{
c.fillStyle='#fff0cc';c.fillRect(0,0,256,128);c.fillStyle='#361e15';c.textAlign='center';c.font='bold 54px Georgia';c.fillText(['COCOA','SUGAR','SPICE'][k],128,84,234)})}
for(let i=0;i<4;i++){
let x=-3.238+.44*i
for(let y of [.151,.875])b(x,y,3.522,.39,.04,.045,oak)
for(let j=0;j<5;j++)b(x-.153+.077*j,.507,3.51,.068,.668,.023,0x79452d)
b(x,.507,3.54,.124,.124,.02,brass,pi/4,1)
b(x,.507,3.554,.084,.084,.02,post,pi/4)}
for(let j=0;j<5;j++)ball(a.hot,ivory,.045*sin(j*3),.155,-.044*cos(j*4),.018,.014,.017)
let tartan=printMap('plaid'+a.type,512,512,(c,w,h)=>{
c.fillStyle=linen;c.fillRect(0,0,w,h)
for(let k=0;k<2;k++){
for(let i=0;i<w;i+=128)for(let [x,size,col] of [[0,53,'#111c23a8'],[8,5,'#e7c283cc'],[37,2,'#e7c283cc'],[61,12,'#26161266'],[92,4,'#ffe8beee'],[99,2,'#ffe8becc']]){
c.fillStyle=col;c.fillRect(x+i,0,size,h)}
c.translate(w,0);c.rotate(pi/2)}})
if(a.type===1){
for(let h of [.47,1.61]){
textilePlane(2.99,h+.282,-.53,1.23,2.13,tartan)
b(2.337,h+.43,.56,.076,.106,2.11,oak)}}
else{
let pillow=shell(root,ivory,3.147,.971,-.59,.173,.279,.302,.68)
pillow.rotation.z=.38;pillow.rotation.x=-.32;pillow.material.color.setHex(0xffffff);pillow.material.map=tartan
textilePlane(3.16,.817,.92,1.018,.39,tartan)
let hanging=mesh(root,new T.PlaneGeometry(.396,.593),0xffffff,2.652,.532,-.92)
hanging.rotation.y=-pi/2;hanging.material.map=tartan
for(let i=0;i<17;i++)b(2.65,.205,.743+.022*i,.011,.076+.021*sin(i*2),.012,ivory,0,1)
for(let k=0;k<3;k++){
b(2.07,.64+.072*k,.27,.395,.044,.467,ivory,0,1)
b(2.07,.64+.072*k,.027,.39,.068,.022,[green,post,accent][k],0,1)}
for(let x of [1.766,2.37])for(let d of [-.81,.54])b(x,.28,d,.069,.49,.067,post)
lath(2.05,.601,-.43,.119,.009,green)}
hoop(0,2.38,6.656,.326,.014,brass)
pipe(props,brass,[0,2.38,-6.636],[0,2.38,-6.614],.038,.036,22)
for(let s of [-1,1]){
b(s*.608,.736,6.409,.036,.91,.035,brass,0,1)
for(let y of [.287,1.174])b(s*.306,y,6.41,.625,.032,.032,brass,0,1)
for(let j=0;j<3;j++)for(let i=0;i<2;i++)hoop(s*(.857+i*.183),.23+j*.165,6.473,.052,.003,0x86512e)}
fuse(props)

// Freestanding cedar rack. A rubber-lined trough takes the weight, and a
// padded rail supports the back of each board between its two bindings.
const bay=boardStand,middle=bay.x+1.5*bay.pitch,span=4*bay.pitch+.116
const front=bay.d-.30,back=bay.d+.39
panel(middle,2.17,7.635,1.86,'BOARD RACK','#172834')
b(middle,.08,(front+back)*.5,span,.16,back-front,post)
b(middle,.136,front-.008,span,.106,.052,oak)
b(middle,.193,front+.01,span,.046,.08,metal,0,1)
b(middle,.227,back-.043,span,.145,.086,oak)
let rail=group(root,middle,standSlot(0).y,-bay.d)
rail.rotation.x=-bay.lean
roundPart(rail,post,0,0,-.084,span,.155,.132,.014)
for(let i=0;i<4;i++){
let slot=standSlot(i)
b(slot.x,bay.seat-.01,bay.d-.02,bay.pitch-.04,.02,.473,0x263035,0,1)
// Tail stop just in front of the curved contact patch.
let toe=bay.d-.202
b(slot.x,.217,toe,.306,.074,.03,metal,0,1)
b(slot.x,.249,toe-.016,.306,.009,.008,brass,0,1)
b(slot.x,.196,bay.d-.093,.304,.032,.043,metal,0,1)
for(let s of [-1,1])b(slot.x+.153*s,.207,bay.d-.148,.021,.054,.128,metal,0,1)
let contact=mesh(root,new T.PlaneGeometry(.334,.179),0x080808,slot.x,bay.seat+.0007,-(bay.d-.163),true)
contact.rotation.x=-pi/2
contact.material.map=printMap('stand contact',128,64,(c,w,h)=>{
c.scale(w/2,h/2)
let shade=c.createRadialGradient(1,1,0,1,1,1)
shade.addColorStop(0,'#000');shade.addColorStop(.54,'#000b');shade.addColorStop(1,'#0000')
c.fillStyle=shade;c.fillRect(0,0,2,2)})
contact.material.transparent=true;contact.material.depthWrite=false;contact.material.opacity=i?.83:0
if(!i)a.tailShadow=contact
roundPart(rail,0x202527,slot.x-middle,0,-.003,.297,.12,i?.04:.036,.007)
for(let j of [-1,1])b(slot.x+j*.156,.188,front-.036,.015,.015,.011,brass,0,1)
}
for(let i=0;i<5;i++){
let x=bay.x+(i-.5)*bay.pitch,l=x-middle
b(x,.20,bay.d-.016,.045,.08,.47,oak)
if(!i||i===4){
b(x,.673,bay.d+.199,.112,1.094,.138,post)
b(x,1.23,bay.d+.199,.128,.041,.147,oak)
b(x,.307,bay.d+.199,.118,.105,.147,metal,0,1)
}
roundPart(rail,oak,l,0,.042,.072,.083,.29,.012)
roundPart(rail,metal,l,0,.174,.082,.096,.042,.009)
pipe(rail,brass,[l,0,.192],[l,0,.199],.014,.014,14)
}
fuse(rail)

chalet(root,a,caps)
blocks.forEach((list,k)=>{
let mat=k===2?new T.MeshBasicMaterial():new T.MeshStandardMaterial({map:k===0?timberTex:k===3?granite:null,bumpMap:k===3?granite:k===0?timberTex:null,bumpScale:k===0?.026:.13,roughness:.83})
if(k<2)mat.onBeforeCompile=shader=>{
shader.uniforms.walker={value:baseShadow}
shader.vertexShader='varying vec3 localRoom;varying vec3 cabinPoint;varying vec2 plank;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
plank=uv;
#ifdef USE_MAP
float offset=fract(sin(dot(instanceMatrix[3].xyz,vec3(14.,87.,93.)))*237.06);
vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
float longEdge=max(dims.x,dims.z);
vec2 finishUV=dims.y>longEdge?uv.yx:uv;
vMapUv=finishUV*vec2(max(1.,max(longEdge,dims.y)*.43),.48)+vec2(offset*2.,offset*.49);
vBumpMapUv=vMapUv;
#endif
localRoom=(instanceMatrix*vec4(position,1.)).xyz;
cabinPoint=(modelMatrix*vec4(localRoom,1.)).xyz;`)
shader.fragmentShader='varying vec3 localRoom;varying vec3 cabinPoint;varying vec2 plank;uniform vec3 walker;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
vec2 pt=localRoom.xz;
#ifdef USE_MAP
float edgeShade=smoothstep(.0,.059,min(plank.y,1.-plank.y));
outgoingLight*=.69+.31*edgeShade;
outgoingLight*=.83+.17*smoothstep(.0,.025,min(plank.x,1.-plank.x));
outgoingLight*=.77+.23*smoothstep(.0,.67,abs(localRoom.y));
outgoingLight*=1.-.18*smoothstep(3.29,3.93,abs(pt.x));
vec3 lamp=vec3(abs(localRoom.x)-1.24,localRoom.y-2.,pt.y-3.41);
float spot=exp(-dot(lamp,lamp)*3.7);
outgoingLight+=vec3(.51,.21,.042)*spot;
vec2 lamps=vec2(abs(pt.x)-2.76,min(abs(pt.y),abs(pt.y+5.4)));
outgoingLight+=vec3(.18,.082,.022)*exp(-dot(lamps,lamps)*1.14)*smoothstep(.3,1.,localRoom.y);
outgoingLight*=1.-.37*exp(-abs(localRoom.y-3.2)*3.4);
#endif
if(localRoom.y<.12&&localRoom.y>-.025){
float cabinet=length(max(abs(pt+vec2(2.60,3.17))-vec2(1.064,.34),0.));
float table=length(max(abs(pt-vec2(2.08,-.12))-vec2(.412,.81),0.));
float base=length(max(abs(pt-vec2(2.5,-7.25))-vec2(1.08,.33),0.));
outgoingLight*=1.-.45*exp(-min(min(cabinet,table),base)*5.);
outgoingLight*=.78+.22*smoothstep(.0,.85,abs(3.89-abs(pt.x)));
outgoingLight*=.91+.09*fract(sin(dot(floor(pt*360.),vec2(14.45,78.21)))*43758.3);

vec2 footDist=(cabinPoint.xz-walker.xz-vec2(.0,.15))*vec2(1.6,1.);
float contact=exp(-dot(footDist,footDist)*4.);
float edge=smoothstep(1.24,2.34,abs(pt.x))*(1.-smoothstep(1.38,1.94,abs(pt.y)));
float stove=1.-smoothstep(.0,.63,length(max(abs(pt+vec2(0.,7.15))-vec2(1.12,.8),0.)));
outgoingLight*=1.-.53*contact;
outgoingLight*=1.-.48*max(edge,stove);
}
float nearFire=length((localRoom-vec3(0.,.78,-6.37))*vec3(.82,1.,1.));
outgoingLight+=vec3(.31,.072,.014)*exp(-nearFire*1.48);
#include <opaque_fragment>`)}
let m=new T.InstancedMesh(new T.BoxGeometry(),mat,list.length)
list.forEach(([tf,c],j)=>{m.setMatrixAt(j,tf);m.setColorAt(j,color(c))})
m.castShadow=m.receiveShadow=k!==2;root.add(m)})
}

// Both lines run independently of the streamed terrain. Distances increase downhill.
let movingLifts=[],liftTrip=null,liftDrag=null
const cableTime=77,loopTime=160,stationDepth=-13,chairHeight=2.54
function layCableways(){
for(let id of [9,10]){
let stop=stops[id],side=id===9?1:-1
let x=stop.x+side*(id===9?6.2:6.8),d=stop.d
let line={id,x,d,side,name:id===9?'Ridge Express':'Village Express',top:side*5.2,span:d-stationDepth,root:group(world),nodes:[],chairs:[]}
line.lo=height(x,d);line.hi=height(line.top,stationDepth)
movingLifts.push(line)}
for(let l of movingLifts)buildLine(l)}
function terminalSnow(x,d,y){
for(let l of movingLifts){
let up=d<0,dist=abs(d-(up?stationDepth:l.d))
if(dist>8)continue
let across=(x-(up?l.top:l.x))*l.side
if(across< -5||across>10)continue
let fade=smooth((8-dist)/4)*smooth((across+5)/2.6)*smooth((10-across)/3)
y+=((up?l.hi:l.lo)-y)*fade}
return y}
function stationClear(x,d){
return movingLifts.some(l=>{
let u=(l.d-d)/l.span
if(u<-.01||u>1.01)return false
return abs(x-(l.x+(l.top-l.x)*u+2.45*l.side))<(min(l.d-d,d-stationDepth)<46?8:5.5)})}
function buildLine(l){
let steel=0x25333d,ivory=0xe7edf0,paint=l.id===9?0xb73524:0x196567
let count=Math.ceil(l.span/44)
function box(p,x,y,z,w,h,k,c){return mesh(p,new T.BoxGeometry(w,h,k),c,x,y,z)}
for(let j=0;j<=count;j++){
let u=j/count,s=l.span*u,d=l.d-s,x=l.x+(l.top-l.x)*u
let end=j===0||j===count,h=height(x,d)
let y=end?(j?l.hi:l.lo)+.68:h+17+2*sin(4*pi*u)

let node={x,y,d,s};l.nodes.push(node)
let center=x+l.side*2.45,head=y+chairHeight,ground=height(center,d)
let tower=group(l.root,center,head,-d),len=max(3,head-ground+1)
box(tower,0,-len/2,0,.37,len,.37,steel)
box(tower,0,-len+1.55,0,.72,2.6,.72,paint)
box(tower,0,.31,0,5.86,.3,.49,steel)
for(let sign of [-1,1]){
pipe(tower,steel,[0,-2.04,0],[sign*2.18,.26,0],.086)
box(tower,sign*2.45,.18,0,.38,.26,1.54,steel)
for(let z of [-.5,0,.5])pipe(tower,0x606872,[sign*2.45-.19,.16,z],[sign*2.45+.19,.16,z],.165,.165,10)}
if(j){
let prev=l.nodes[j-1]
for(let offset of [0,l.side*4.9]){
let last=new V(prev.x+offset,prev.y+chairHeight,-prev.d)
for(let k=1;k<=6;k++){
let f=k/6,pt=segmentPoint(prev,node,f)
let next=new V(pt.x+offset,pt.y+chairHeight,-pt.d)
pipe(tower,steel,[last.x-center,last.y-head,last.z+d],[next.x-center,next.y-head,next.z+d],.038,.038,6)
last=next}}}
if(end){
box(tower,0,.69,0,6.85,1.07,6.8,steel)
box(tower,0,.89,0,6.95,.44,6.9,paint)
box(tower,0,1.29,0,7.07,.25,7.08,ivory)
for(let f of [-1,1])for(let a of [-1,1])box(tower,2.81*f,.13,2.94*a,.43,.08,.2,0xfad990)
for(let k=0;k<16;k++){
let a=pi*k/16,b=pi*(k+1)/16
pipe(tower,steel,[2.45*cos(a),0,(j?1:-1)*2.45*sin(a)],[2.45*cos(b),0,(j?1:-1)*2.45*sin(b)],.045)}
for(let lane of [-1,1]){
box(tower,2.45*lane,-3.18,0,2.11,.065,4.66,0x394850)
for(let f of [-1,1])box(tower,2.45*lane+f*.94,-3.142,0,.08,.019,4.66,0xf8ae37)
for(let f of [-1,0,1])box(tower,2.45*lane,-3.14,1.41*f,1.92,.02,.058,0xc4d4cf)}
for(let sign of [-1,1]){
let plate=mesh(tower,new T.PlaneGeometry(5.28,.96),0xffffff,0,.676,sign*3.49,true)
plate.rotation.y=sign===1?0:pi;plate.material.map=signTexture(j?'SUMMIT':l.name,l.id===9?'#a02d21':'#1a5b53')}
if(!j){
box(tower,0,-1.59,0,.59,2.54,.59,paint)
let cue=mesh(tower,new T.PlaneGeometry(2.08,.38),0xffffff,0,-1.24,.365,true)
cue.material.map=signTexture('TO SUMMIT','#152935')
}}
fuse(tower)
}
for(let i=0;i<32;i++){
let chair=group(l.root),bar=group(chair,0,.56,.22)
box(chair,0,2.17,.26,.078,.81,.09,steel)
box(chair,0,chairHeight,0,.17,.15,.62,steel)
box(chair,0,1.78,.26,2.32,.088,.091,steel)
for(let s of [-1,1]){
box(chair,s*1.12,.88,.26,.063,1.82,.08,steel)
box(chair,s*1.12,.21,0,.077,.074,.54,steel)
box(bar,s*1.048,0,-.399,.05,.054,.82,steel)}
roundPart(chair,0x23292d,0,-.075,0,2.3,.15,.69,.065)
roundPart(chair,paint,0,.36,.333,2.3,.66,.116,.05)
for(let k of [-1,1])box(chair,k*.373,.36,.27,.017,.615,.013,steel)
box(chair,0,.737,.342,2.32,.091,.14,ivory)
box(bar,0,-.073,-.802,2.14,.071,.071,steel)
roundPart(bar,0xef9a28,0,-.073,-.802,1.54,.079,.084,.03)
fuse(chair);l.chairs.push({chair,bar,offset:i*5})}}
function segmentPoint(a,b,f){
return {x:a.x+(b.x-a.x)*f,d:a.d+(b.d-a.d)*f,y:a.y+(b.y-a.y)*f-.32*sin(pi*f)}}
function linePoint(l,u){
let t=u*(l.nodes.length-1),j=clamp(floor(t),0,l.nodes.length-2)
return segmentPoint(l.nodes[j],l.nodes[j+1],t-j)}
function cableFraction(t){
let f=clamp(t,0,cableTime),tail=min(f,cableTime-f)
let v=(tail<3?.09*tail+.91*tail*tail/6:tail-1.365)/(cableTime-2.73)
return f>cableTime*.5?1-v:v}
function chairPoint(l,t){
t=T.MathUtils.euclideanModulo(t,loopTime)
let back=t>=80,f=back?t-80:t
if(f<=cableTime){
let p=linePoint(l,back?1-cableFraction(f):cableFraction(f))
if(back)p.x+=4.9*l.side
p.yaw=back?0:pi
return p}
let a=pi*(f-cableTime)/3,p=linePoint(l,back?0:1)
p.x+=2.45*l.side*(1+(back?1:-1)*cos(a));p.d+=(back?1:-1)*2.45*sin(a)
p.yaw=(back?0:pi)+l.side*a
return p}
function moveChairs(t){
for(let l of movingLifts){
l.root.visible=mode!=='home'
if(!l.root.visible)continue
for(let seat of l.chairs){
let {chair,bar,offset}=seat,p=chairPoint(l,t+offset)
let riding=liftTrip?.seat===seat
chair.visible=riding||abs(p.d+cam.position.z)<216
if(!chair.visible)continue
chair.position.set(p.x,p.y,-p.d);chair.rotation.y=p.yaw
bar.rotation.x=riding?1.48*(1-smooth(liftTrip.age/1.65)*smooth((cableTime-liftTrip.age)/1.65)):1.48
}}}

function liftNear(){
if(!exploring()||mode!=='ride'||liftTrip||inside||action||P.air||P.crash||foot&&pick<MOUNT)return null
return movingLifts.find(l=>foot?Math.hypot(P.x-l.x,P.d-l.d)<3.8:
abs(P.x-l.x)<8.8&&P.d>l.d-12&&P.d<l.d+4)}
function visitLift(i){
start();let l=movingLifts.find(l=>l.id===i)
if(!l)return
P.x=l.x;P.d=l.d-3.15;P.y=height(P.x,P.d);P.yaw=0
stream(P.x,P.d);changeBoots();pick=9;discover(P);say(l.name,1.45)}
function boardChair(){
let l=liftNear()
if(!l)return
bankLine(true);P.score=0;P.seen={}
let wait=Infinity,seat
for(let c of l.chairs){
let w=T.MathUtils.euclideanModulo(-P.t-c.offset,loopTime)
if(w>1.3&&w<wait){seat=c;wait=w}}
liftTrip={l,seat,age:-wait,wait,x:P.x,d:P.d,pose:P.yaw,f:0,sit:0,exit:0,angle:-.77*l.side,tilt:.23,fast:false,cam:cam.position.clone(),rot:cam.quaternion.clone(),view:cam.fov}
P.air=P.omega=P.v=P.u=P.land=P.edge=P.boost=P.spin=P.flip=P.grab=P.rail=0
P.attempt=null;P.reverse=false;P.blackStart=null;P.cool=0
keys={};rig={};tail=null;tape.length=0;lastEmission=null;foot=false;clearTrip();dragLook=null;until=0;warm.intensity=0
if(!found.includes(l.id)){found.push(l.id);save['visited'+index]=found;persist()}
soundHit(482,.054,.27,.99);padPulse(.2,55)}
function toggleExpress(){
if(!liftTrip||mode!=='ride')return
liftTrip.fast=!liftTrip.fast}
function updateLift(dt){
let b=liftTrip,{l}=b,p=P
let fast=b.fast||keys.ShiftLeft||keys.ShiftRight||padState.run>.2
let step=dt*(fast&&b.age>=2&&b.age<cableTime-2?4:1)
let last=b.age
b.age+=step;p.t+=step
let t=b.age,start=smooth((t+b.wait)/b.wait),unload=smooth((t-cableTime+.06)/1.94)
let sit=smooth((t+.48)/.72)*(1-smooth((t-cableTime+.22)/.55))
let f=cableFraction(t),seat=linePoint(l,f)
b.f=f;b.sit=sit;b.exit=unload
p.x=b.x+(seat.x-b.x)*start
p.d=b.d+(seat.d-b.d)*start-.48*sit
p.x*=1-unload;p.d+=(0-p.d)*unload
p.y=t<0?height(p.x,p.d)+.12*sit:t<cableTime?seat.y-.56:height(p.x,p.d)+.12*(1-unload)
p.yaw=b.pose+wrapAngle(pi-b.pose)*start
if(t>cableTime)p.yaw=pi+pi*l.side*unload
b.speed=fast?4:1
if(last<0&&t>=0||last<cableTime&&t>=cableTime){
padPulse(.24,90);soundHit(126,.077,.26,.56,'triangle')}
let tower=floor(f*(l.nodes.length-1))
if(tower!==b.tower&&tower>0&&t<cableTime-1){
soundHit(97,.062,.17,.48);soundHit(147,.034,.16,.6,'triangle',.079)}
b.tower=tower
if(unload>=1){
let transition={time:0,x:0,y:p.y,d:0,pos:cam.position.clone(),q:cam.quaternion.clone(),lens:cam.fov}
liftTrip=liftDrag=null;keys={};rig={transition};p.x=p.d=p.yaw=0;p.y=height(0,0);p.v=5;p.baseReached=false;p.nextMap=0
stream(0,0);say('Summit  ·  '+C[0],1.6)}}
function cablePose(t,dt){
let b=liftTrip,p=P,v=b.sit,x=p.x,d=p.d,y=p.y
slope.rotation.set(0,-p.yaw,0)
rider.position.set(0,0,0);rider.rotation.set(0,(1-v)*1.43,-.056*v,'YXZ')
let hip=new V(0,.84-.166*v,.083+.382*v)
pelvis.position.copy(hip);torso.position.copy(hip)
torso.rotation.set(-.18+.116*v+.013*sin(t*2),-.57*(1-v),.022*sin(t*1.7),'YXZ')
head.rotation.set(.12+.035*sin(t),-.48*(1-v)+v*(.23*sin(t*.52)+.072*sin(1.3*t)),0)
for(let l of legs){
let s=l.s,a=new V(.296*s,.187,.024),h=hip.clone().add(new V(s*.123,0,0))
let dir=h.clone().sub(a),len=dir.length();dir.normalize()
let pole=new V(.2*s,0,-1);pole.addScaledVector(dir,-pole.dot(dir)).normalize()
let knee=a.clone().lerp(h,.5).addScaledVector(pole,Math.sqrt(max(.001,.405**2-len*len*.25)))
l.knee.position.copy(knee);align(l.shin,a,knee,.44);align(l.thigh,knee,h,.46)}
for(let arm of arms){
arm.a.rotation.set(-.15,.02*arm.s,.22*arm.s,'ZXY');arm.fore.rotation.set(.61,0,-.08*arm.s)
reachArm(arm,new V(.352*arm.s,1.008,-.15),v)}
let look=(+(!!(keys.KeyD||keys.ArrowRight))-+(!!(keys.KeyA||keys.ArrowLeft))+padState.x)*dt*1.66
b.angle+=look
let opening=smooth((b.age+b.wait)/min(1.24,b.wait))
let space=smooth(b.age/3)*smooth((cableTime-b.age)/3)
let angle=b.angle*(1-b.exit),rad=(3.52+space*(wide?2.43:1.35))*cos(b.tilt)
let cx=x+sin(angle)*rad,cd=d-cos(angle)*rad
cam.position.set(cx,max(height(cx,cd)+.42,y+.96+rad*sin(b.tilt)+space*.51),-cd)
cam.lookAt(x,y+.92,-d)
cam.position.lerp(b.cam,1-opening);cam.quaternion.slerp(b.rot,1-opening)
cam.fov=b.view+(51+space*7-b.view)*opening
cam.updateProjectionMatrix()
baseShadow.set(x,y,-d);sun.target.position.set(x,y,-d);sun.position.set(x+39,y+24,-d-34)
lightingTime.value=t;weather(t,x,y,d);scenery(x,d,t);spray.visible=echo.visible=false;warm.intensity=0}
function chairUI(){
let b=liftTrip,l=liftNear()
$('liftCall').hidden=!l||immersive
if(l)put('liftCall','F  ·  Board '+l.name)
$('onLift').hidden=!b||immersive
if(!b){$('notice').hidden=false;return false}
for(let id of ['kitCall','walk','back','touch','steps','speedbox','amenities','room','trailMap','notice','tips'])$(id).hidden=true
put('rideTitle',b.l.name+' to Summit')
put('liftReadout',b.age<0?'Chair arriving in '+Math.ceil(-b.age)+' s':b.age>=cableTime?'Unloading':round(b.f*100)+'%  ·  '+round(max(0,P.y-b.l.lo))+' m climbed')
$('cableBar').style.width=100*b.f+'%'
put('liftFast',b.fast?'F  ·  Normal speed':'F  ·  4× speed')
return true}
$('liftCall').onclick=boardChair
$('liftFast').onclick=toggleExpress

function decorate(g,ox,od){
if(!exploring()||od>1260||od< -48)return
let wood=0x633c27,black=0x1d292f,white=0xedf7ff
function box(x,y,d,w,h,l,c,basic=false){
let m=mesh(g,new T.BoxGeometry(w,h,l),c,x,y,-d,basic);if(c===wood)m.material.map=timberTex;m.castShadow=!basic;m.receiveShadow=true;return m}
function label(x,y,d,w,text,c){
let m=mesh(g,new T.PlaneGeometry(w,w/5.49),0xffffff,x,y,-d,true)
m.material.map=signTexture(text,c)}
function here(x,d){return x>=ox&&x<ox+48&&d>=od&&d<od+48}
for(let hut of huts)if(here(hut.x,hut.d))later(g,()=>buildHut(g,hut))
for(let [d,id,labels] of [[17,0,['↖  Cedar Creek','High Traverse  ↗']],[365,3,['↖  Stone Gate','↑  The Chute','Lookout  ↗']],[758,7,['↖  Timberline','Lift Line  ↗']]]){
let x=pathX(id,d)-(id===0?9.7:6.7)
if(here(x,d)){
let h=height(x,d)
let firstPart=g.children.length;box(x,h+2.1,d+.19,.22,4.6,.25,wood)
labels.forEach((txt,i)=>{let y=h+3.92-i*1.03
box(x,y,d,5,.95,.21,black)
label(x,y,d-.135,4.98,txt,labels.length===3?(i===1?'#9b5500':i===0?'#135c9e':'#057650'):i?'#135c9e':'#057650')
box(x,y+.5,d,5.06,.07,.26,white)})
if(d===17)for(let piece of g.children.slice(firstPart))piece.userData.sign=true}}
for(let r of blackRuns){
let id=r.id
for(let d=Math.ceil(max(od,r.from+23)/7)*7;d<min(od+48,r.to-23);d+=7){
for(let s of [-1,1]){
let curve=(pathX(id,d+3)-pathX(id,d-3))/6
let x=pathX(id,d)+s*(id===12?8.15+3.9*abs(curve):8.35)+.52*sin(d*.91)
if(!here(x,d)||trailRows[d].some(other=>other.id!==id&&abs(x-other.x)<other.w+6))continue
if(id===12||id===11&&r.features.some(l=>abs(d-l)<14)){
let size=id===12?3.17+.39*cos(d):2.8
stoneMesh(g,x,d,size)
let rock=g.children[g.children.length-1];rock.scale.y=id===12?2.48:1.72;rock.position.y=height(pathX(id,d),d)+.74
g.userData.contacts.push([x,d,size*1.21,size*1.6])}
}}
for(let lip of r.features){
for(let s of [-1,1]){
let x=pathX(id,lip)+s*(id===11?4.6:3.21)
if(!here(x,lip))continue
let y=height(x,lip)
box(x,y+.93,lip,.1,2.25,.1,black)
box(x,y+1.65,lip,.17,.84,.17,0xf4284a,true)
box(x,y+1.68,lip,.18,.15,.18,white,true)
}
let d=lip-17,x=pathX(id,d)-lines[id][1]-.72
if(here(x,d)){
let h=height(x,d)
box(x,h+1.18,d+.14,.17,2.6,.19,black)
box(x,h+2.15,d,3.42,.69,.19,black)
label(x,h+2.15,d-.12,3.36,id===11?(lip===131?'5 m  DROP':'7 m  DROP'):'↑  JUMP  ↑','#a20e2c')}
}}
for(let [d,id,text] of [[27,0,'↑  Breakaway'],[431,4,'↖  Needle Eye'],[776,7,'↑  Skyline']]){
let x=pathX(id,d)+(id===4?-5.1:5.75)
if(here(x,d)){
let y=height(x,d)
box(x,y+1.67,d+.15,.2,3.68,.22,wood)
box(x,y+2.88,d,4.85,1.02,.2,black)
label(x,y+2.88,d-.123,4.77,text,'#ac1432')
box(x,y+2.04,d,3.8,.75,.2,black)
label(x,y+2.04,d-.123,3.72,'◆◆  EXTREME','#121823')}}

for(let d=Math.ceil(od/26)*26;d<od+48;d+=26){
if(d<10||d>1220)continue
for(let r of trailRows[d])for(let side of [-1,1]){
let x=r.x+side*(r.w+.38)
if(!here(x,d)||trailRows[d].some(b=>b!==r&&abs(x-b.x)<b.w+1.8))continue
let y=height(x,d)
box(x,y+.68,d,.098,1.78,.098,wood)
box(x,y+1.46,d,.15,.48,.15,r.id>=11?0xf02147:r.id===6?0xeb9200:r.w>7?0x047e58:0x095d9e,true)
box(x,y+1.54,d-.081,.105,.058,.02,white,true)}}
for(let i=1;i<stops.length;i++){
let {x,d,name}=stops[i]
if(!here(x,d))continue
let h=height(x,d)
if(i===1){
for(let side of [-1,1])for(let k=-12;k<12;k+=3){
let p=x+side*4.65,y=height(x,d+k)
box(p,y+.11,d+k,.28,2.65,.28,wood)
pipe(g,wood,[p,y+1.12,-d-k],[p,height(x,d+k+3)+1.12,-d-k-3],.123)
pipe(g,wood,[p,y+.46,-d-k],[p,height(x,d+k+3)+.46,-d-k-3],.07)
box(p,y-.17,d+k,1.12,.44,3.2,wood).rotation.x=-.31}
}


if(i===4){
for(let s of [-1,1]){stoneMesh(g,x+s*7.6,d,3.75);stoneMesh(g,x+s*7.5,d,3.5);g.children[g.children.length-1].position.y=h+3.15}
stoneMesh(g,x,d,3.55);let top=g.children[g.children.length-1];top.scale.set(1.93,.56,1);top.position.y=h+6.15}
if(i===5){
for(let s of [-1,1])for(let k of [-1,1]){
box(x+12+s*1.82,h+3,d+k*1.82,.38,12,.38,wood)
pipe(g,wood,[x+12+s*1.82,h,-d+k*1.82],[x+12-s*1.82,h+8,-d+k*1.82],.14)}
box(x+12,h+9,d,5,.52,5,black);box(x+12,h+10.6,d,4.35,3,4.35,wood)
box(x+12,h+10.85,d-2.2,3.9,1.42,.18,0xffcd75,true)
box(x+12,h+12.3,d,5.5,.49,5.5,white)}
if(i===6)for(let s of [-1,1])for(let j=0;j<5;j++)stoneMesh(g,pathX(6,d+j*5)+s*9,d+j*5,3+j*.38)

if(i===8){

for(let j=0;j<4;j++)for(let k=0;k<4-j;k++)pipe(g,wood,[x+10+k*.78+j*.39,h+.42+j*.68,-d+4],[x+10+k*.78+j*.39,h+.42+j*.68,-d-6],.39)}

let sign=x+(i===1?-4.4:i===6?4:6.9),y=height(sign,d-9)
box(sign,y+1.27,d-9,.2,2.83,.2,wood);box(sign,y+2.28,d-9,3.82,.76,.21,wood)
label(sign,y+2.28,d-9.135,3.75,name,'#283b42')
}}

const tiles=new Map()
// ---- The wider range ----
// Around the resort stands open country: peaks, side valleys and a floor that runs away to the south. x is east, d is south, y is up from the resort summit.
const BOUNDS={x:2592,n:-1440,s:5184}
const RANGE=[
{peaks:[['Mount Hallow',-190,-820,350,1250,1.5],['The Splinter',-1500,430,455,1330,1.95],['Widow Dome',1540,180,300,1500,1.25],['Tallow Peak',-1690,2560,130,1450,1.55],['The Meridian',330,3080,225,1420,1.6],['Kestrel Horn',1840,2060,330,1300,1.85],['Last Light',-560,4560,20,1250,1.45]],
towns:[['Larkholt',560,1760],['Ashen Mill',-760,3330],['Rookery',1330,3480]],lakes:[['Lake Orrin',-420,1880,250,170],['Pale Water',1180,4180,300,190]],
tour:[[0,60],[-120,700],[60,1330],[540,1600],[900,1760],[960,2080],[900,2500],[1230,3150],[900,3900],[200,4200],[-350,3720],[-720,3150],[-640,2450],[-300,1900]]},
{peaks:[['Mount Cinder',240,-860,390,1250,1.6],['Sunspire',1480,560,480,1300,2.0],['The Anvil',-1580,300,330,1480,1.25],['Copperhead',1700,2500,170,1450,1.5],['Dune Father',-420,2960,240,1500,1.4],['Red Lantern',-1880,2100,350,1250,1.85],['Evenfall',640,4520,40,1300,1.5]],
towns:[['Santa Vela',-540,1720],['Ochre Mill',700,3500],['Halcyon',-1360,3560]],lakes:[['Mirror Lake',460,1900,250,170],['Lake Amara',-900,4280,300,190]],
tour:[[0,60],[120,700],[-60,1330],[-620,1650],[-1080,1330],[-1250,1850],[-1250,2500],[-1330,3150],[-900,3900],[0,4150],[520,3700],[760,3100],[640,2400],[300,1880]]},
{chains:[[0,1,.50],[0,2,.52],[2,3,.36],[1,5,.42],[4,6,.40],[3,4,.26]],peaks:[['Mount Boreal',-120,-880,430,1250,1.7],['The Black Tooth',1560,340,560,1280,2.1],['Hollow Crown',-1520,520,480,1350,1.8],['Aurora Dome',-1780,2620,200,1500,1.3],['The Sentinel',160,3140,330,1450,1.75],['Wolfgang Spire',1780,2300,410,1300,2.0],['World’s End',-420,4600,90,1300,1.6]],
towns:[['Nordhavn',-600,1780],['Tundra Post',860,3440],['Kelda',-1000,3560]],lakes:[['Lake Vigdis',520,1920,250,170],['The Long Ice',1240,4200,320,190]],
tour:[[0,60],[120,700],[-60,1330],[-620,1650],[-960,1500],[-1010,2150],[-820,2700],[-1020,3250],[-620,3900],[120,4180],[640,3700],[920,3100],[900,2450],[420,1900]]}]
const fallRate=[.295,.318,.384]
const valleyFloor=d=>-fallRate[index]*1280-46-.052*max(0,d-1500)
const bend_=v=>Math.sqrt(v*v+.010)-.04
const smax=(a,b,k)=>{let h=max(k-abs(a-b),0)/k;return max(a,b)+h*h*k*.25}
// 0 on the resort's own runs, 1 out in the open country.
function wildness(x,d){
let a=smooth((abs(x)-135)/235),b=d<0?smooth((-34-d)/170):smooth((d-1262)/190)
return 1-(1-a)*(1-b)}
const CHAINS=[[0,1,.50],[0,2,.52],[1,3,.36],[2,5,.42],[4,6,.40],[3,4,.26]]
function landForm(x,d){
let W=RANGE[index],floorY=valleyFloor(d),o=index*37.7
let wx=crag(x*.0029+o,d*.0029),wd=crag(d*.0029+40,x*.0029-o),a=x+95*wx,b=d+95*wd
// The resort sits on a long spur that drops from the first peak to the valley.
let spur=-clamp(d,-760,1400)*fallRate[index]-.46*max(0,abs(a)-215)-.6*(d<-700?(d+700)**2/(160-d-700):0)
let h=smax(floorY,spur,55)
for(let k=0;k<W.peaks.length;k++){
let [,px,pd,top,R,sharp]=W.peaks[k],u=a-px,v=b-pd,r=Math.hypot(u,v,42)-42;if(r>R*1.4)continue
let turn=Math.atan2(u,v),arms=cos(turn*(3+k%3)+k*1.7+wx*1.3),t=r/(R*(1.02+.30*arms*smooth(r/320)));if(t>=1)continue
h=smax(h,floorY+(top-floorY)*(1-t)**sharp,70*smooth((1-t)*5))}
// Ridgelines carry one mountain into the next, with a pass at the low point.
for(let [i,j,pass] of W.chains||CHAINS){
let A=W.peaks[i],B=W.peaks[j],ex=B[1]-A[1],ed=B[2]-A[2],q=ex*ex+ed*ed,u=clamp(((a-A[1])*ex+(b-A[2])*ed)/q,0,1)
let off=Math.hypot(a-A[1]-ex*u,b-A[2]-ed*u);if(off>620)continue
let low=pass*min(A[3],B[3])+(1-pass)*floorY,crest=u<.5?A[3]+(low-A[3])*sin(pi*u)**.7:B[3]+(low-B[3])*sin(pi*u)**.7,t=1-off/620
h=smax(h,floorY+(crest-40-floorY)*t**1.5,60*smooth(t*5))}
let e=smooth((h-floorY)/330)
if(e>0){
let r1=1-2.1*bend_(crag((a*.8+b*.6)*.0036+o,(b*.8-a*.6)*.0036+5)),r2=1-2.1*bend_(crag((a*.33-b*.94)*.0085-3,(b*.33+a*.94)*.0085+o)),r3=1-2*bend_(crag((a*.95+b*.3)*.021+9,(b*.95-a*.3)*.021))
h+=e*(60*r1+22*r2*(.55+.45*r1)+5.5*r3-20)}
let edge=max(abs(x)-2180,-880-d,d-4740)
if(edge>0)h+=edge*edge*.0011*(.75+.5*crag(x*.004,d*.004+o))
return h}

let country=null
// Settle lakes and villages on the flattest ground near where they are wanted.
function survey(){
let W=RANGE[index],spot=(x,d,r)=>{let best=1e9,at=[x,d,0]
for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){let u=x+i*85,v=d+j*85,lo=1e9,hi=-1e9
for(let k=0;k<10;k++){let h=landForm(u+cos(k*.628)*r*(k%2?1:.6),v+sin(k*.628)*r*(k%2?1:.6));lo=min(lo,h);hi=max(hi,h)}
let cost=hi-lo+Math.hypot(i,j)*3;if(cost<best){best=cost;at=[u,v,lo+(hi-lo)*.25]}}
return at}
country={index,lakes:W.lakes.map(([name,x,d,rx,rd])=>{let [u,v,y]=spot(x,d,rx);return {name,x:u,d:v,rx,rd,y:y-2}}),houses:[],peaks:[]}
country.towns=W.towns.map(([name,x,d])=>{let [u,v,y]=spot(x,d,130);return {name,x:u,d:v,y:y+1}})
country.peaks=W.peaks.map(([name,x,d,top,R])=>{let best=-1e9,at=[x,d]
for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){let h=landForm(x+i*18,d+j*18);if(h>best){best=h;at=[x+i*18,d+j*18]}}
return {name,x:at[0],d:at[1],R}})}
// Lakes lie flat and villages nearly so.
function settled(x,d,h){
let calm=0
for(let l of country.lakes){let e=Math.hypot((x-l.x)/l.rx,(d-l.d)/l.rd);if(e<1.5){let k=smooth((1.5-e)/.42);h+=(l.y-h)*k;calm=max(calm,k)}}
for(let t of country.towns){let e=Math.hypot(x-t.x,d-t.d);if(e<270){let k=smooth((270-e)/130);h+=(t.y-h)*k*.86;calm=max(calm,k)}}
settled.calm=calm;return h}
const drift=(x,d)=>sin(x*.043+d*.032+sin(d*.021)*1.3)+.74*sin(.087*x-.039*d)+.45*cos(x*.141+d*.085)
function micro(x,d){
let f=drift(x,d),side=sin(.027*x+.014*d+index),ridge=sin(.065*x-.021*d+.9*sin(d*.034))
let open=.25+.75*clamp((d+10)/84,0,1);return open*(2.24*sin(d*.037)+.85*sin(d*.089+.033*x)+
 [4.8,8.9,6.4][index]*(side*side)+ridge*ridge*1.38+.83*f+.34*sin(.204*x+.113*d)*sin(.145*d)+.12*cos(x*.34-d*.17))}
let origin=[-1,0]
function alpine(x,d){
let w=wildness(x,d),m=micro(x,d);if(w<=0)return -d*fallRate[index]+m
if(country?.index!==index)survey()
let h=settled(x,d,landForm(x,d));return -d*fallRate[index]*(1-w)+h*w+m*(1-w*(.30+.70*settled.calm))}
const summitZero=()=>{if(origin[0]!==index)origin=[index,alpine(0,0)];return origin[1]}
// Forest stops at the tree line, on cliffs, at lakes and in clearings.
function woods(x,d){
let y=alpine(x,d);if(settled.calm>.25)return false
if(y-valleyFloor(d)>330+110*crag(x*.004,d*.004+3)||crag(x*.0062+11,d*.0062)>.30)return false
return abs(alpine(x+4,d)-y)+abs(alpine(x,d+4)-y)<4.1}
function region(x,d){
if(!country||wildness(x,d)<.4)return null
for(let t of country.towns)if(Math.hypot(x-t.x,d-t.d)<260)return t.name
for(let l of country.lakes)if(Math.hypot((x-l.x)/l.rx,(d-l.d)/l.rd)<1.4)return l.name
let best=.8,name=null;for(let p of country.peaks){let r=Math.hypot(x-p.x,d-p.d)/p.R;if(r<best){best=r;name=p.name}}
return name}
function* carveStone(x,d,r){
let g=new T.IcosahedronGeometry(1,r>2?15:6),a=g.attributes.position,colors=[],phase=hashLand(floor(x*13),floor(d*7))*11
for(let i=0;i<a.count;i++){
if(i%700===699)yield
let X=a.getX(i),Y=a.getY(i),Z=a.getZ(i),k=1+.125*sin(X*6+Y*4)*cos(Z*7)+.054*sin(X*16-Y*13+Z*21)+.032*sin(X*31+Z*17)
let tilt=.16+.26*sin(phase),u=Y+tilt*X+.17*Z
let fracture=.054*sin(19*u+phase)+.032*cos(34*u+4*Z)+.07*sin(X*9+phase+Z*6)+.083*sin(4*X+5*Y-phase)
let block=(abs(X)**5+abs(Y)**5+abs(Z)**5)**(-.2)
let stratum=.05*Math.atan(5*sin(12*u+phase))+.021*cos(36*X-21*Y+14*Z)
let snow=smooth((u+.06*cos(X*11+Z*8)-.6)*4.9)
let radius=.904*block+(.061*(k-1)+fracture+stratum)*(1-.7*snow)
let aX=X*radius-.15*Y*cos(phase),aZ=Z*radius+.12*Y
let aY=Y*radius-.23*X*sin(phase)+.07*Z+.061*snow+.08*sin(phase*3)
a.setXYZ(i,r*aX*1.19,r*aY,r*aZ)
colors.push(snow,snow,snow)}
yield
g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
let normal=g.attributes.normal,facet=new V(),dome=new V()
for(let i=0;i<a.count;i++){
if(i%3000===2999)yield
let weight=colors[i*3]
dome.fromBufferAttribute(a,i);dome.x*=.61;dome.y*=1.22;dome.normalize()
facet.fromBufferAttribute(normal,i).lerp(dome,.08+.87*weight).normalize()
normal.setXYZ(i,facet.x,facet.y,facet.z)}
return g}
function stoneShape(x,d,r){let job=carveStone(x,d,r),step;do step=job.next();while(!step.done);return step.value}
function stoneMesh(group,x,d,r){
let mat=new T.MeshStandardMaterial({map:granite,bumpMap:granite,bumpScale:.063,vertexColors:true})
mat.onBeforeCompile=sh=>{sh.vertexShader='varying vec3 rockUV;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrockUV=position;')
sh.fragmentShader='varying vec3 rockUV;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
vec3 w=pow(abs(normalize(cross(dFdx(rockUV),dFdy(rockUV)))),vec3(3.));
w/=max(.001,w.x+w.y+w.z);
vec3 texel=texture2D(map,rockUV.yz*.41).rgb*w.x+texture2D(map,rockUV.xz*.41).rgb*w.y+texture2D(map,rockUV.xy*.41).rgb*w.z;
float ledges=sin(rockUV.y*16.+rockUV.x*3.4+rockUV.z*1.2+texel.g*4.);
float occl=.75+.25*smoothstep(-1.,.0,ledges);
texel*=.39+.68*texture2D(map,rockUV.xy*.094+rockUV.zz*.11).r;
diffuseColor.rgb*=texel*occl;`).replace('#include <color_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.87,.97),smoothstep(.28,.61,vColor.r+.26*texel.r+.58*max(0.,w.y-.38)+.15*ledges));')}
let m=new T.Mesh(deferring?new T.BufferGeometry():stoneShape(x,d,r),mat)
if(deferring){m.visible=false;let job=carveStone(x,d,r);detailQueue.push([m,()=>{let s=job.next();if(!s.done)return true;m.geometry=s.value;m.visible=true}])}
m.position.set(x,height(x,d)-r*.29,-d);m.castShadow=m.receiveShadow=true;group.add(m)}

// Snow lets light through: shade fills with cool sky, and grains catch the low sun.
const POWDER_GLOW=`
float litSnow=smoothstep(.0,.55,reflectedLight.directDiffuse.g);
outgoingLight=mix(outgoingLight*vec3(.95,.99,1.09)+vec3(.014,.025,.050),outgoingLight,litSnow);
outgoingLight+=diffuseColor.rgb*vec3(.055,.048,.040)*litSnow;
outgoingLight+=diffuseColor.rgb*vec3(.075,.095,.15)*(1.-litSnow);`
const baseShadow=new V(),lightingTime={value:0}
function powderShader(shader){
shader.uniforms.riderBase={value:baseShadow};shader.uniforms.dayTime=lightingTime
shader.uniforms.rockMap={value:granite}
shader.vertexShader='attribute vec2 groom; varying vec2 comb; varying vec3 snowPoint; varying float steep;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsnowPoint=position;comb=groom;steep=normal.y;')
shader.fragmentShader='uniform sampler2D rockMap;varying float steep;float pip(vec2 c){vec3 q=fract(vec3(c.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float blot(vec2 v){vec2 c=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(pip(c),pip(c+vec2(1.,0.)),f.x),mix(pip(c+vec2(0.,1.)),pip(c+1.),f.x),f.y);}varying vec2 comb;varying vec3 snowPoint; uniform vec3 riderBase; uniform float dayTime;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
vec2 p=snowPoint.xz;
vec3 wind=texture2D(map,vMapUv).rgb;
vec3 ice=texture2D(map,p*vec2(.86,.54)+vec2(.31,.124)).rgb;
float shade=smoothstep(-.7,1.75,sin(.071*p.x+.028*p.y+dayTime*.05)+.6*sin(p.y*.092)+.29*cos(p.x*.14-p.y*.16));
vec3 albedo=mix(wind,ice,.23);
diffuseColor.rgb*=mix(vec3(.77,.848,.96),vec3(1.08,1.055,1.02),shade)*mix(vec3(1.),albedo,.69);
float distFromEye=length(vViewPosition);
float stripes=cos(comb.y*77.+1.9*wind.r+.34*sin(p.y*.74))*exp(-distFromEye*.107)*.103*(1.-smoothstep(.018,.07,fwidth(comb.y)))+.033*sin(comb.y*2.8);
float driftSnow=.55*sin(p.y*.54+wind.g*.77)+.45*cos(dot(p,vec2(.62,.25))+ice.g*2.);
diffuseColor.rgb*=1.+.066*driftSnow;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.875,.97)*(.96+.10*shade+stripes*.62+.04*ice.r),comb.x*.52);
float mark=abs(comb.y-3.2*sin(p.y*.112)-1.2);
float groove=abs(comb.y+2.8*sin(p.y*.159+2.)+1.65);
diffuseColor.rgb*=1.-comb.x*(.092*exp(-mark*mark*27.)+.076*exp(-groove*groove*35.));
float rut=abs(comb.y+sin(p.y*.058)*4.32+.57*sin(p.y*.19));
float bankLine=exp(-pow(abs(rut-.154)*14.,2.))-.8*exp(-rut*rut*37.);
diffuseColor.rgb+=comb.x*.065*bankLine*exp(-distFromEye*.044);
vec2 w=mat2(.8,-.6,.6,.8)*p;
float ripples=texture2D(map,w*vec2(.22,2.15)+wind.rr*.115).r;
float pack=(ripples-.7)*.24*(1.-.94*comb.x)+(ice.r-.7)*.26;
diffuseColor.rgb*=1.+pack*exp(-.027*distFromEye);
float softRidges=texture2D(map,vec2(.112*p.x+.024*p.y,.035*p.y)+wind.rg*.049).r;
// Two rotated, warped samples and a distance fade keep the fine grain from tiling into a weave.
float crystalsA=texture2D(map,mat2(.788,.616,-.616,.788)*p*1.93+wind.rg*.62).r;
float crystalsB=texture2D(map,mat2(.309,.951,-.951,.309)*p*1.17+ice.gr*.55).r;
float crystals=mix(softRidges,.5*(crystalsA+crystalsB),exp(-distFromEye*.09));
float scour=mix(texture2D(map,vec2(p.x*.97,p.y*.079)+softRidges*.2).r,softRidges,.8*comb.x);
diffuseColor.rgb*=.80+.20*softRidges+.10*crystals+.08*scour;
float drifts=texture2D(map,vec2(p.x*.045-p.y*.012+dayTime*.012,p.y*.010+dayTime*.09)+wind.rg*.05).r;
diffuseColor.rgb+=.10*smoothstep(.70,.92,drifts)*smoothstep(6.,26.,distFromEye)*exp(-distFromEye*.012);
float grain=texture2D(map,p*vec2(.88,.18)+ice.rr*.07).r;
diffuseColor.rgb*=.96+.07*grain;
float bare=1.-smoothstep(.54,.74,steep+.34*(texture2D(map,p*.013).r-.62)+.2*(texture2D(map,p*.071).r-.6));
bare*=smoothstep(.40,.64,blot(vec2(p.x,p.y)*.017)*.62+blot(vec2(p.x+p.y,snowPoint.y*2.2)*.043)*.46);
if(bare>.004){vec2 face=vec2(p.x+p.y*.6,snowPoint.y*1.7),turn=vec2(p.y-p.x*.4,snowPoint.y*1.3);
vec3 stone=texture2D(rockMap,face*.021).rgb*texture2D(rockMap,turn*.008).r*2.1+vec3(.075,.085,.105);
stone*=.55+.95*texture2D(rockMap,face*.19).r+.5*texture2D(rockMap,turn*.71).r*exp(-distFromEye*.03);
bare*=smoothstep(.18,.5,bare+.5*texture2D(rockMap,face*.13).g);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*stone,bare);}
float away=smoothstep(26.,60.,distFromEye);
if(away>.001){vec3 wideF=texture2D(map,p*.013).rgb,fineF=mix(texture2D(map,p*.071).rgb,vec3(.66),smoothstep(140.,620.,distFromEye));
float bareF=1.-smoothstep(.54,.74,steep+.34*(wideF.r-.62)+.2*(fineF.r-.6));
bareF*=smoothstep(.40,.64,blot(p*.017)*.62+blot(vec2(p.x+p.y,snowPoint.y*2.2)*.043)*.46);
vec3 rockF=texture2D(rockMap,vec2(p.x+p.y*.6,snowPoint.y*1.7)*.021).rgb*texture2D(rockMap,vec2(p.y-p.x*.4,snowPoint.y*1.3)*.008).r;
vec3 snowF=vec3(.80,.86,.95)*(.80+.17*wideF.r+.13*fineF.r);snowF=mix(snowF,snowF*vec3(.94,.975,1.02),comb.x);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*mix(snowF,rockF*2.1+vec3(.075,.085,.105),bareF),away);}
vec3 delta=snowPoint-riderBase;
diffuseColor.rgb*=1.-.40*exp(-dot(delta,delta)*3.65)-.10*exp(-dot(delta,delta)*.87);
`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.8,away);').replace('#include <normal_fragment_maps>','vec3 plainN=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,plainN,away));').replace('#include <opaque_fragment>',`
vec3 sunPath=normalize(vec3(-.36,.137,-1.));
vec3 viewRay=normalize(snowPoint-cameraPosition);
float sheen=pow(max(0.,dot(viewRay.xz,normalize(sunPath.xz))),19.);
outgoingLight+=(1.-away)*vec3(1.,.79,.54)*sheen*(.01+.24*pow(max(.0,scour),3.)+.098*ripples)*smoothstep(.09,.6,reflectedLight.directDiffuse.r);
float glint=fract(52.982*fract(dot(floor(p*131.),vec2(.06711,.005837))));
float frost=smoothstep(.982,1.,glint)*smoothstep(.4,.84,ice.r)*smoothstep(.2,1.,sin(vViewPosition.z*.82+p.x*68.));
outgoingLight+=vec3(1.,.979,.926)*2.6*frost*exp(-.13*length(vViewPosition));
${POWDER_GLOW}
#include <opaque_fragment>`)}

// A broken fringe of scree, powder clumps and winter stems around the treeline.
// A single branch is painted once, then folded over each branch's drooping spine.
let firCrown=null
function growFir(){
let needles=printMap('nordmann',768,512,(ctx,w,h)=>{
let state=3872,random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
ctx.lineCap='round'
function stroke(x,y,X,Y,r,c){
ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=c;ctx.lineWidth=r;ctx.stroke()}
stroke(0,256,720,256,13,'#42352a')
for(let j=0;j<62;j++){
let x=j*11,y=256+12*sin(j*.45)
for(let side of [-1,1]){
let len=(.34+random()*.66)*(1-x/760)**.56
let X=x+len*(67+112*random()),Y=y+side*len*217
let snow=random()>.24
stroke(x,y,X,Y,7,'#273027')
for(let k=0;k<19;k++){
let u=k/19,ax=x+(X-x)*u,ay=y+(Y-y)*u
let bx=ax+12+35*random(),by=ay+(k%2?1:-1)*random()*29+side*19
stroke(ax,ay,bx,by,6,'#283531')
for(let q=0;q<9;q++){
let f=random(),xx=ax+(bx-ax)*f,yy=ay+(by-ay)*f
stroke(xx,yy,xx+6+random()*16,yy+(random()-.5)*32,1.8+random()*2,['#152b27','#3d5040','#647162','#253532'][q%4])}}
if(snow){
let end=.66+random()*.32
for(let m=0;m<3;m++){
for(let k=0;k<18;k++){
let u=k/18*end,ax=x+(X-x)*u,ay=y+(Y-y)*u
let r=(1-.55*u)*(.67+random()*.5)*(19-m*4)
ctx.beginPath();ctx.ellipse(ax+random()*7,ay-m*4,r*1.26,r,0,0,2*pi)
ctx.fillStyle=['#82919d','#c8d7e2','#f5f8f7'][m];ctx.fill()}}}}}})
let pos=[],uv=[],faces=[],colors=[]
for(let j=0;j<96;j++){
let f=j/96,rot=j*2.4+.26*cos(j*31),dx=cos(rot),dz=sin(rot)
let L=(.047+.184*(1-f)**.74)*(.85+.15*cos(j*17)),y=.128+.874*f
for(let i=0;i<=4;i++){
let u=i/4,r=u*L,drop=L*((.41+.16*sin(j*7))*u*u+.03*u-.16*sin(pi*u))*(1-.64*f)
let w=L*(.39-.079*u)
for(let k=-1;k<=1;k++){
let v=pos.length/3
pos.push(dx*r-dz*k*w,y-drop-abs(k)*w*.89+L*.06*sin(j+u*4),dz*r+dx*k*w)
uv.push(u,.5+.5*k)
let tint=(.73+.63*f)*(.92+.08*cos(23*j))*(1-.24*abs(k))
colors.push(tint,tint,tint)
if(i&&k>-1)faces.push(v-4,v-1,v,v-4,v,v-3)}}}
let geo=new T.BufferGeometry()
for(let [name,arr,stride] of [['position',pos,3],['uv',uv,2],['color',colors,3]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,stride))
geo.setIndex(faces);geo.computeVertexNormals()
return {geo,needles}}
function forestDetail(x,d){
for(let tile of tiles.values()){
let info=tile.userData.forest
if(!info)continue
let {ox,od,trees,far}=info
let range=Math.hypot(max(0,abs(x-ox-24)-24),max(0,abs(d-od-24)-24))
let close=range<(info.near?.visible?65:55)
if(close&&!info.near){
firCrown??=growFir()
let mat=new T.MeshStandardMaterial({map:firCrown.needles,alphaTest:.36,side:T.DoubleSide,vertexColors:true,roughness:.94})
mat.onBeforeCompile=shader=>{
shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>', `
#include <alphatest_fragment>
float span=length(vViewPosition.xy*vec2(.98,.82));
float foliage=smoothstep(2.28,3.35,vViewPosition.z)+smoothstep(.38,1.46,span);
if(foliage<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>foliage) discard;`).replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*(.145+.09*max(0.,normal.y));
#include <opaque_fragment>`)}
let tree=new T.InstancedMesh(firCrown.geo.clone(),mat,trees.length)
let tf=new T.Object3D()
trees.forEach(([u,v,h],i)=>{
tf.position.set(u,height(u,v)-.16,-v);tf.rotation.y=i*3.92
let w=h*(1.13+.33*hashLand(i,floor(u)))
tf.scale.set(w,h,w);tf.updateMatrix();tree.setMatrixAt(i,tf.matrix)
tree.setColorAt(i,new T.Color().setScalar(.82+.27*cos(i*17)))})
tree.castShadow=tree.receiveShadow=true
info.near=tree;tile.add(tree)}
if(info.near)info.near.visible=close
far.visible=!close}}

function understory(g,trees){
let stones=[],stems=[],tf=new T.Object3D()
function place(batch,x,y,z,w,h,l,rx,ry,rz,tint){
tf.position.set(x,y,z);tf.rotation.set(rx,ry,rz);tf.scale.set(w,h,l);tf.updateMatrix()
batch.push([tf.matrix.clone(),tint])}
for(let [x,d,h] of trees){
let f=hashLand(floor(x*13),floor(d*7))
if(h<3.6||f<-.37)continue
let count=f>.51?12:6
for(let j=0;j<count;j++){
let a=j*2.4+f*7,r=.52+1.9*abs(sin(18*j+f))
let u=x+cos(a)*r,v=d+sin(a)*r
if(stationClear(u,v)||exploring()&&huts.some(b=>abs(u-b.x)<5&&abs(v-b.d-3)<9))continue
let y=height(u,v),s=.047+.21*(.5+.5*cos(j*15+f*8))**3
let roll=.26*sin(j*5+f),pitch=.22*sin(f+j*7)
place(stones,u,y-s*.16,-v,s*1.42,s*.91,s,pitch,a,roll,0x554942)
if(s>.16)place(stones,u,y+s*.32,-v,s*1.24,s*.57,s*.95,pitch,a,roll,0xdde8f7)
if(j%3===0)for(let k=0;k<8;k++){
let dir=k*2.4+f,len=.12+.45*abs(sin(k*13+f*21))
place(stems,u+.146*cos(dir),y+.27*len,-v-.146*sin(dir),.011,len,.011,0,dir,-.47-.44*cos(k+f),k%2?0x71442b:0xaf8952)}
}}
for(let [batch,geo] of [[stones,new T.IcosahedronGeometry(1,1)],[stems,new T.CylinderGeometry(.16,1,1,4)]]){
if(!batch.length){geo.dispose();continue}
if(batch===stones){
let p=geo.attributes.position
for(let n=0;n<p.count;n++){
let x=p.getX(n),y=p.getY(n),z=p.getZ(n),s=1+.096*sin(x*7+z*13)*cos(y*9)
p.setXYZ(n,x*s,y*s,z*s)}
geo.computeVertexNormals()
let normal=geo.attributes.normal,v=new V(),point=new V()
for(let n=0;n<p.count;n++){
v.fromBufferAttribute(normal,n).lerp(point.fromBufferAttribute(p,n).normalize(),.68).normalize()
normal.setXYZ(n,v.x,v.y,v.z)}}
let set=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.94,bumpMap:batch===stones?granite:null,bumpScale:.013}),batch.length)
batch.forEach(([matrix,tint],i)=>{set.setMatrixAt(i,matrix);set.setColorAt(i,color(tint))})
set.castShadow=set.receiveShadow=true;g.add(set)}}

// What stands on a 48 m tile. The same answer feeds the detailed tile and the distant mountain.
function growth(i,j){
let ox=i*48,od=j*48,trees=[],contacts=[],rocks=[]
seed=(Math.imul(i,4573931)^Math.imul(j,8723191)^((index+32)*73841))>>>0
if(exploring()){
for(let d=Math.max(0,Math.ceil(od/7)*7);d<min(1230,od+48);d+=7){
if(stops.some(a=>abs(d-a.d)<15&&a.d>0))continue
for(let r of trailRows[d])for(let side of [-1,1]){
let f=hashLand(d,side*12+r.id)
let x=r.x+side*(r.w+(r.id===12?6.8:3.5)+f*1.53)
if(stationClear(x,d)||huts.some(a=>abs(x-a.x)<7&&d-a.d<14&&d-a.d> -10)||x<ox||x>=ox+48||f<-.48||trailRows[d].some(b=>b.id!==r.id&&abs(x-b.x)<b.w+2))continue
trees.push([x,d,6.1+3.6*hashLand(d,side+31)])}}
}
if(!exploring()&&i===0&&j===0)trees.push([9,17,9],[12,19,5],[10,21,4],[14,26,12])
if(!exploring()&&i===-1&&j===0)trees.push([-8,16,8],[-13,18,12],[-10,21,4],[-11,22,9])
for(let [x,d,h] of trees)contacts.push([x,d,.49+.035*h,h])
for(let k=0;k<(exploring()?72:46);k++){
let x=ox+rand()*48,d=od+rand()*48
if(stationClear(x,d)||exploring()&&huts.some(a=>abs(x-a.x)<7&&d-a.d<14&&d-a.d> -10)||Math.hypot(x,d)<9||!exploring()&&abs(x)<4&&d<50)continue
let rpath=nearest(x,d), margin=rpath?abs(offset(rpath,x,d))-rpath.w:500
if(rpath?.id===12&&margin<5.8||margin<2.4||exploring()&&stops.some(a=>Math.abs(a.d-d)<13&&Math.abs(a.x-x)<19))continue
if(margin<9&&rand()<.83&&wildness(x,d)<.6){
let h=4+rand()*9;trees.push([x,d,h]);contacts.push([x,d,.52+.03*h,h]);continue}
if(exploring()&&wildness(x,d)>.3&&!woods(x,d))continue
let crowd=drift(x+14*index,d+40)+.52*sin(.26*x-.13*d)
if(margin>6&&k<2&&crowd>1.2&&rand()<.65){
let r=1.1+rand()*2.65;rocks.push([x,d,r]);contacts.push([x,d,r*1.21,r*.8]);continue}
if(abs(sin((x+12*sin(d*.027))*.054))<.185||abs(sin(.036*x-.022*d+.7))<.134)continue
if(crowd+rand()*.75<[1.24,2.01,1.54][index])continue
let h=2.2+rand()**1.4*10
trees.push([x,d,h]);contacts.push([x,d,.44+.035*h,h])
}
return {trees,contacts,rocks}}
function patch(i,j){
let g=new T.Group,ox=i*48,od=j*48
g.userData.contacts=[];world.add(g)
let geo=new T.PlaneGeometry(48,48,48,48),a=geo.attributes.position
let grooming=new Float32Array(a.count*2);geo.rotateX(-pi/2);geo.translate(ox+24,0,-od-24)
for(let k=0;k<a.count;k++){
let x=a.getX(k),d=-a.getZ(k);let route=nearest(x,d)
if(route){let v=offset(route,x,d);grooming[2*k]=smooth((route.w+.5-abs(v))/1.4)*smooth((1280-d)/40);grooming[2*k+1]=v}
a.setY(k,height(x,d));geo.attributes.uv.setXY(k,(x+.7*sin(.26*d))/11,d/11)}
geo.setAttribute("groom",new T.BufferAttribute(grooming,2));geo.computeVertexNormals()
let m=new T.Mesh(geo,new T.MeshStandardMaterial({map:powderMap,bumpMap:powderMap,bumpScale:.094,roughness:.69,color:[0xfffaf6,0xffebdf,0xb4c7e5][index]}))
m.material.onBeforeCompile=powderShader;m.receiveShadow=true;g.add(m)
let {trees,contacts,rocks}=growth(i,j);if(exploring()&&country)for(let b of country.houses)if(b.x>=ox&&b.x<ox+48&&b.d>=od&&b.d<od+48)contacts.push([b.x,b.d,b.r,b.h])
g.userData.contacts=contacts
for(let [x,d,r] of rocks)stoneMesh(g,x,d,r)
if(trees.length){
let pine=new T.InstancedMesh(new T.PlaneGeometry(1,1,4,6),new T.MeshBasicMaterial({map:firs,alphaTest:.46,side:T.DoubleSide,color:[0xffffff,0xffca9a,0x92aed7][index]}),trees.length*3)
let variants=new Float32Array(trees.length*3)
function atlasUV(s){
s.vertexShader='attribute float kind;\n'+s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x=(kind+.025+(kind==2.0?.96:kind==3.0?.95:.92)*vMapUv.x+(kind==3.0?.024:0.0))*.25;')}
pine.material.onBeforeCompile=atlasUV
let needles=pine.geometry.attributes.position
for(let i=0;i<needles.count;i++){
let x=needles.getX(i),y=needles.getY(i)
needles.setZ(i,(.48-y)*(.35*sin(x*7+y*6)+.34*cos(x*5-y*4))*(.22+abs(x)))}
pine.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:firs,alphaTest:.47,side:T.DoubleSide})
pine.customDepthMaterial.onBeforeCompile=atlasUV
pine.geometry.setAttribute('kind',new T.InstancedBufferAttribute(variants,1))
let q=new T.Object3D
trees.forEach(([x,d,h],n)=>{
let rot=rand()*pi,light=.68+rand()*.32,species=h<5?3:floor(rand()*3.22)
for(let k=0;k<3;k++){
variants[n*3+k]=species
q.position.set(x,height(x,d)+h*.5-.24,-d);q.rotation.y=rot+k*pi/3;q.scale.set((.38+rand()*.18)*h,h,1);q.updateMatrix()
pine.setMatrixAt(3*n+k,q.matrix);pine.setColorAt(3*n+k,color(0xffffff).multiplyScalar(light))}})
pine.castShadow=true;g.add(pine);g.userData.forest={ox,od,trees,far:pine}
let trunk=new T.InstancedMesh(new T.CylinderGeometry(.058,.198,1,7),new T.MeshStandardMaterial({color:0x463a33,roughness:1,map:timberTex}),trees.length)
for(let i=0;i<trees.length;i++){
let [x,d,h]=trees[i];q.scale.set(.63+h*.044,h*.59,.63+h*.044);q.rotation.y=i*2.341
q.position.set(x,height(x,d)+h*.256,-d);q.updateMatrix();trunk.setMatrixAt(i,q.matrix)}
trunk.receiveShadow=true;g.add(trunk);later(g,()=>understory(g,trees))}
decorate(g,ox,od);tiles.set(i+','+j,g);return g}

// ---- The country at a distance ----
// Three meshes nest inside each other: 48 m tiles up close, 288 m chunks to about a kilometre, and one coarse sheet to the horizon.
// Each coarser one sinks out of the way beneath the finer one, and all share grid lines so the joins close.
const massif=new T.Group();scene.add(massif)
const chunkRoot=new T.Group(),countryRoot=new T.Group();massif.add(chunkRoot,countryRoot)
const nearBox={value:new T.Vector4(1e6,1e6,-1e6,-1e6)},midBox={value:new T.Vector4(1e6,1e6,-1e6,-1e6)}
let massifIndex=-1,sheet=null,farAt=''
const chunks=new Map();let farQueue=[]
const farHeight=(x,d)=>height(clamp(x,-BOUNDS.x,BOUNDS.x),clamp(d,BOUNDS.n,BOUNDS.s))
const groundMats=new Map(),treeMats=new Map()
function groundMat(coarse){
let key=index+(coarse?'c':'m');if(groundMats.has(key))return groundMats.get(key)
let mat=new T.MeshStandardMaterial({color:[0xfffaf6,0xffebdf,0xb4c7e5][index],roughness:.8,map:powderMap})
mat.onBeforeCompile=s=>{
s.uniforms.hole=coarse?midBox:nearBox;s.uniforms.closeUp=nearBox;s.uniforms.rockMap={value:granite}
s.vertexShader='uniform vec4 hole;attribute vec2 cover;varying vec2 tone;varying float steep;varying vec3 far;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
far=position;tone=cover;steep=normal.y;
vec2 q=position.xz*vec2(1.,-1.);
if(q.x>hole.x&&q.y>hole.y&&q.x<hole.z&&q.y<hole.w)transformed.y-=${coarse?'34.':'9.'};`)
s.fragmentShader=`uniform vec4 closeUp;uniform sampler2D rockMap;varying vec2 tone;varying float steep;varying vec3 far;
float pip(vec2 c){vec3 q=fract(vec3(c.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float blot(vec2 v){vec2 c=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(pip(c),pip(c+vec2(1.,0.)),f.x),mix(pip(c+vec2(0.,1.)),pip(c+1.),f.x),f.y);}
`+s.fragmentShader.replace('#include <map_fragment>',`
if(far.x>closeUp.x&&-far.z>closeUp.y&&far.x<closeUp.z&&-far.z<closeUp.w)discard;
vec3 wide=texture2D(map,far.xz*.013).rgb,fine=mix(texture2D(map,far.xz*.071).rgb,vec3(.66),smoothstep(140.,620.,length(vViewPosition)));wide=mix(wide,vec3(.68),.88*smoothstep(260.,1100.,length(vViewPosition)));
vec3 stone=texture2D(rockMap,vec2(far.x+far.z*.6,far.y*1.7)*.021).rgb*texture2D(rockMap,vec2(far.z-far.x*.4,far.y*1.3)*.008).r;
float bare=1.-smoothstep(.54,.74,steep+.34*(wide.r-.62)+.2*(fine.r-.6));
bare*=smoothstep(.40,.64,blot(far.xz*.017)*.62+blot(vec2(far.x+far.z,far.y*2.2)*.043)*.46);
vec3 snowy=vec3(.80,.86,.95)*(.80+.17*wide.r+.13*fine.r);
snowy=mix(snowy,snowy*vec3(.94,.975,1.02),tone.x);
vec3 surface=mix(snowy,stone*2.1+vec3(.075,.085,.105),bare);
float dist=length(vViewPosition),speck=mix(blot(far.xz*.105)*.62+blot(far.zx*.031+7.)*.5,.55,smoothstep(1500.,4200.,dist));
surface=mix(surface,vec3(.075,.105,.15),tone.y*smoothstep(.40,.80,speck)*.82*(1.-bare*.7));
diffuseColor.rgb*=surface;`).replace('#include <opaque_fragment>',POWDER_GLOW+'\n#include <opaque_fragment>')}
groundMats.set(key,mat);return mat}
function treeMat(){
if(treeMats.has(index))return treeMats.get(index)
let mat=new T.MeshBasicMaterial({map:firs,alphaTest:.4,side:T.DoubleSide,color:[0xeef4ff,0xffca9a,0x92aed7][index]})
mat.onBeforeCompile=s=>{s.uniforms.nearBox=nearBox
s.vertexShader='attribute float kind;uniform vec4 nearBox;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv.x=(kind+.025+(kind==2.0?.96:kind==3.0?.95:.92)*vMapUv.x+(kind==3.0?.024:0.0))*.25;').replace('#include <project_vertex>',`#include <project_vertex>
vec2 root=instanceMatrix[3].xz*vec2(1.,-1.);
if(root.x>nearBox.x&&root.y>nearBox.y&&root.x<nearBox.z&&root.y<nearBox.w)gl_Position=vec4(2.,2.,2.,1.);`)}
treeMats.set(index,mat);return mat}
function gridMesh(xs,ds,at,coarse){
let W=xs.length,H=ds.length,pos=new Float32Array(W*H*3),nor=new Float32Array(W*H*3),cover=new Float32Array(W*H*2),idx=[]
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
let k=j*W+i,x=xs[i],d=ds[j],l=at(i-1,j),r=at(i+1,j),b=at(i,j-1),f=at(i,j+1),dx=(xs[min(W-1,i+1)]-xs[max(0,i-1)])||1,dd=(ds[min(H-1,j+1)]-ds[max(0,j-1)])||1
pos[k*3]=x;pos[k*3+1]=at(i,j);pos[k*3+2]=-d
if(!coarse){dx=2*(xs[1]-xs[0]);dd=2*(ds[1]-ds[0])}
let nx=-(r-l)/dx,nz=(f-b)/dd,n=1/Math.hypot(nx,1,nz);nor[k*3]=nx*n;nor[k*3+1]=n;nor[k*3+2]=nz*n
if(i&&j)idx.push(k-W-1,k-W,k,k-W-1,k,k-1)}
let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(W*H*2),2));g.setAttribute('cover',new T.BufferAttribute(cover,2));g.setIndex(idx)
return g}
function buildMassif(){
massif.visible=exploring()
if(!exploring()||massifIndex===index)return
massifIndex=index;farAt='';farQueue=[]
for(let c of chunks.values())dropChunk(c);chunks.clear()
if(sheet){massif.remove(sheet);sheet.geometry.dispose()}
let axis=(lo,hi)=>{let a=[],b=[];for(let v=lo;v<=hi;v+=32)a.push(v);for(let k=1,g=60;k<=30;k++,g=min(270,g*1.16)){b.push((b.at(-1)||0)+g)}return [...b.map(v=>lo-v).reverse(),...a,...b.map(v=>hi+v)]}
let xs=axis(-BOUNDS.x,BOUNDS.x),ds=axis(BOUNDS.n,BOUNDS.s)
let W=xs.length,H=ds.length,h=new Float32Array(W*H)
for(let j=0;j<H;j++)for(let i=0;i<W;i++){let x=xs[i],d=ds[j],o=Math.hypot(max(0,abs(x)-BOUNDS.x),max(0,BOUNDS.n-d,d-BOUNDS.s));h[j*W+i]=farHeight(x,d);if(o){let k=smooth(o/900),n=1-2*bend_(crag(x*.00085+index*5,d*.00085)),m=1-2*bend_(crag(x*.0023,d*.0023+9));h[j*W+i]=h[j*W+i]*(1-k)+k*(-330+index*-40+330*n+150*m*(.6+.4*n)+60*crag(x*.007,d*.007))}}
let g=gridMesh(xs,ds,(i,j)=>h[clamp(j,0,H-1)*W+clamp(i,0,W-1)],true),cover=g.attributes.cover,nor=g.attributes.normal
for(let j=0;j<H;j++)for(let i=0;i<W;i++){let k=j*W+i,x=xs[i],d=ds[j],r=abs(x)<200?nearest(x,d):null
let up=h[k]-valleyFloor(d),green=wildness(x,d)<.5?.55:up<330+110*crag(x*.004,d*.004+3)&&crag(x*.0062+11,d*.0062)<.30&&nor.getY(k)>.66?.85:0
if(green)for(let l of country.lakes)if(Math.hypot((x-l.x)/l.rx,(d-l.d)/l.rd)<1.3)green=0
if(green)for(let t of country.towns)if(Math.hypot(x-t.x,d-t.d)<190)green=0
let on=r?smooth((r.w+9-abs(offset(r,x,d)))/9)*smooth((1280-d)/40):0;cover.setXY(k,on,green*(1-on))}
sheet=new T.Mesh(g,groundMat(true));sheet.frustumCulled=false;massif.add(sheet)
buildCountry();farStream(0,0)}
function dropChunk(c){chunkRoot.remove(c.group);c.group.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose()})}
function* growChunk(ci,cj,c){
let ox=ci*288,od=cj*288,fine=(ci===0||ci===-1)&&cj>=0&&cj<5,step=fine?4:8,n=288/step,S=n+3,h=new Float32Array(S*S)
for(let j=0;j<S;j++){for(let i=0;i<S;i++)h[j*S+i]=height(ox+(i-1)*step,od+(j-1)*step);if(j%(fine?5:10)===9%(fine?5:10))yield}
let xs=[],ds=[];for(let i=0;i<=n;i++){xs.push(ox+i*step);ds.push(od+i*step)}
let g=gridMesh(xs,ds,(i,j)=>h[(j+1)*S+i+1]),cover=g.attributes.cover
if(fine){yield;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){let r=nearest(xs[i],ds[j]);if(r)cover.setX(j*(n+1)+i,smooth((r.w+1.5-abs(offset(r,xs[i],ds[j])))/3)*smooth((1280-ds[j])/40))}}
let m=new T.Mesh(g,groundMat(false));c.group.add(m);c.ready=true;boxDirty=true;yield
let all=[]
for(let i=0;i<6;i++)for(let j=0;j<6;j++){let keep=seed;for(let t of growth(ci*6+i,cj*6+j).trees)all.push(t);seed=keep;if(j%2)yield}
if(!all.length){c.done=true;return}
all.sort((a,b)=>hashLand(floor(a[0]*7),floor(a[1]*7))-hashLand(floor(b[0]*7),floor(b[1]*7)))
let trees=new T.InstancedMesh(new T.PlaneGeometry(1,1),treeMat(),all.length*2),kind=new Float32Array(all.length*2),q=new T.Object3D,tone=new T.Color
for(let k=0;k<all.length;k++){let [x,d,H]=all[k],y=height(x,d),rot=hashLand(floor(x*9),2)*pi,species=H<5?3:floor(1.5+1.49*hashLand(floor(d*9),8)),l=1.02+.2*hashLand(floor(x*5),4)
for(let e=0;e<2;e++){kind[2*k+e]=species;q.position.set(x,y+H*.5-.3,-d);q.rotation.y=rot+e*pi/2;q.scale.set(H*.5,H,1);q.updateMatrix();trees.setMatrixAt(2*k+e,q.matrix);trees.setColorAt(2*k+e,tone.setScalar(l))}
if(k%260===259)yield}
trees.geometry.setAttribute('kind',new T.InstancedBufferAttribute(kind,1));trees.computeBoundingSphere()
c.trees=trees;c.full=all.length*2;c.group.add(trees);c.done=true;boxDirty=true}
let boxDirty=true
function farStream(x,d,urgent){
if(!exploring())return
let i=floor(x/288),j=floor(d/288),key=i+','+j
if(key!==farAt){
farAt=key;boxDirty=true
for(let [k,c] of chunks)if(max(abs(c.i-i),abs(c.j-j))>4){dropChunk(c);chunks.delete(k)}
farQueue=farQueue.filter(q=>chunks.get(q.key)===q.c)
for(let a=i-3;a<=i+3;a++)for(let b=j-3;b<=j+3;b++){
let k=a+','+b;if(chunks.has(k)||a<-9||a>8||b<-5||b>17)continue
let c={i:a,j:b,group:new T.Group};chunks.set(k,c);chunkRoot.add(c.group);farQueue.push({key:k,c,it:growChunk(a,b,c)})}
let far=q=>max(abs(q.c.i-i),abs(q.c.j-j))+(q.c.ready?-.5:0);farQueue.sort((p,q)=>far(p)-far(q))
// Arriving somewhere new, stand on real ground at once.
let here=chunks.get(key);if(here&&!here.ready){let q=farQueue.find(q=>q.c===here);while(q&&!here.ready)q.it.next()}}
if(boxDirty){boxDirty=false
let r=3,ok=(a,b)=>a<-9||a>8||b<-5||b>17||chunks.get(a+','+b)?.ready
for(;r>=0;r--){let full=true;for(let a=i-r;a<=i+r&&full;a++)for(let b=j-r;b<=j+r;b++)if(!ok(a,b)){full=false;break}
if(full)break}
if(r<0)midBox.value.set(1e6,1e6,-1e6,-1e6);else midBox.value.set((i-r)*288+1,(j-r)*288+1,(i+r+1)*288-1,(j+r+1)*288-1)
for(let c of chunks.values()){let q=max(abs(c.i-i),abs(c.j-j));c.group.visible=q<=r;if(c.trees)c.trees.count=q>=3?c.full>>2<<1:c.full}}}
// Villages, ice and summit flags.
function buildCountry(){
clear(countryRoot);let W=country,q=new T.Object3D,parts=[[],[],[],[]];W.houses=[]
for(let [n,t] of W.towns.entries()){
for(let k=0;k<34;k++){let a=k*2.4+n,r=20+21*Math.sqrt(k),x=t.x+cos(a)*r,d=t.d+sin(a)*r*.8,s=.85+.4*abs(hashLand(k,n+5))
let y=height(x,d);if(abs(height(x+5,d)-height(x-5,d))+abs(height(x,d+5)-height(x,d-5))>5)continue
W.houses.push({x,d,y,r:4.6*s,h:8*s,s,turn:round(hashLand(k,n)*2)*pi/2+.3*hashLand(k,9)})}}
let roof=new T.BufferGeometry(),v=[[-.6,0,-.6],[.6,0,-.6],[0,.62,-.6],[-.6,0,.6],[.6,0,.6],[0,.62,.6]],f=[[0,2,1],[3,4,5],[0,3,5],[0,5,2],[1,2,5],[1,5,4],[0,1,4],[0,4,3]]
roof.setAttribute('position',new T.Float32BufferAttribute(f.flatMap(t=>t.flatMap(i=>v[i])),3));roof.computeVertexNormals()
let n=W.houses.length,make=(g,m,c)=>{let o=new T.InstancedMesh(g,m,c);o.castShadow=o.receiveShadow=!m.isMeshBasicMaterial;countryRoot.add(o);return o}
let walls=make(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({map:timberTex,roughness:.85}),n),tops=make(roof,new T.MeshStandardMaterial({color:0xf3f7ff,roughness:.8}),n),lights=make(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffc36e}),n*4)
let base=make(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({map:granite,roughness:.9}),n),tint=new T.Color
W.houses.forEach((b,i)=>{let at=(o,j,x,y,z,w,h,l)=>{let c=cos(b.turn),s=sin(b.turn);q.position.set(b.x+x*c+z*s,b.y+y,-b.d-x*s+z*c);q.rotation.set(0,b.turn,0);q.scale.set(w,h,l);q.updateMatrix();o.setMatrixAt(j,q.matrix)}
let s=b.s;at(base,i,0,.5*s,0,7.2*s,3.4*s,7.8*s);at(walls,i,0,4*s,0,6.8*s,4*s,7.4*s);at(tops,i,0,5.9*s,0,8*s,5.6*s,8.6*s);walls.setColorAt(i,tint.set([0xc98f63,0xa9714b,0xd8b48a,0x8d6248][i%4]))
for(let k=0;k<4;k++)at(lights,i*4+k,(k%2?1.7:-1.7)*s,4.1*s,(k<2?3.73:-3.73)*s,1.3*s,1.25*s,.12)})
for(let t of W.towns){let g=group(countryRoot,t.x,height(t.x,t.d),-t.d);mesh(g,new T.BoxGeometry(5,17,5),0xe9e1d2,0,7.5,0).castShadow=true;let c=mesh(g,new T.ConeGeometry(4.6,11,4),0x33424f,0,21.4,0);c.rotation.y=pi/4;mesh(g,new T.BoxGeometry(5.2,2,2),0xffc36e,0,12,0,true);W.houses.push({x:t.x,d:t.d,r:4,h:26,church:true})}
for(let l of W.lakes){let m=mesh(countryRoot,new T.CircleGeometry(1,96).rotateX(-pi/2),[0xa9cfe6,0xd9b5b4,0x5f86b4][index],l.x,l.y+.10,-l.d);m.scale.set(l.rx*1.075,1,l.rd*1.075);let mat=m.material;mat.map=powderMap;mat.roughness=.16;mat.metalness=.12;mat.polygonOffset=true;mat.polygonOffsetFactor=-4;mat.polygonOffsetUnits=-30;m.receiveShadow=true
let uv=m.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*l.rx/34,uv.getY(i)*l.rd/12)}
for(let p of W.peaks){p.y=height(p.x,p.d);let g=group(countryRoot,p.x,p.y,-p.d)
pipe(g,0x1d2832,[0,-1,0],[0,8.5,0],.07,.05,10);let flag=panelMesh(g,0xff6a2b,12,4,(u,v)=>[u*2.9,6.9+v*1.5-.12*u,.24*sin(u*7)*u]);flag.material.roughness=.7
for(let i=0;i<6;i++){let s=mesh(g,new T.IcosahedronGeometry(1,0),0x59636f,.5*cos(i*1.1)*(1-i*.13),-.1+i*.26,.5*sin(i*1.1)*(1-i*.13));s.scale.set(.6-.06*i,.26,.5-.05*i);s.rotation.y=i}}}
// Places in the wider range, for the log and the trail name.
const places=()=>save['places'+index]??=[]
function roam(p){
if(!country||p.t<(p.nextRoam||0))return
p.nextRoam=p.t+.2
let visit=(o,list,kind)=>{let log=places();if(log.includes(o.name))return;log.push(o.name);milestone(o.name+(kind?'  ·  '+list.filter(a=>log.includes(a.name)).length+' / '+list.length+' '+kind:''))}
for(let a of country.peaks)if(Math.hypot(p.x-a.x,p.d-a.d)<130&&p.y<a.y+170)visit(a,country.peaks,'summits')
for(let a of country.towns)if(Math.hypot(p.x-a.x,p.d-a.d)<190&&p.y<a.y+90)visit(a,country.towns,'villages')
for(let a of country.lakes)if(Math.hypot((p.x-a.x)/a.rx,(p.d-a.d)/a.rd)<1&&p.y<a.y+60)visit(a,country.lakes,'')}
function dropPeak(o){
start();if(!flight(P.sport)){P.sport=ground}
let a=fallLine(o.x,o.d,0);P.x=o.x+sin(a)*9;P.d=o.d+cos(a)*9;settleAt(a,5);say(o.name+'  ·  '+altitude(P.y).toLocaleString()+' m',2)}
function dropTown(o){start();P.x=o.x+150;P.d=o.d-150;settleAt(fallLine(P.x,P.d,-.8),4);say(o.name,1.8)}
function settleAt(yaw,v){queueMicrotask(()=>P&&setMark(P,v));P.y=height(P.x,P.d);P.yaw=P.line=yaw;P.v=v;P.slip=0;rig.camera=yaw;farStream(P.x,P.d);stream(P.x,P.d)}
// Which way the snow falls. Straight down the page on the resort runs.
function fallLine(x,d,yaw){
let w=exploring()?wildness(x,d):0;if(w<=0)return 0
let gx=-(height(x+7,d)-height(x-7,d))/14,gd=(height(x,d-7)-height(x,d+7))/14
if(w>.9&&Math.hypot(gx,gd)<.07)return yaw
return Math.atan2(gx*w,gd*w+.3*(1-w))}
function faceDown(p,limit){
let line=p.line=fallLine(p.x,p.d,p.yaw),q=wrapAngle(p.yaw-line);p.yaw+=clamp(q,-limit,limit)-q;return q}
// Names on the horizon.
let horizon=[]
function drawHorizon(p){
let on=exploring()&&mode==='ride'&&!immersive&&!inside&&!liftTrip&&!glass&&country&&(p.soar||wildness(p.x,p.d)>.5),el=$('horizon');el.hidden=!on;if(!on)return
if(horizon.index!==index){horizon=[...country.peaks.map(o=>({...o,up:14})),...country.towns.map(o=>({...o,up:34,low:true}))];horizon.index=index;el.innerHTML=horizon.map(o=>'<div><b>'+o.name+'</b><span></span></div>').join('');horizon.forEach((o,i)=>o.el=el.children[i])}
let used=[]
horizon.map((o,i)=>[Math.hypot(o.x-p.x,o.d-p.d),o,i]).sort((a,b)=>a[0]-b[0]).forEach(([r,o,i])=>{
if(p.t>=(o.next||0)||o.next>p.t+2){o.next=p.t+.4+i*.03;let y=o.y+o.up,clear_=r>230&&r<(o.low?2300:5200)
for(let k=1;k<14&&clear_;k++){let u=k/14;if(height(cam.position.x+(o.x-cam.position.x)*u,-cam.position.z+(o.d+cam.position.z)*u)>cam.position.y+(y-cam.position.y)*u)clear_=false}
o.seen=clear_;o.el.lastChild.textContent=(r/1000).toFixed(1)+' km'}
pin.set(o.x,o.y+o.up,-o.d).project(cam);let x=(pin.x*.5+.5)*innerWidth,y=(.5-pin.y*.5)*innerHeight,ok=o.seen&&r>230&&pin.z<1&&!(x>innerWidth-230&&y<235)&&!(x<300&&y<150)&&x>40&&x<innerWidth-40&&y>70&&y<innerHeight*.72&&used.length<5&&!used.some(([a,b])=>abs(a-x)<150&&abs(b-y)<42)&&!(abs(x-innerWidth/2)<90&&y>innerHeight*.42)
if(ok)used.push([x,y]);o.el.style.opacity=ok?1:0;if(ok)o.el.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)'})}
// Where the detailed tiles already stand, the far copy steps aside.
function fitNearBox(x,d){
let i=floor(x/48),j=floor(d/48),r=4
while(r>1){let full=true
for(let a=i-r;a<=i+r&&full;a++)for(let b=j-r;b<=j+r;b++)if(!tiles.has(a+','+b)){full=false;break}
if(full)break;r--}
nearBox.value.set((i-r)*48+1,(j-r)*48+1,(i+r+1)*48-1,(j+r+1)*48-1)}
// Terrain ahead is built a slice at a time. A jump to a new place still builds everything at once.
let tileQueue=[],detailQueue=[],deferring=false
const later=(g,job)=>deferring?detailQueue.push([g,job]):job()
const attached=o=>{while(o&&o!==world)o=o.parent;return !!o}
function deferredPatch(a,b){
if(tiles.has(a+','+b))return
deferring=true;try{patch(a,b)}finally{deferring=false}}
function pump(budget){
let begin=performance.now()
do{
if(detailQueue.length){let [g,job]=detailQueue[0];if(!attached(g)||!job())detailQueue.shift()}
else if(tileQueue.length)deferredPatch(...tileQueue.shift())
else if(farQueue.length){let q=farQueue[0];if(chunks.get(q.key)!==q.c||q.it.next().done)farQueue.shift()}
else return
}while(performance.now()-begin<budget)}
function stream(x,d){
let i=floor(x/48),j=floor(d/48)
for(let [key,t] of tiles){
let [a,b]=key.split(',').map(Number)
if(abs(a-i)>4||abs(b-j)>4){clear(t);world.remove(t);tiles.delete(key)}
}
let missing=[]
for(let a=i-4;a<=i+4;a++)for(let b=j-4;b<=j+4;b++)if(!tiles.has(a+','+b))missing.push([a,b])
let far=([a,b])=>max(abs(a-i),abs(b-j)),hx=P?sin(P.yaw):0,hd=P?cos(P.yaw):1,rank=t=>far(t)-.7*((t[0]-i)*hx+(t[1]-j)*hd)
if(missing.length>27&&!exploring()){detailQueue=[];tileQueue=[];for(let [a,b] of missing)patch(a,b)}
else{if(missing.length>27)detailQueue=[]

let must=aloft(P)?1:2;for(let [a,b] of missing)if(far([a,b])<must)patch(a,b)
tileQueue=missing.filter(p=>far(p)>=must).sort((p,q)=>rank(p)-rank(q))}
forestDetail(x,d)}
const FOG=.00017
function course(){tileQueue=[];detailQueue=[];movingLifts=[];sky.rotation.y=0;tiles.clear();network();trailBuilt=exploring()

C=courses[index];clear(world);panorama();seed=98+index;items=[];ramps=[];total=0;scene.fog=new T.FogExp2(mix(C[6],C[7],.36),.0078)
if(free){if(exploring())layCableways();scene.fog=new T.FogExp2(mix(C[8],C[7],index===2?.8:.51),FOG);stream(0,0);buildMassif();updateMenu();return}
buildMassif()
for(let start=-24;start<C[2]+160;start+=60){
for(let d=start;d<start+60;d+=3){
for(let side of [-1,1]){
let border=width(d),x=center(d)+side*(border+rand()*14)
if(rand()<.62+.35*sin(d*.035+side*1.7))pine(x,d,4+rand()*10)
if(rand()<.29)pine(center(d)+side*(border+rand()*2),d,2+rand()*5)
if(rand()<.17)rock(center(d)+side*(border+.5+rand()*2),d,.75+rand()*2.5)
}}
plant(start);snowChunk(start);if(pos.length){let m=batch(world);m.userData.chunk=start;m.castShadow=true}}
for(let d=45,i=0;d<C[2]-22;d+=index===1?49:42+round(8*sin(1.5*i))-index*3,i++){
let x=center(d)+sin(i*1.93)*(4+index),w=5.2-index*.73
if(!free){items.push({type:'gate',x,d,w});total++;for(let s of [-1,1])flag(x+w*s,d,s)}
if(d+38>C[2])continue
let D=d+19,X=center(D)+sin(i*2.74)*(3+index)
if(i%6===3||index===1&&i%6===1){
items.push({type:'rail',d:D-5,x:X,w:1.55})
pipe(world,0x273745,at(X,D-5,.65),at(X,D+6,.65),.19)
pipe(world,0xf3622a,at(X,D-5,.808),at(X,D+6,.808),.059)
for(let a of [-4,0,5])pipe(world,0x243044,at(X,D+a),at(X,D+a,.65),.11)
}else if(index===1||i%3===0||i%6===5)kicker(X,D)
for(let j=0;j<=index;j++){
let f=d+10+j*9,a=center(f)+(j%2?-1:1)*(i%2?-1:1)*(8.4+rand()*3)
if(abs(a-X)<5||index===0&&i%2===0)continue
let tree=rand()<.7;items.push({type:'hazard',x:a,d:f,w:tree?1:1.5});if(tree)pine(a,f,4+rand()*3);else rock(a,f,1.4)}
}
let D=C[2],x=center(D)
for(let s of [-14,14])pipe(world,0x17293f,at(x+s,D,-2),at(x+s,D,6),.16)
for(let j=0;j<40;j++)for(let k=0;k<2;k++){let a=x-14+j*.7,b=a+.7,y=height(x,D)+5+k*.7;quad([a,y,-D],[b,y,-D],[b,y+.7,-D],[a,y+.7,-D],(j+k)%2?0x162333:0xf4f7f9)}
plant(undefined);batch(world).castShadow=true
updateMenu()
}

let boardRig,arms=[],legs=[],head,torso,pelvis,rig={}
const paints=[0xff5721,0xe8e0ce,0x229d99,0xba2c29,0x3d6e46,0xffae18,0x3269db],ink=0x121924,dark=0x414b54
function group(parent,x=0,y=0,z=0){let g=new T.Group;parent.add(g);g.position.set(x,y,z);return g}
function cable(p,c,pts,w){
let path=new T.CatmullRomCurve3(pts.map(x=>new V(...x)))
return mesh(p,new T.TubeGeometry(path,24,w,6,false),c)}
function weave(o,amount=.035){
let m=o.material;m.color.multiplyScalar(1.48);m.map=textile;m.bumpMap=textile;m.bumpScale=amount*.34;m.roughness=.78
m.onBeforeCompile=sh=>{
sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*.78,.39);`).replace('#include <opaque_fragment>',`float nap=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
outgoingLight+=diffuseColor.rgb*(.045+.105*max(0.,dot(normal,normalize(vec3(-.65,.66,.38)))));outgoingLight+=nap*(vec3(.048,.061,.079)+.22*diffuseColor.rgb);
vec3 ray=normalize(mat3(viewMatrix)*vec3(-.36,.37,-1.));
float fiber=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.7);
outgoingLight+=vec3(1.,.68,.39)*fiber*max(0.,dot(normal,ray)+.26)*.87;
#include <opaque_fragment>`)}
return o}
function shell(p,c,xx,yy,zz,w,h,d,expo=.63){
let g=new T.SphereGeometry(1,32,19),a=g.attributes.position
let f=v=>Math.sign(v)*abs(v)**expo
for(let j=0;j<a.count;j++)a.setXYZ(j,f(a.getX(j))*w,f(a.getY(j))*h,f(a.getZ(j))*d)
g.computeVertexNormals()
return weave(mesh(p,g,c,xx,yy,zz))}
// Alpine equipment. Dimensions are metres in the animated joint's local frame.
let deckStyle=save.deckStyle??0,glassTone=save.glassTone??0
const graphics=new Map(),slate=0x273237,carbon=0x161e25,stone=0xe6dfc8,safety=0xff6021
function printMap(key,w,h,draw){
if(graphics.has(key))return graphics.get(key)
let cv=document.createElement('canvas')
if(!cv.getContext)return null
cv.width=w;cv.height=h
draw(cv.getContext('2d'),w,h)
let t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;graphics.set(key,t);return t}
function mark(c,x,y,size,col){
c.save();c.translate(x,y);c.scale(size/60,size/60);c.fillStyle=col
for(let a of [[[0,31],[21,1],[27,10],[12,31]],[[18,31],[38,0],[60,31],[46,31],[38,19],[30,31]]]){
c.beginPath();for(let p of a)c.lineTo(...p);c.closePath();c.fill()}
c.restore()}
function crest(p,w,x,y,z,angle=0,tag='FROSTLINE',col='#fff6db'){
let o=mesh(p,new T.PlaneGeometry(w,w*.6),0xffffff,x,y,z)
o.rotation.y=angle
let m=o.material
m.map=printMap(tag+col,320,192,(g)=>{
mark(g,74,15,172,col);g.font='900 44px Arial';g.textAlign='center';g.fillStyle=col;g.fillText(tag,160,160,306)})
m.alphaTest=.43;m.roughness=.72;return o}
function roundPart(p,c,x,y,z,w,h,d,r=.005){
let g=new T.BoxGeometry(w,h,d,3,3,3),a=g.attributes.position,n=g.attributes.normal
r=min(w*.49,h*.49,d*.49,r)
let u=new V(),k=new V()
for(let i=0;i<a.count;i++){
u.fromBufferAttribute(a,i)
k.set(clamp(u.x,-w/2+r,w/2-r),clamp(u.y,-h/2+r,h/2-r),clamp(u.z,-d/2+r,d/2-r))
u.sub(k).normalize();n.setXYZ(i,u.x,u.y,u.z);u.multiplyScalar(r).add(k);a.setXYZ(i,u.x,u.y,u.z)}
return mesh(p,g,c,x,y,z)}
function panelMesh(parent,c,cols,rows,point,map){
let pos=[],uv=[],idx=[],g=new T.BufferGeometry()
for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
let u=i/cols,v=j/rows,k=j*(cols+1)+i
pos.push(...point(u,v));uv.push(u,v)
if(j&&i)idx.push(k-cols-2,k-cols-1,k,k,k-1,k-cols-2)}
g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
let m=mesh(parent,g,c);m.material.map=map||null;m.material.side=T.DoubleSide
return m}
// Batch rigid components per bone. Keep maps, articulated transforms and optical materials independent.
function fuse(p){
for(let q of [...p.children])if(q.isGroup||q.isBone)fuse(q)
let parts=p.children.filter(o=>o.isMesh&&!o.material.map&&!o.material.transparent&&!o.material.isShaderMaterial&&!o.material.userData.keep&&o.material.side===T.FrontSide&&!o.isSkinnedMesh&&!o.userData.solid)
if(parts.length<2)return
let pos=[],nor=[],idx=[],rgb=[],g=new T.BufferGeometry(),v=new V()
for(let o of parts){
o.updateMatrix()
let geo=o.geometry,a=geo.attributes.position,n=geo.attributes.normal,base=pos.length/3,transform=new T.Matrix3().getNormalMatrix(o.matrix)
for(let i=0;i<a.count;i++){
v.fromBufferAttribute(a,i).applyMatrix4(o.matrix);pos.push(v.x,v.y,v.z)
v.fromBufferAttribute(n,i).applyMatrix3(transform).normalize();nor.push(v.x,v.y,v.z)
let col=o.material.color;rgb.push(col.r,col.g,col.b)}
if(geo.index)for(let k of geo.index.array)idx.push(base+k)
else for(let i=0;i<a.count;i++)idx.push(base+i)
p.remove(o);geo.dispose();o.material.dispose()}
for(let [name,buf] of [['position',pos],['normal',nor],['color',rgb]])g.setAttribute(name,new T.Float32BufferAttribute(buf,3))
g.setIndex(idx);let o=mesh(p,g,0xffffff);o.material.vertexColors=true;o.material.roughness=.51;o.castShadow=o.receiveShadow=true}
function graphicDeck(n,base){
return printMap('deck'+n+base,2048,384,(c,w,h)=>{
let [dark,light,flash,title]=[['#11272c','#f6ebcf','#fc5c20','RIDGELINE'],['#102936','#b4e2e1','#269ba6','DRIFT'],['#301621','#f6cd92','#d23223','REDLINE'],['#18212a','#ebe5cd','#d29a44','SUMMIT']][n]
c.fillStyle=dark;c.fillRect(0,0,w,h)
function land(x,y,r,col){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=col;c.fill()}
land(1746,118,166,flash)
for(let k=0;k<5;k++){
c.beginPath();c.moveTo(0,h)
for(let x=0;x<=w;x+=2){
let q=x+537*k
let y=101+55*k-37*sin(.011*q)-28*cos(q*.023)-12*sin(q*.048)-7*sin(q*.106)-4*sin(q*.246)-3*sin(q*.36)
c.lineTo(x,y)}
c.lineTo(w,h);c.fillStyle=[light,flash,dark,flash,dark][k];c.fill()}
c.fillStyle=light;c.beginPath();c.moveTo(0,0);c.lineTo(604,0);c.lineTo(330,h);c.lineTo(0,h);c.fill()
mark(c,97,139,182,dark)
c.fillStyle=dark;c.beginPath();c.moveTo(666,0);c.lineTo(1614,0);c.lineTo(1350,h);c.lineTo(396,h);c.fill()
c.lineWidth=1.5;c.strokeStyle=light+'46'
for(let j=0;j<26;j++){
c.beginPath();for(let i=0;i<230;i++){let t=i*.028,r=j*7+84+15*sin(4*t+j*.14)+9*cos(7*t)
c.lineTo(509+cos(t)*r,118+sin(t)*r*.68)}c.stroke()}
c.save();c.transform(1,0,-.1,1,15,0);c.textAlign='center';c.fillStyle=light
c.font=base?'220px Impact,Arial Black':'130px Impact,Arial Black';c.fillText(base?'FROSTLINE':title,1024,base?275:232,base?1010:555)
if(!base){c.font='bold 27px Menlo,monospace';c.fillStyle=flash;c.fillText('F L   /   1 6 6   W',1024,290)}
c.restore()
for(let i=0;i<5000;i++){c.fillStyle=i%2?'#fff6de22':'#15141733';c.fillRect((i*307.322)%w,((i*i*3.2147)%h),1+6*sin(i),.82)}
for(let j=0;j<2;j++){c.fillStyle=light;c.fillRect(0,j?(h-6):3,w,2)}
})}
function deck(p,n,display=false){
let edge=(u,v,dh=0)=>{
let x=u*2-1,k=max(0,(abs(x)-.806)/.194)
return [.83*x,.034+.083*k*k+dh,(1-2*v)*(.128+.025*x*x)*Math.sqrt(max(.00001,1-k**2.35))]}
for(let flip of [0,1]){
let face=panelMesh(p,0xffffff,100,1,(u,v)=>edge(u,flip?1-v:v,-flip*.017),graphicDeck(n,flip));face.material.roughness=.32}
for(let side of [0,1]){
panelMesh(p,n===0?safety:stone,100,1,(u,v)=>edge(u,side,-.017*v))
if(!display)panelMesh(p,0xc8d0d2,100,1,(u,v)=>edge(u,side,-.014-v*.005)).material.roughness=.22}
}
function footKit(b,boot,s,n){
let strap=[0xe2d4b7,0x6398a1,0xd44623,0xaeb6ad][n]
roundPart(b,carbon,0,.05,-.021,.183,.024,.322,.012)
roundPart(b,slate,0,.066,-.028,.161,.012,.29)
for(let side of [-1,1]){
cable(b,carbon,[[side*.091,.055,-.139],[side*.091,.067,.07],[side*.068,.14,.14],[0,.16,.16]],.012)
pipe(b,0xbbc6bf,[side*.098,.095,.074],[side*.105,.095,.074],.012)
roundPart(b,strap,side*.087,.066,-.087,.017,.027,.13)}
let spine=roundPart(b,carbon,0,.163,.149,.156,.21,.029,.014);spine.rotation.x=.095
for(let side of [-1,1]){
let plate=roundPart(b,strap,side*.052,.178,.17,.025,.182,.016);plate.rotation.z=-side*.19;plate.rotation.x=.074}
roundPart(b,slate,0,.189,.176,.066,.099,.016)
crest(b,.054,0,.194,.186,0,'FL')
for(let j of [-1,1]){
let z=j===-1?-.126:-.032,h=j===-1?.162:.218
let band=panelMesh(b,strap,16,4,(u,v)=>[.103*cos(pi*u),.08+(h-.08)*sin(pi*u)+v*.022,z+.058*(v-.5)])
band.material.roughness=.5
roundPart(b,carbon,s*.103,h-.037,z,.025,.038,.067)
roundPart(b,0xb7bfbb,s*.116,h-.035,z,.009,.012,.054)}
if(!boot)return
roundPart(boot,0x11171a,0,.061,-.027,.167,.037,.32,.018)
for(let j=0;j<9;j++)roundPart(boot,slate,0,.043,.11-.034*j,.154,.017,.024,.006)
roundPart(boot,0x636456,0,.084,-.027,.169,.02,.317)
roundPart(boot,ink,0,.117,-.035,.164,.075,.304,.037)
shell(boot,0x273033,0,.182,.02,.084,.118,.114,.71)
roundPart(boot,carbon,0,.112,-.151,.161,.052,.086,.022)
roundPart(boot,0x2a3335,0,.152,.121,.142,.132,.026,.013)
for(let j=0;j<4;j++)for(let f of [-1,1])pipe(boot,0x9d988a,[-.05*f,.154+j*.022,-.118+j*.009],[.05*f,.176+j*.022,-.108+j*.009],.0035)
for(let i of [-1,1]){
pipe(boot,ink,[.08*i,.171,-.036],[.095*i,.171,-.036],.027)
pipe(boot,0xa7adb2,[.095*i,.171,-.036],[.098*i,.171,-.036],.017)}
}

function pack(p,c){
let bag=group(p,0,.252,.108);bag.scale.set(.86,.90,.86)
shell(bag,0x161f25,0,0,.031,.164,.242,.076,.66)
shell(bag,0x485b5c,0,.008,.086,.146,.216,.074,.65)
shell(bag,0x293539,0,-.05,.138,.124,.146,.047,.71)
shell(bag,0x495555,0,.125,.129,.131,.079,.042,.68)
roundPart(bag,carbon,0,.122,.171,.138,.076,.012)
crest(bag,.101,0,.122,.178,0,'FROSTLINE')
for(let side of [-1,1]){
let s=side
cable(bag,0x111c20,[[0,.223,.066],[s*.117,.2,.068],[s*.158,.105,.062],[s*.154,-.136,.06],[s*.111,-.206,.055]],.0055)
cable(bag,0x7f8f81,[[0,.209,.12],[s*.107,.183,.129],[s*.137,.095,.12],[s*.136,-.115,.116],[s*.091,-.187,.127]],.0037)
shell(bag,0x222b30,s*.137,-.079,.049,.038,.099,.066,.59)
for(let f of [1,-1]){
let y=f>0?.075:-.121
roundPart(bag,ink,s*.082,y,.174,.031,.047,.015)
roundPart(bag,0x707c75,s*.082,y,.183,.024,.037,.009)
roundPart(bag,ink,s*.082,y,.189,.017,.027,.006)
roundPart(bag,carbon,s*.132,y,.135,.112,.028,.017).rotation.y=s*.84
}
for(let i=0;i<3;i++)cable(bag,0xbac0ab,[[.083*s,.064-i*.064,.182],[0,.03-i*.064,.192],[-s*.083,.002-i*.064,.182]],.0024)
roundPart(bag,safety,s*.135,.061,.142,.009,.055,.012).rotation.z=.18*s
}
cable(bag,0xe55f2b,[[-.044,.204,.025],[-.041,.239,.041],[.038,.239,.041],[.044,.2,.025]],.007)}
const lensMaterial=()=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:{coating:{value:glassTone},dusk:{value:0}},
vertexShader:`varying vec3 incidence,surface;varying vec2 lensUV;
void main(){vec4 world=modelMatrix*vec4(position,1.);incidence=world.xyz-cameraPosition;surface=mat3(modelMatrix)*normal;lensUV=uv;
gl_Position=projectionMatrix*viewMatrix*world;}`,
fragmentShader:`varying vec3 incidence,surface;varying vec2 lensUV;
uniform float coating;uniform float dusk;
${weatherNoise}
void main(){
vec3 n=normalize(surface),r=reflect(normalize(incidence),n);
float x=atan(r.x,r.z),y=r.y,f=abs(dot(normalize(incidence),n));
float h=.095+.09*sin(x*8.)+.12*sin(x*3.)+.20*(billow(vec2(x*14.,4.))-.45);
float field=smoothstep(h-.014,h+.014,y);
vec3 sky=mix(vec3(1.05,.73,.34),vec3(.075,.22,.47),smoothstep(.0,.8,y));
vec3 ground=mix(vec3(.9,.96,1.),vec3(.052,.064,.09),smoothstep(-.64,h,y));
ground+=smoothstep(.17,.29,billow(vec2(17.*x,y*4.))*max(0.,y+.46))*.45;
vec3 env=mix(ground,sky,field);
vec3 a=coating<.5?vec3(1.,.28,.045):coating<1.5?vec3(.04,.67,1.):vec3(.82,.87,.89);
vec3 b=coating<.5?vec3(.39,.012,.17):coating<1.5?vec3(.018,.056,.27):vec3(.09,.12,.14);
vec3 col=env*mix(b,a,.12+.88*pow(f,1.25))*1.34;
col+=vec3(1.,.8,.46)*pow(max(0.,dot(r,normalize(vec3(.51,.26,.72)))),54.)*1.9;
col+=vec3(.38,.5,.68)*pow(1.-f,4.);
col+=vec3(.63,.55,.38)*smoothstep(.92,.99,lensUV.y);
col=mix(col,col*vec3(.26,.52,.85)+.026*vec3(.14,.74,1.)*(1.+sin(18.*x+11.*y))*field,dusk);
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`})

// Four riders. Each is a face, hair and headwear under whichever outfit is worn.
const riders=[
{name:'Kai',skin:0xcb9f88,hair:0x3b2a20,head:0,beard:.55},
{name:'Mara',skin:0xe0b9a6,hair:0x8a4a26,head:1,tail:true},
{name:'Idris',skin:0x6c4a3a,hair:0x15100e,head:1,beard:.9},
{name:'Yuna',skin:0xd8b19b,hair:0x17151a,head:0,tail:true}]
let who=min(save.who??0,riders.length-1)
// jacket, contrast, trousers, headwear, trim
const palettes=[
[0xff5721,0x1d3348,0xcdbf9f,0xf1ede2,0xffc23d],
[0xe8e0ce,0x2f5f78,0x3a4653,0xe0562c,0xff6a2b],
[0x229d99,0xefe3c8,0x24384a,0xffb52e,0xffb52e],
[0xba2c29,0x20242e,0x7b8089,0x20242e,0xf1ede2],
[0x3d6e46,0xd6bf8a,0x7a5c3d,0x2f4a36,0xff8a3c],
[0xffae18,0x23344d,0x3a6796,0xf6f2e6,0xffffff],
[0x3269db,0xeef2f8,0xd9d1c0,0x2450b4,0xff6a2b]]
function hairOf(h,r){
let sheet=panelMesh(h,r.hair,44,12,(u,v)=>{let a=pi*(-.12+1.24*u),f=v*(r.tail?.112:.066),k=1+.016*sin(a*31)*v+.02*sin(a*13)
return [.099*cos(a)*k*(1-.16*v),-.005-f+.006*sin(a*17)*v,.012+.122*sin(a)*k*(1-.12*v)]})
sheet.material.roughness=.62
if(r.tail){let pts=[[0,-.05,.125],[.012,-.11,.168],[.03,-.2,.185],[.045,-.30,.165],[.05,-.36,.15]]
for(let j=0;j<4;j++)cable(h,r.hair,pts.map(([x,y,z],i)=>[x+.016*cos(j*1.6+i*1.5)*(1-i*.17),y,z+.016*sin(j*1.6+i*1.5)*(1-i*.17)]),.017)
let tie=mesh(h,new T.TorusGeometry(.024,.008,8,20),safety,.008,-.095,.16);tie.rotation.x=.9}}
function goggles(h,k){
let lensAt=(u,v,q0)=>{
let t=(u-.5)*2,a=t*1.24,q=abs(t),w=Math.sqrt(max(.0001,1-q**9))
return [.123*q0*sin(a),-.008+.012*q*q+(v-.5)*.094*w*q0+.036*Math.exp(-t*t*34)*(1-v)**1.4,-.028-(.116+.011*sin(v*pi))*cos(a)*q0]}
let seal=panelMesh(h,0x0d141b,52,14,(u,v)=>{let a=lensAt(u,v,1.012);a[2]+=.012;return a})
let back=panelMesh(h,0x11181f,40,3,(u,v)=>{let t=(u-.5)*2,a=lensAt(u,v<.5?0:1,1.03);let d=v<.34?0:v>.67?0:1;return [a[0]*(1-.05*d),a[1],a[2]+.02]})
let rim=[]
for(let j=0;j<=48;j++)rim.push(lensAt(j/48,0,1.035))
for(let j=48;j>=0;j--)rim.push(lensAt(j/48,1,1.035))
cable(h,ink,rim,.0052)
let visor=panelMesh(h,0xffffff,64,16,(u,v)=>{let m=lensAt(u,v,1);m[2]-=.006;m[0]*=1.012;return m})
visor.material=lensMaterial()
visor.onBeforeRender=()=>{visor.material.uniforms.dusk.value=index===2?.88:0}
// Printed strap round the back of whatever is worn.
let map=printMap('strap'+k.trim,1024,64,(c,w,H)=>{c.fillStyle='#141c25';c.fillRect(0,0,w,H);c.fillStyle='#'+color(k.trim).getHexString();c.fillRect(0,7,w,5);c.fillRect(0,H-12,w,5)
c.fillStyle='#fff';c.font='700 34px Barlow,Arial';for(let x=40;x<w;x+=250)c.fillText('FROSTLINE',x,44)})
panelMesh(h,0xffffff,48,3,(u,v)=>{let a=-.16+u*(pi+.32);return [k.r*cos(a),.004+(v-.5)*.042+.008*sin(a),k.z+k.b*sin(a)]},map).material.roughness=.7}
function helmetOf(h,k){
let form=(u,v,o=0)=>{let a=2*pi*u,f=(1-v)*(1.66+.30*sin(a)),ridge=1+.018*cos(4*a)+.012*smooth(cos(a*2)*3)*sin(f)
return [(.119+o)*sin(f)*ridge*cos(a),.018+(.132+o)*cos(f),.008+(.139+o)*sin(f)*ridge*sin(a)]}
let cap=panelMesh(h,k.cap,72,26,(u,v)=>form(u,v));cap.material.roughness=.32;cap.userData.polished=true
let stripe=panelMesh(h,k.trim,10,30,(u,v)=>{let f=-1.18+v*2.7,x=(u-.5)*.052;return [x,.018+.1345*cos(f)*Math.sqrt(1-(x/.12)**2),.008+.1415*sin(f)]});stripe.material.roughness=.36;stripe.userData.polished=true
let edge=[];for(let i=0;i<=44;i++)edge.push(form(i/44,0,.001))
cable(h,0x161d25,edge,.0062)
for(let s of [-1,1]){
shell(h,0x1a232c,s*.101,-.042,.017,.021,.054,.045,.76)
pipe(h,k.trim,[s*.118,-.04,.017],[s*.124,-.04,.017],.015,.013,18)
for(let j=0;j<3;j++){let v=roundPart(h,0x0d1318,s*(.042+j*.021),.143-.013*j-.004*j*j,-.022+j*.022,.010,.012,.05,.005);v.rotation.z=-s*(.36+.2*j)}
cable(h,0x161d25,[[s*.103,-.07,.03],[s*.082,-.128,-.004],[s*.03,-.166,-.052]],.0042)}
roundPart(h,0x161d25,0,-.166,-.056,.046,.012,.018)
roundPart(h,0x0e151c,0,.02,.150,.05,.034,.014)
// Action camera on the crown.
roundPart(h,0x1a2028,0,.153,-.045,.03,.014,.04)
roundPart(h,0x2b333c,0,.178,-.05,.056,.040,.030,.006)
pipe(h,0x0a0e13,[.012,.18,-.064],[.012,.18,-.072],.013,.012,18)
roundPart(h,0xff3b2e,-.018,.19,-.0655,.005,.005,.003)}
function beanieOf(h,k){
let knit=printMap('knit'+k.cap+k.trim,512,512,(c,w,H)=>{c.fillStyle='#'+color(k.cap).getHexString();c.fillRect(0,0,w,H)
for(let y=0;y<H;y+=16)for(let x=0;x<w;x+=16){c.fillStyle='rgba(0,0,0,.24)';c.fillRect(x+7,y,2,16);c.fillStyle='rgba(255,255,255,.11)';c.beginPath();c.ellipse(x+4,y+8,2.5,7,.4,0,7);c.ellipse(x+12,y+8,2.5,7,-.4,0,7);c.fill()}
c.fillStyle='#'+color(k.trim).getHexString();for(let x=0;x<w;x+=32){c.fillRect(x,206,16,16);c.fillRect(x+16,222,16,16);c.fillRect(x,238,16,16)}})
let dome=panelMesh(h,0xffffff,60,24,(u,v)=>{let a=2*pi*u,f=(1-v)*1.60,r=sin(f)**.82,slouch=.03*smooth((cos(f)-.35)/.6)
return [.108*r*cos(a),.022+.158*max(0,cos(f))**.86,.012+.126*r*sin(a)+slouch]},knit);dome.material.roughness=.95
dome.material.bumpMap=knit;dome.material.bumpScale=.6
let cuff=panelMesh(h,0xffffff,72,6,(u,v)=>{let a=2*pi*u,b=.006*sin(pi*v)*(1+.3*cos(a*48));return [(.110+b)*cos(a),.012+v*.050+.014*sin(a+pi)*.4,.012+(.128+b)*sin(a)]});cuff.material.color.set(k.cap).multiplyScalar(.82);cuff.material.roughness=.95
roundPart(h,k.trim,.04,.04,-.117,.034,.022,.005).rotation.y=-.34}
function alpineHead(h){
let r=riders[who],p=palettes[style],k={cap:p[3],trim:p[4],r:r.head?.117:.124,b:r.head?.136:.145,z:.010}
faceOf(h,r)
let hat=group(h),eyes=group(h);hat.scale.set(.87,.94,.965);hat.position.set(0,.018,-.001);eyes.scale.set(.865,.93,.885);eyes.position.set(0,.037,-.003)
hairOf(hat,r);if(r.head)beanieOf(hat,k);else helmetOf(hat,k)
goggles(eyes,k)}
// ---- The body ----
// Riders are sculpted from a real human form, dressed in a jacket and trousers that were draped over it as cloth.
// Each piece is one skin over the joints, so it bends at the elbow and knee instead of sliding past them.
let riderBytes=null
const riderParts=new Map(),armAngle=40*pi/180,legAngle=7*pi/180
function riderPart(name){
if(riderParts.has(name))return riderParts.get(name)
if(!riderBytes){let s=atob(RIDER.data),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);riderBytes=b.buffer;RIDER.data=null}
let r=RIDER[name],g=new T.BufferGeometry(),n=r.p[1]/3,read=(q,A)=>new A(riderBytes,q[0],q[1])
g.setAttribute('position',new T.BufferAttribute(Float32Array.from(read(r.p,Int16Array),v=>v/25000),3))
g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(read(r.n,Int8Array),v=>v/127),3))
g.setIndex(new T.BufferAttribute(new Uint16Array(read(r.f,Uint16Array)),1))
if(r.i){g.setAttribute('skinIndex',new T.BufferAttribute(new Uint16Array(read(r.i,Uint8Array)),4));g.setAttribute('skinWeight',new T.BufferAttribute(Float32Array.from(read(r.w,Uint8Array),v=>v/255),4))}
let k=r.x?r.x[1]/n:0;g.setAttribute('mask',new T.BufferAttribute(k?Float32Array.from(read(r.x,Uint8Array),v=>v/255):new Float32Array(n).fill(.89),k||1))
riderParts.set(name,g);return g}
const outdoors={value:1}
const clothNoise=`
float hsh(vec2 c){vec3 q=fract(vec3(c.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 v){vec2 c=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hsh(c),hsh(c+vec2(1.,0.)),f.x),mix(hsh(c+vec2(0.,1.)),hsh(c+1.),f.x),f.y);}
float line_(float d,float w){float a=fwidth(d);return 1.-smoothstep(w-a,w+a,abs(d));}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
`
// Technical fabric. Panels, seams and zips are drawn from where a point sits on the garment at rest, so they stay sewn in place.
function shellFabric(kind,colours){
let m=new T.MeshStandardMaterial({color:0xffffff,roughness:.74,side:T.DoubleSide}),u={}
m.customProgramCacheKey=()=>'shell-'+kind;colours.forEach((c,i)=>u['tone'+i]={value:color(c)});u.nap={value:textile};u.sunny_=outdoors;m.userData.keep=true
m.onBeforeCompile=s=>{Object.assign(s.uniforms,u)
s.vertexShader='attribute float mask;varying vec3 rest;varying float fold;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position;fold=mask*1.12;'+(kind==='pants'?'transformed-=normal*.017*smoothstep(-.235,-.145,position.y);':''))
s.fragmentShader='varying vec3 rest;varying float fold;uniform sampler2D nap;uniform float sunny_;uniform vec3 '+colours.map((c,i)=>'tone'+i).join(',')+';\n'+clothNoise+s.fragmentShader.replace('#include <map_fragment>',`
vec3 way=abs(normalize(cross(dFdx(rest),dFdy(rest))));
float near=1.-smoothstep(1.2,5.,length(vViewPosition)),ax=abs(rest.x);
vec2 sa=abs(fract(rest.zy*1.55)*2.-1.)*.74+.13,sb=abs(fract(rest.xy*1.55)*2.-1.)*.74+.13;
float thread=mix(texture2D(nap,sa).r,texture2D(nap,sb).r,smoothstep(.35,.65,way.z));
vec2 g=(way.z>.5?rest.xy:rest.zy)*vec2(210.);vec2 gw=abs(fract(g)-.5);float rip=smoothstep(.40,.5,max(gw.x,gw.y))*(1.-smoothstep(.15,.5,max(fwidth(g.x),fwidth(g.y))));
vec3 dye=tone0;float dark=0.,trimmed=0.,shade=1.;
${{jacket:`
float t=(ax-.18)*.6428-(rest.y-.432)*.766,off=abs((ax-.18)*.766+(rest.y-.432)*.6428),sleeve=step(.03,t)*step(off,.125);
float cut=.105+.42*rest.x+.03*step(0.,rest.z);
if(sleeve>.5){dye=t>.335?tone1:tone0;trimmed=line_(t-.335,.0024);shade*=1.-.45*line_(t-.052,.0016)-.35*line_(t-.32,.001);
shade*=1.-.4*line_(rest.z-.012,.0012)*step(t,.335);
}
else{dye=rest.y<cut?tone1:tone0;trimmed=line_(rest.y-cut,.0024);
if(rest.y>.462)dye=tone1;trimmed=max(trimmed,line_(rest.y-.462,.0018));
shade*=1.-.45*line_(rest.y-cut-.006,.0008);
if(rest.z>0.){shade*=1.-.45*line_(rest.y-.335-.05*cos(ax*9.),.0014);}
else{
float zipX=rest.x;dark=max(dark,line_(zipX,.0042));shade*=1.-.5*line_(abs(zipX)-.0165,.0013);
float teeth=step(.5,fract(rest.y*230.));dark*=mix(.9,.72+.28*teeth,near);
float hand=min(seg(vec2(ax,rest.y),vec2(.150,-.045),vec2(.118,.078)),9.);dark=max(dark,1.-smoothstep(.0034,.0048,hand));shade*=1.-.4*(1.-smoothstep(.0,.0014,abs(hand-.0105)));
trimmed=max(trimmed,1.-smoothstep(.0038,.005,seg(vec2(ax,rest.y),vec2(.1165,.083),vec2(.113,.106))));
float chest=seg(rest.xy,vec2(.052,.312),vec2(.052,.232));dark=max(dark,1.-smoothstep(.003,.0044,chest));trimmed=max(trimmed,1.-smoothstep(.0034,.0046,seg(rest.xy,vec2(.052,.319),vec2(.052,.337))));}}
`,pants:`
float l=-(rest.y+.012)*.9925+(ax-.105)*.1219,x=(ax-.105)*.9925+(rest.y+.012)*.1219;
shade*=1.-.42*line_(rest.z-.004,.0013)*step(.02,l);
float outer=step(.02,x);vec2 pk=vec2(rest.z+.004,l);
vec2 bx=abs(pk-vec2(0.,.245))-vec2(.068,.088);float box=max(bx.x,bx.y);float flap=max(abs(pk.x)-.071,abs(pk.y-.168)-.026);
if(outer>.5){shade*=1.-.45*line_(box,.0013)-.25*line_(box+.006,.0008);if(flap<0.)shade*=1.05;shade*=1.-.5*line_(flap,.0014);trimmed=max(trimmed,step(max(abs(pk.x-.045)-.010,abs(pk.y-.176)-.0035),0.));}
float kneeUp=l-.335-.03*cos(rest.z*20.),kneeLow=l-.485+.03*cos(rest.z*20.);
if(rest.z<0.){shade*=1.-.4*line_(kneeUp,.0013)-.4*line_(kneeLow,.0013);if(kneeUp>0.&&kneeLow<0.)dye=mix(tone0,tone1,.24);}
if(rest.y>-.05)discard;
if(l>.735)dye=mix(tone0,tone1,.62);shade*=1.-.45*line_(l-.735,.0013);
if(x<-.01&&l>.63){dye=tone1;}
`,glove:`
dye=rest.y>-.292?tone1:tone0;trimmed=line_(rest.y+.292,.0016);
if(rest.x<-.022&&rest.y<-.30)dye=mix(tone0,vec3(.42,.36,.29),.35);
shade*=1.-.4*line_(rest.z-.0,.0010)*step(0.,rest.x)*step(rest.y,-.30);
`}[kind]}
vec3 cloth_=mix(dye,vec3(.028,.036,.048),dark);cloth_=mix(cloth_,tone2,trimmed*(1.-dark));
float crease_=clamp(fold,.2,1.15);
diffuseColor.rgb=cloth_*shade*mix(.62,1.22,thread)*(1.-.10*rip*near)*1.16*mix(vec3(.72,.73,.79),vec3(1.02),smoothstep(.3,.95,crease_));
float scuff=vn(rest.zy*38.)*vn(rest.xy*17.);diffuseColor.rgb*=.95+.12*scuff;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness+.10*thread-.18*dark-.25*trimmed;').replace('#include <opaque_fragment>',`
float rim_=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
outgoingLight+=diffuseColor.rgb*(.075+.12*max(0.,normal.y))+rim_*(vec3(.030,.040,.055)+.16*diffuseColor.rgb);
vec3 low_=normalize(mat3(viewMatrix)*vec3(-.36,.30,-1.));outgoingLight+=sunny_*vec3(1.,.72,.46)*diffuseColor.rgb*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.4)*max(0.,dot(normal,low_)+.2)*.9;
#include <opaque_fragment>`)}
return m}
function skinned(parent,name,material,bones,inverse){
let m=new T.SkinnedMesh(riderPart(name),material);parent.add(m);m.bind(new T.Skeleton(bones,inverse),new T.Matrix4());m.frustumCulled=false;m.castShadow=m.receiveShadow=true;return m}
const atRest=(p,q,s)=>new T.Matrix4().compose(p,q||new T.Quaternion(),s||new V(1,1,1)).invert()
function restLimb(s){
let hip=new V(s*.105,-.012,0),dir=new V(s*sin(legAngle),-cos(legAngle),0),knee=hip.clone().addScaledVector(dir,.4),ankle=knee.clone().addScaledVector(dir,.4),up=dir.clone().negate()
let q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),up),down=new T.Quaternion().setFromUnitVectors(new V(0,-1,0),dir)
return {thigh:atRest(knee,q,new V(1,.4/.46,1)),shin:atRest(ankle,q,new V(1,.4/.44,1)),upper:atRest(hip,down),lower:atRest(knee,down)}}
function restArm(s){let q=new T.Quaternion().setFromAxisAngle(new V(0,0,1),s*armAngle),a=new V(s*.18,.432,0);return {a:atRest(a,q),fore:atRest(a.clone().add(new V(0,-.301,0).applyQuaternion(q)),q)}}
function human(t){
let [first,second,third,,trim]=palettes[style],one=new V(1,1,1)
for(let s of [-1,1]){
let a=joint(t,'shoulder'+s,s*.18,.432,0),fore=joint(a,'elbow'+s,0,-.301,0);arms.push({a,fore,s})
let hand=new T.Mesh(riderPart('glove'),shellFabric('glove',[0x20272f,0x12171d,trim]));hand.scale.x=s;fore.add(hand);hand.userData.solid=true
let tag=crest(fore,.026,s*.0385,-.335,-.004,s*pi/2,'FL');tag.rotation.z=0
let strap=mesh(fore,new T.TorusGeometry(.0375,.0052,8,30),0x0f1419,-.004,-.286,-.002);strap.rotation.x=pi/2;strap.scale.set(1,1.16,1.7)
}
let R=arms.find(a=>a.s>0),L=arms.find(a=>a.s<0),legR=legs.find(l=>l.s>0),legL=legs.find(l=>l.s<0),still=new T.Matrix4()
let r=restArm(1),l=restArm(-1),p=restLimb(1),q=restLimb(-1)
let bones=[t,pelvis,R.a,R.fore,L.a,L.fore,legR.thigh,legL.thigh],inv=[still,still,r.a,r.fore,l.a,l.fore,p.thigh,q.thigh]
let coat=shellFabric('jacket',[first,second,trim]),slacks=shellFabric('pants',[third,0x1b222b,trim]),bind=weave(new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({color:0x11171e})),.03).material
let web=new T.MeshStandardMaterial({color:0x1d262e,roughness:.9,side:T.DoubleSide});web.userData.keep=true
let ride=[pelvis,legR.thigh,legR.shin,legL.thigh,legL.shin],rinv=[still,p.thigh,p.shin,q.thigh,q.shin]
rider.userData.wear={ride:[skinned(rider,'jacket',coat,bones,inv),skinned(rider,'jacketEdge',bind,bones,inv),skinned(rider,'straps',web,bones,inv),skinned(rider,'pants',slacks,ride,rinv),skinned(rider,'pantsEdge',bind,ride,rinv)]}

let at=RIDER.at
let logo=crest(t,.062,at.chest[0],at.chest[1]+.012,at.chest[2]-.003,pi,'ALPINE',style===1?'#151d22':'#fff3d6');logo.lookAt(logo.position);logo.rotation.set(.10,pi-.24,0)
let bag=group(t);bag.name='bag';pack(bag,first)
let clip=(p,n,w,h,d,c)=>{let m=roundPart(bag,c,p[0],p[1],p[2],w,h,d,.003);m.quaternion.setFromUnitVectors(new V(0,0,1),new V(...n));return m}
for(let side of at.anchor){clip(...side[0],.047,.016,.007,0x0b0f14);clip(...side[1],.044,.030,.008,0x0b0f14)}
clip(at.mid,[0,-.1,-1],.036,.023,.010,0x0b0f14);clip([at.mid[0],at.mid[1],at.mid[2]-.006],[0,-.1,-1],.014,.011,.004,trim)
head=joint(t,'neck',0,.630,-.012);h0=head;alpineHead(head)}
function wornOn(){outdoors.value=inside?0:1}
// A true face: skin with pores, blood under it, lips and a day of stubble.
function faceOf(h,r){
let m=new T.MeshStandardMaterial({color:0xffffff,roughness:.56}),hair=color(r.hair),lip=mix(r.skin,0xa5443f,.42)
m.userData.keep=true
m.onBeforeCompile=s=>{Object.assign(s.uniforms,{flesh:{value:color(r.skin)},lipTone:{value:lip},hairTone:{value:hair},growth_:{value:r.beard||0}})
s.vertexShader='attribute vec3 mask;varying vec3 rest,zone;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position;zone=mask;')
s.fragmentShader='varying vec3 rest,zone;uniform vec3 flesh,lipTone,hairTone;uniform float growth_;\n'+clothNoise+s.fragmentShader.replace('#include <map_fragment>',`
vec2 f=vec2(atan(rest.x,-rest.z)*.09,rest.y);float fine=1.-smoothstep(.4,2.2,length(vViewPosition));
float pores=vn(f*2600.)*.6+vn(f*1100.)*.4,blotch=vn(f*70.)*.6+vn(f*190.)*.4;
vec3 skin_=flesh*(.93+.14*blotch)*(1.-.10*fine*(pores-.5));
skin_=mix(skin_,skin_*vec3(1.07,.86,.83),.45*zone.z+.08*blotch);
float cold=exp(-dot(vec2(rest.x,rest.y+.018),vec2(rest.x,rest.y+.018))*1900.)*step(rest.z,-.11);skin_=mix(skin_,skin_*vec3(1.08,.85,.82),.5*cold);
float bristle=mix(.55,smoothstep(.34,.62,vn(vec2(f.x*2300.,f.y*1300.))),fine);
skin_=mix(skin_,hairTone,clamp(growth_*zone.y*(.30+.62*bristle),0.,.93));
skin_=mix(skin_,lipTone*(.92+.16*vn(vec2(f.x*1500.,f.y*260.))),.85*zone.x);
if(rest.y>.060||rest.y<-.15||rest.y<-.094&&length(rest.xz-vec2(0.,.022))>.060)discard;
diffuseColor.rgb=skin_;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness-.16*zone.x+.2*zone.y*growth_+.06*pores;').replace('#include <opaque_fragment>',`
float edge_=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2);
outgoingLight+=diffuseColor.rgb*vec3(1.,.74,.66)*(.05+.13*edge_);
#include <opaque_fragment>`)}
let face=new T.Mesh(riderPart('head'+riders.indexOf(r)),m);h.add(face)}
let h0=null
function thighPatch(q,s,y){let p=group(q);p.scale.set(.86,1,.86)
roundPart(p,0x1d2832,s*.113,y,0,.044,.177,.165,.021)
roundPart(p,0x131e28,s*.135,y+.05,0,.009,.011,.137)
roundPart(p,0xaaab99,s*.14,y+.05,-.057,.008,.015,.03)
roundPart(p,0x526163,s*.134,y-.059,.029,.009,.008,.056)}
function cloth(p,c,profile,amp=.006){
let geom=new T.BufferGeometry,verts=[],idx=[],uv=[],n=52
for(let j=0;j<profile.length;j++){
let [y,w,r,z=0]=profile[j]
for(let i=0;i<=n;i++){
let a=2*pi*i/n,k=amp*(.65*sin(6*a+j*.68)+.35*sin(13*a-j)+.58*sin(3*a-j)),q=j*(n+1)+i,b=q+1
verts.push((w+k)*cos(a),y+amp*1.3*sin(a*3+j*.4),z+(r+k)*sin(a))
uv.push(i/n*1.75,j/(profile.length-1))
if(j&&i<n)idx.push(q-n-1,q,b,b,b-n-1,q-n-1)
}}
geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(idx);geom.computeVertexNormals()
let norm=geom.attributes.normal,N=new V()
for(let j=0;j<profile.length;j++){
let f=j*(n+1);N.fromBufferAttribute(norm,f).add(new V().fromBufferAttribute(norm,f+n)).normalize()
for(let k of [f,f+n])norm.setXYZ(k,N.x,N.y,N.z)}
return weave(mesh(p,geom,c),.046)}
function limb(p,c,r,l){
let g=group(p)
cloth(g,c,[[0,.36],[.024,.89],[.12,1],[.22,1.01],[.36,.95],[.44,.98],[.5,.92],[.57,.99],[.76,.92],[.84,.89],[.87,.94],[.96,.84],[1,.48]].map(([h,w])=>[h*l,r*w*(l===.46?1-.305*smooth((h-.516)*2.5):1),r*w*.94*(l===.46?1-.37*smooth((h-.5)*2.38):1)]),.004)
return g}
function align(m,a,b,l){let v=b.clone().sub(a);m.position.copy(a);m.scale.y=v.length()/l;m.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize())}
function dress(){
for(let k of ['ride'])for(let m of rider.userData.wear?.[k]||[])m.skeleton.dispose();clear(skinRoot);clear(rider);boardRig=group(rider);arms=[];legs=[]
let c=paints[style],cloths=palettes[style][2]
deck(boardRig,deckStyle)
for(let s of [-1,1]){
let binding=group(boardRig,s*.296,0,0),boot=group(rider,s*.296,0,0)
binding.rotation.y=boot.rotation.y=-s*.25
footKit(binding,boot,s,deckStyle)
let thigh=group(rider),shin=group(rider)
legs.push({s,binding,boot,thigh,shin,knee:group(rider)})}
pelvis=group(rider,0,.8,0)
for(let l of legs)suitLeg(l);torso=joint(rider,'spine')
human(torso);buildGear()
fuse(rider)

cup=group(rider);cup.visible=false;cup.userData.vapor=[]
pipe(cup,0xb73d25,[0,0,0],[0,.14,0],.071,.083,22)
pipe(cup,0xfaf1cf,[0,.135,0],[0,.148,0],.085,.085,24)
pipe(cup,0x4b2719,[0,.148,0],[0,.15,0],.074,.074,24)
for(let side of [-1,1])crest(cup,.088,0,.073,.078*side,side<0?pi:0,'FROSTLINE')
mesh(cup,new T.TorusGeometry(.05,.011,7,16),0xb73d25,-.083,.07,0)
for(let j=0;j<6;j++){
let v=ball(cup,0xffffff,0,0,0,.017,.047,.018);v.material.transparent=true;v.material.depthWrite=false;cup.userData.vapor.push(v)}
rider.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=!o.userData.polished}})
}
function animateRider(p,t,dt,menu,u){
let follow=(key,target,speed)=>rig[key]=(rig[key]??target)+(target-(rig[key]??target))*(1-Math.exp(-speed*dt))
let air=follow('air',+!!p.air,12),g=follow('grab',+(!!p.air&&grabbing()),10),edge=follow('edge',menu?.04+.09*sin(t*.87):p.rail?0:p.air?u*.2:u*.21+p.edge*.79,8),tuck=follow('tuck',+(!!(keys.KeyW||padState.y>.55)&&!menu&&!p.air&&!p.stop&&!p.push),8),brake=follow('skid',p.air||p.stop?0:max(+!!(keys.ArrowDown||keys.KeyS||padState.y<-.6),abs(p.drift||0)*.85),10)
let load=follow('load',min(1,(p.load||0)/.5),14),fall=follow('fall',p.crashSpan>.79&&free?0:min(1,p.crash*3),10),bounce=p.land?Math.sin(min(pi,p.land*8))*Math.exp(-p.land*3)*(p.impact||1):0
let dx=sin(p.yaw),dz=cos(p.yaw)
let compression=clamp(height(p.x+dx,p.d+dz)+height(p.x-dx,p.d-dz)-2*height(p.x,p.d),-.12,.12)
let wave=menu?.014*sin(t*2):(.007*sin(p.distance*1.3)+follow('compress',compression*.84,13))*(1-air)
let bend=clamp(.19+abs(edge)*.356+.27*tuck+.42*brake+air*(.46+.36*sin(p.flip*pi/360)**2)+.4*g+bounce*1.55+fall+wave*4+.45*load+(p.push>0&&!menu?.30*sin(pi*min(1,p.push/.6)):0),0,1)
let h=(menu?.937:.894)-.255*bend-.149*g+(menu?.016*sin(t*1.7):0),hipX=(menu?.02:.045)+.034*tuck+.018*sin(t*1.8)*(menu?1:.15),hipZ=.038+.115*bend
pelvis.position.set(hipX,h-.024,hipZ);torso.position.copy(pelvis.position);torso.position.z+=.018
for(let {s,shin,thigh,knee} of legs){
let ankle=new V(.296*s,.187,.024),hip=new V(hipX+s*.127,h,hipZ),v=hip.clone().sub(ankle),l=v.length(),n=v.normalize(),dir=new V(.34*s,0,-1)
dir.addScaledVector(n,-dir.dot(n)).normalize()
let k=ankle.clone().lerp(hip,.49).addScaledVector(dir,Math.sqrt(max(.003,.398**2-l*l*.25)))
align(shin,ankle,k,.44);align(thigh,k,hip,.46);knee.position.copy(k)
}
let stance=p.reverse?-1:1,lead=follow("lead",stance,11);let balance=follow('balance',edge,5.3),sway=sin(t*2.4)*.04
torso.rotation.order='YXZ'
torso.rotation.set(menu?-.092+sway*.45:-.115-.205*bend-.115*tuck-.34*g+.053*balance+sway*.44,menu?-.53:-.47*lead-.34*balance+.25*brake,menu?-.027+.018*sin(t*.8):-.062-.086*tuck-.104*balance-.35*g)
head.rotation.set(menu?.095:.17+.3*bend+.29*tuck,(menu?-.31+.096*sin(.78*t):-.94*lead)+balance*.18+.094*sin(t*1.9),balance*.18)
for(let {a,fore,s} of arms){a.rotation.y=fore.rotation.y=0
let flare=menu?.344:.82+abs(edge)*.59+air*.5+(p.rail?.7:0)-tuck*.14
a.rotation.order='ZXY';a.rotation.z=s*follow('arm'+s,flare+s*(balance*.44+sway*2)-(s>0?1.09*g:0),6.5)
a.rotation.x=follow('swing'+s,-.08+s*.29+.42*edge-.16*tuck+.09*sin(t*2.8+s)+g*.51,7)
fore.rotation.x=follow('fore'+s,.59+.28*abs(edge)+.36*tuck-.33*g+.17*sin(t*3+s),5)
fore.rotation.z=-s*(.14+.22*tuck)
if(s===1&&g>.001){
let goal=new V(.49,.081,-.137).sub(torso.position).applyQuaternion(torso.quaternion.clone().invert()).sub(a.position)
let dir=goal.clone().normalize(),len=clamp(goal.length(),.085,.646)
let upper=.301,lower=.35,proj=(upper*upper-lower*lower+len*len)/(2*len)
let out=new V(.85,-.05,.5);out.addScaledVector(dir,-out.dot(dir)).normalize()
let elbow=dir.clone().multiplyScalar(proj).addScaledVector(out,Math.sqrt(max(0,upper*upper-proj*proj)))
let axis=new V(0,-1,0),q=new T.Quaternion().setFromUnitVectors(axis,elbow.clone().normalize())
let wrist=new T.Quaternion().setFromUnitVectors(axis,goal.sub(elbow).normalize())
a.quaternion.slerp(q,g);fore.quaternion.slerp(q.clone().invert().multiply(wrist),g)
}
}
let yaw=follow('yaw',menu?-2.89+.046*sin(t*.64):p.rail?0:(free?1.395-.26*u-.1*edge-.11*edge*(p.soft||0):1.37-.71*u-.24*edge)-1.29*brake,10)
if(p.air){rig.spin=-p.spin*pi/180+(p.shift||0);rig.flip=p.flip*pi/180}
else for(let k of ['spin','flip'])rig[k]=((rig[k]||0)-round((rig[k]||0)/(2*pi))*2*pi)*Math.exp(-dt*17)
let bank=stance*edge*(.374+.171*smooth(p.v/22))*(1-air),pitch=follow('nose',air*(clamp(p.vy*.018,-.21,.19)+.24*g),10)
rider.rotation.set(bank-1.32*fall+.27*air*sin(rig.flip)*clamp((p.omega||0)/410,-1,1),yaw-(free?p.yaw:0)+rig.spin+fall*.9+(p.reverse?pi:0),pitch+.13*g-stance*rig.flip,'YZX')
let pivot=new V(0,.78*air,0)
rider.position.copy(pivot).sub(pivot.clone().applyQuaternion(rider.quaternion));rider.position.y+=abs(sin(bank))*.132+.18*fall
if(tumbleRider(p))return
if(!p.air&&!p.crash&&!p.rail&&free){
let low=Infinity
for(let ex of [-.61,0,.61])for(let ez of [-.128,.128]){
let v=new V(ex,.015,ez).applyQuaternion(rider.quaternion).applyQuaternion(slope.quaternion)
low=min(low,v.y+p.y-height(p.x+v.x,p.d-v.z))}
rider.position.y=clamp(-low-.01,-.048,.16)
}
}

function disc(c,opacity,w,h){let m=mesh(scene,new T.CircleGeometry(1,24),c,0,0,0,true);m.material.transparent=true;m.material.opacity=opacity;m.material.depthWrite=false;m.rotation.x=-pi/2;m.scale.set(w,h,1);return m}
const puffPixels=new Uint8Array(64*64*4)
for(let i=0;i<4096;i++){let r=Math.hypot(i%64-32,floor(i/64)-32);puffPixels.set([255,255,255,255*max(0,1-r/32)**2],4*i)}
let puffMap=new T.DataTexture(puffPixels,64,64);puffMap.needsUpdate=true
// Time-stamped ballistic spray. Replay uses the same particles, including the landing burst.
const sprayN=24576,sprayGeo=new T.BufferGeometry(),sprayClock={value:0},plumeScale={value:1}
let spraySeed=71,sprayCursor=0,lastEmission=null,flakeCarry=0
for(let key of ['position','flight','life'])sprayGeo.setAttribute(key,new T.BufferAttribute(new Float32Array(sprayN*3),3).setUsage(T.DynamicDrawUsage))
const spray=new T.Points(sprayGeo,new T.ShaderMaterial({
transparent:true,depthWrite:false,uniforms:{time:sprayClock,pixels:plumeScale,tint:{value:new T.Color()}},
vertexShader:`
attribute vec3 flight,life;
uniform float time,pixels;
varying float fade,seed,cloud;
void main(){
 float a=time-life.x;
 if(life.y<=0.||a<0.||a>life.y){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
 float t=a/life.y;
 seed=life.z;
 cloud=step(.52,seed);
 float f=mix(a,(1.-exp(-3.9*a))*.2564,cloud);
 vec3 pos=position+flight*f;
 pos.y-=a*a*mix(5.4,1.22,cloud);
 pos.x+=cloud*a*a*.64;
 vec4 p=modelViewMatrix*vec4(pos,1.);
 gl_Position=projectionMatrix*p;
 float size=mix(.006+seed*.020,(.16+1.05*sqrt(t))*seed,cloud);
 gl_PointSize=clamp(size*pixels/max(.3,-p.z),1.,190.);
 fade=(1.-smoothstep(.04,1.,t))*smoothstep(mix(.4,2.0,cloud),mix(1.6,5.2,cloud),-p.z);
}`,
fragmentShader:`
varying float fade,seed,cloud;
uniform vec3 tint;
float pip(vec2 c){vec3 q=fract(vec3(c.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float puff(vec2 v){vec2 c=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(pip(c),pip(c+vec2(1.,0.)),f.x),mix(pip(c+vec2(0.,1.)),pip(c+1.),f.x),f.y);}
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 float l=dot(q,q);
 if(l>1.)discard;
 float a=seed*41.,c=cos(a),n=sin(a);vec2 w=mat2(c,n,-n,c)*q*1.7+seed*13.;
 float lumps=puff(w)*.6+puff(w*2.3+4.)*.4;
 float body=smoothstep(.98,.18,l+(.5-lumps)*1.25);
 float lit=clamp(.62-.34*q.y+.5*(lumps-.5),0.,1.);
 vec3 shade=mix(tint*vec3(.66,.76,.96),tint*1.12,lit);
 gl_FragColor=vec4(mix(tint*(1.02+.3*seed),shade,cloud),mix((1.-l)*.95,body*.27,cloud)*fade);
 #include <colorspace_fragment>
}`}))
spray.frustumCulled=false;spray.renderOrder=3;scene.add(spray)
function snowSpray(p,dt){
let landing=p.land>0&&p.land<.16?1-p.land/.16:0
if(p.air||p.rail||p.v<.7||p.crash>.8){lastEmission=null;return}
let force=clamp((abs(p.edge)*.72+(rig.skid||0)*1.07+landing*1.3*(p.impact||1)+.055)*p.v/16,0,1.7)
let sx=sin(p.yaw),sz=cos(p.yaw),slush=p.soft||0
let frame=slope.quaternion.clone().multiply(rider.quaternion)
let center=rider.position.clone().applyQuaternion(slope.quaternion).add(slope.position)
let f=p.reverse?-1:1,skis=p.sport==='ski'
let along=(skis?new V(0,0,-f):new V(f,0,0)).applyQuaternion(frame)
let across=(skis?new V(f,0,0):new V(0,0,f)).applyQuaternion(frame)
let tailPoint=center.clone().addScaledVector(along,-.656)
let now={tailPoint,along,across}
let prev=lastEmission?.tailPoint?lastEmission:now
let origin=new V(),point=new V()
let rng=()=>((spraySeed=Math.imul(spraySeed,1664525)+1013904223>>>0)/4294967296)
flakeCarry+=dt*(160+force*3600)*(1+.45*slush)
let count=floor(flakeCarry);flakeCarry-=count
let {position,flight,life}=sprayGeo.attributes
for(let i=0;i<count;i++){
let k=sprayCursor++%sprayN,cloud=i%5===0,q=(i+rng())/count
let side=(landing||abs(p.edge)<.14)?(rng()>.5?-1:1):p.edge>0?-1:1
let alongEdge=.035+.61*rng()**2,off=.119*side,spread=side*(.27+rng()*(1.28+force*6.8))
let v=(.075+rng()*.18)*p.v
origin.copy(tailPoint).addScaledVector(along,alongEdge).addScaledVector(across,off)
point.copy(prev.tailPoint).addScaledVector(prev.along,alongEdge).addScaledVector(prev.across,off)
origin.lerp(point,q)
position.setXYZ(k,origin.x,origin.y+.034,origin.z)
flight.setXYZ(k,sz*spread+sx*v,.33+rng()*(.69+force*(cloud?3.42:4.65)),sx*spread-sz*v)
life.setXYZ(k,p.t-q*dt,cloud?.45+.55*rng():.35+.55*rng(),cloud?.57+.43*rng():rng()*.5)}
if(count)for(let attr of [position,flight,life]){
let at=(sprayCursor-count)%sprayN,n=min(count,sprayN-at)
attr.addUpdateRange(at*3,n*3)
if(n<count)attr.addUpdateRange(0,3*(count-n))
attr.needsUpdate=true}
lastEmission=now}
function renderWeather(t){
spray.visible=!foot&&mode!=='home';sprayClock.value=t
plumeScale.value=renderer.domElement?.height||900
spray.material.uniforms.tint.value.set([0xebf6ff,0xffdfbf,0xa4bfe0][index])
moveChairs(t)}
const windN=2600,windBuf=new Float32Array(windN*3),windGeo=new T.BufferGeometry()
for(let i=0;i<windBuf.length;i++)windBuf[i]=rand()*36-18
windGeo.setAttribute('position',new T.BufferAttribute(windBuf,3))
let flurry=new T.Points(windGeo,new T.PointsMaterial({map:puffMap,transparent:true,depthWrite:false,color:0xffffff,size:.085,opacity:.72}))
flurry.material.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>').replace('#include <logdepthbuf_vertex>','gl_PointSize=min(17.,gl_PointSize)*smoothstep(0.4,1.9,-mvPosition.z);\n#include <logdepthbuf_vertex>')}
flurry.frustumCulled=false;scene.add(flurry)
function weather(t,x,y,d){renderWeather(t);
windGeo.setDrawRange(0,[490,210,windN][index])
flurry.material.size=index===2?.139:.078
let a=windGeo.attributes.position
for(let i=0;i<windGeo.drawRange.count;i++){
let k=i*3,n=(i%97)*.01
a.setXYZ(i,x+T.MathUtils.euclideanModulo(windBuf[k]-x+t*(1.43+n)+sin(i+t)*.38,36)-18,y+T.MathUtils.euclideanModulo(windBuf[k+1]-y-t*(.68+n),24)-12,-d+T.MathUtils.euclideanModulo(windBuf[k+2]+d+cos(t+i)*.36-t*.58,36)-18)}
a.needsUpdate=true}
// The trail is a cut in the snow: a trench with walls, a floor and a thrown-up berm, lit by the same low sun.
// It multiplies the snow beneath it, so it keeps the light, shadow and colour of wherever it lies.
const trailRows_=5200,trailCols=9,trailAt=new Float32Array(trailRows_*trailCols*3),trailA=new Float32Array(trailRows_*trailCols*4),trailB=new Float32Array(trailRows_*trailCols*4)
const trackGeo=new T.BufferGeometry();{let idx=[]
for(let r=0;r<trailRows_;r++)for(let c=0;c<trailCols-1;c++){let a=r*trailCols+c,b=((r+1)%trailRows_)*trailCols+c;idx.push(a,b,a+1,a+1,b,b+1)}
trackGeo.setIndex(idx)
for(let [name,data,n] of [['position',trailAt,3],['shape',trailA,4],['way',trailB,4]])trackGeo.setAttribute(name,new T.BufferAttribute(data,n).setUsage(T.DynamicDrawUsage))}
const cut=new T.Mesh(trackGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-90,
blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
uniforms:{clock:sprayClock,night:{value:0}},
vertexShader:`attribute vec4 shape,way;uniform float clock;varying vec4 form;varying vec3 run;varying float shown;
void main(){form=shape;run=way.xyz;shown=way.w>0.&&way.w<=clock+.02?1.:0.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`varying vec4 form;varying vec3 run;varying float shown;uniform float night;
float pip(vec2 c){vec3 q=fract(vec3(c.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float blot(vec2 v){vec2 c=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(pip(c),pip(c+vec2(1.,0.)),f.x),mix(pip(c+vec2(0.,1.)),pip(c+1.),f.x),f.y);}
float depth,wide,lean,twin;
float relief(vec2 q){
float s=q.x,u=q.y,push=s*lean<0.?1.:.34;
float rag=(blot(vec2(u*2.6,s>0.?3.:17.))-.5)*.10+(blot(vec2(u*9.,s>0.?31.:47.))-.5)*.05;
float t=twin>.5?abs(abs(s)-.135):abs(s);
float wall=smoothstep(wide-.045,wide+.05,t+rag*smoothstep(.0,.2,depth));
float lump=.45+.9*blot(vec2(u*4.4,s*6.))*blot(vec2(u*1.3,s>0.?5.:9.))*1.7;
float out_=abs(s)-(twin>.5?.135:0.)-wide-.10;
float berm=exp(-out_*out_/.0125)*step(-.10,out_)*lump*push+.32*exp(-pow(out_-.20,2.)/.045)*blot(vec2(u*3.,s*4.))*push;
float floor_=lean*s/max(.12,wide)*.22*(1.-wall)*(1.-twin);
return depth*((wall-1.)*(1.+(1.-wall)*(.26*(blot(vec2(s*21.+u*.12,u*.45))-.5)+.13*(blot(vec2(s*57.,u*1.1+9.))-.5)+.30*(blot(vec2(s*3.4,u*1.7))-.5)*smoothstep(.18,.5,wide)))+floor_+berm*.62);}
void main(){
if(shown<.99)discard;
depth=form.w;wide=form.z;lean=run.z;twin=wide<.105?1.:0.;
vec2 q=form.xy;float e=.012,h=relief(q);
float dx=(relief(q+vec2(e,0.))-relief(q-vec2(e,0.)))/(2.*e),du=(relief(q+vec2(0.,.03))-relief(q-vec2(0.,.03)))/.06;
vec2 along=run.xy,across=vec2(-along.y,along.x);
float blur=max(fwidth(form.x),fwidth(form.y)*.55),keep=1.-smoothstep(.03,.22,blur);
vec3 n=normalize(vec3(-dx*across.x-du*along.x,1.,-dx*across.y-du*along.y)),sun=normalize(vec3(-20.,19.,-41.));
float light=(.42+1.75*max(0.,dot(n,sun)))/(.42+1.75*sun.y);
light=mix(1.,clamp(light,.34,1.55),keep*mix(1.,.55,night));
float hollow=clamp(-h/.12,0.,1.);
float k=light*(1.-.30*hollow*mix(.75,1.,keep));
float edge=1.-smoothstep(wide+.42,wide+.66,abs(q.x));
k=mix(1.,k,edge*smoothstep(0.,.05,depth));
gl_FragColor=vec4(pow(vec3(k),vec3(1.16,1.,.80)),1.);}`}))
cut.frustumCulled=false;cut.renderOrder=1;scene.add(cut)
let tail=null
function trailReset(){trailB.fill(0);trackGeo.attributes.way.clearUpdateRanges();trackGeo.attributes.way.needsUpdate=true;tail=null;trailIndex=0}
function trailRow(x,d,way,hw,depth,lean,u,stamp){
let r=trailIndex++%trailRows_,c=cos(way),s=sin(way),W=hw+.68
for(let i=0;i<trailCols;i++){let v=[-1,-.62,-.36,-.17,0,.17,.36,.62,1][i]*W,k=r*trailCols+i,X=x+v*c,D=d-v*s
trailAt[k*3]=X;trailAt[k*3+1]=height(X,D)+.045;trailAt[k*3+2]=-D
trailA[k*4]=v;trailA[k*4+1]=u;trailA[k*4+2]=hw;trailA[k*4+3]=depth
trailB[k*4]=s;trailB[k*4+1]=-c;trailB[k*4+2]=lean;trailB[k*4+3]=stamp}
// The two rows ahead are blanked and folded onto this one, so nothing ever stretches to an older line.
let touched=[r];for(let m=1;m<3;m++){let n=(r+m)%trailRows_;touched.push(n);for(let i=0;i<trailCols;i++){let k=n*trailCols+i,q=r*trailCols+i;trailB[k*4+3]=0;if(m===1)for(let e=0;e<3;e++)trailAt[k*3+e]=trailAt[q*3+e]}}
for(let [name,size] of [['position',3],['shape',4],['way',4]]){let a=trackGeo.attributes[name];for(let n of touched)a.addUpdateRange(n*trailCols*size,trailCols*size);a.needsUpdate=true}}
// A gap: close the old line where it ended, then open the new one where it starts.
function trailGap(x,d,way,hw,u){let r=(trailIndex-1+trailRows_)%trailRows_;if(trailIndex)trailIndex++
if(trailIndex)for(let i=0;i<trailCols;i++){let k=((trailIndex-1)%trailRows_)*trailCols+i,q=r*trailCols+i;for(let e=0;e<3;e++)trailAt[k*3+e]=trailAt[q*3+e];trailB[k*4+3]=0}
trailRow(x,d,way,hw,0,0,u,0)}
function carveLine(p){
cut.material.uniforms.night.value=index===2?1:0
if(p.air||p.rail||p.v<.6){tail=null;return}
let ski=p.sport==='ski',way=(p.yaw||0)+(p.slip||0)*.8;if(!free)way=Math.atan2(p.u,max(4,p.v))
let back=ski?.62:.50,x=p.x-sin(p.yaw)*back,d=p.d-cos(p.yaw)*back
let gap=tail?Math.hypot(x-tail.x,d-tail.d):9;if(gap<.26)return
let u=tail?tail.u+gap:0,skid=clamp((rig.skid||0)*.9+abs(p.slip||0)*1.25-.12,0,1),soft=p.soft||0,lean=clamp(p.edge,-1,1)
let hw=(ski?.052:(.135+.075*soft)*(1-.28*abs(lean)))+skid*(ski?.36:.44)+(p.crash>0?.42:0)
let depth=.085+.135*soft+.055*abs(lean)+.05*skid+(p.land&&p.land<.18?.10*(p.impact||1):0)
let pause=!tail||gap>3
if(pause)trailGap(x,d,way,hw,u)
trailRow(x,d,way,hw,pause?0:depth,lean,u,max(.001,p.t))
tail={x,d,u}}
let tour=null,P,keys={},msg='',until=0,snowIndex=0,trailIndex=0,ghost=[],previous=[],echo=new T.Group,record,dtRecord
scene.add(echo)
let chase=false,roar=null,front=-53,gap=53,escapeTime=0,rear=false
const slide=new T.Group();scene.add(slide);slide.visible=false
const mistGeo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
const plumes=172,mistPts=new Float32Array(plumes*4),puffs=[]
for(let i=0;i<plumes;i++)puffs.push({across:rand()*2-1,behind:rand()**1.65,scale:rand(),age:rand(),phase:rand()*2*pi})
mistGeo.instanceCount=plumes
mistGeo.setAttribute('plume',new T.InstancedBufferAttribute(mistPts,4))
const flowClock={value:0}
const cloud=new T.Mesh(mistGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:flowClock,tint:{value:new T.Color(0xffffff)}},
vertexShader:`
attribute vec4 plume;varying vec2 st;varying float id;varying float dist;
void main(){st=uv*2.-1.;id=float(gl_InstanceID)*2.756;vec4 center=modelViewMatrix*vec4(plume.xyz,1.);
dist=-center.z;center.xy+=position.xy*plume.w;gl_Position=projectionMatrix*center;}`,
fragmentShader:`
varying vec2 st;varying float id;varying float dist;
uniform float clock;uniform vec3 tint;
${weatherNoise}
void main(){
vec2 p=st+vec2(id,-clock*.29);
float swirl=billow(p*2.15+id);
float curl=billow(p*5.3+swirl*2.3);
float fall=length(st);
float a=1.-smoothstep(.35,1.,fall+.38*(swirl-.47)+.18*(curl-.46));
float shade=clamp(.33+.33*st.y-.27*st.x+.68*(swirl-.47)+.5*(curl-.46),0.,1.);
vec3 c=mix(vec3(.23,.36,.52),vec3(1.16,1.12,1.05),shade)*tint;
gl_FragColor=vec4(c,a*.69*smoothstep(.3,4.,dist));
#include <colorspace_fragment>
}`}))
cloud.frustumCulled=false;cloud.renderOrder=2;slide.add(cloud)
const rubble=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0xddecff,roughness:.92}),210)
rubble.frustumCulled=false;slide.add(rubble)
let block=new T.Object3D
function slideCenter(d){return 9*sin(d*.016)+4*sin(.04*d)}
function lip(x,d){return d-abs(x-slideCenter(d))*.17+1.5*sin(.27*x+.08*d)+1.1*sin(.47*x-.1*d)}
function beginChase(){chase=true;start()}
function endSlide(win){let b=book(),far=min(600,max(0,round(P.d))),fresh=far>(b.outrun||0);if(fresh)b.outrun=far;if(win){bankLine(true);b.escape=true;milestone('Escaped')}else persist()
show('done');keys={}
dialog(win?'Escaped':'Caught',stat('Mountain',C[0])+stat('Time',fmt(P.t))+stat(fresh?'Outrun · new best':'Outrun',far+' / 600 m')+(fresh?'':stat('Best outrun',b.outrun+' m'))+stat('Score',P.score.toLocaleString())+stat('Tricks landed',P.tricks)+'<p>'+(win?(far<600?'You cut out of the slide. Stay in front of it for 600 m to outrun it completely.':'You outran the slide.'):'Try tucking down a clearing, or cut wide and stay outside the slide for two seconds.')+'</p>',[['Ride again',beginChase],['Free ride',()=>{chase=false;start()}],['Menu',home]])}
function advanceSlide(p,dt){
front+=dt*min(25+index*1.2,14+index+p.t*.62)
let width=35+min(24,p.t*1.8)
gap=p.d-lip(p.x,front)
let outside=abs(p.x-slideCenter(front))>width
escapeTime=outside?escapeTime+dt:0
if(escapeTime>=2||p.d>=600)endSlide(true)
else if(!outside&&gap<1.8)endSlide(false)
}
function renderSlide(p,t){
slide.visible=chase
if(!chase)return
flowClock.value=t
cloud.material.uniforms.tint.value.set([0xffffff,0xffdecd,0x99bbe8][index])
let reach=35+min(24,t*1.8)
for(let i=0;i<plumes;i++){
let o=puffs[i],b=o.behind,x=slideCenter(front)+o.across*reach+1.4*sin(o.phase+t*.85)
let d=lip(x,front)-b*34-1.5,r=(6.4+o.scale*9+22*b)*(1-.38*abs(o.across))
let h=height(x,d)+r*(.19+.21*b+.1*sin(t*1.65+o.phase))
mistPts.set([x,h,-d,r],4*i)}
mistGeo.attributes.plume.needsUpdate=true
for(let i=0;i<rubble.count;i++){
let f=(i*.678+t*.98)%1,x=slideCenter(front)+reach*sin(i*25.765)+f*1.33
let d=lip(x,front)+f*3.3-2.4
block.position.set(x,height(x,d)+.04+4*f*(1-f)*(.24+.62*sin(i)**2),-d)
block.rotation.set(t*5+i,t*4.7,i*.713);block.scale.setScalar(.042+.24*cos(i*3.352)**6)
block.updateMatrix();rubble.setMatrixAt(i,block.matrix)}
rubble.instanceMatrix.needsUpdate=true
}
function backCamera(x,d,y,p){
rear=padState.back||!!keys.KeyV||(chase&&p.t<1.72)
if(!rear)return
let ground=aloft(p)?y:height(x,d),turn=chase?0:p.yaw,fx=sin(turn),fd=cos(turn),z=d+5.4*fd,ax=x+5.4*fx+1.05*fd
z-=1.05*fx
cam.fov=68
cam.position.set(ax,max(ground+1.42,height(ax,z)+.8)+.55*max(0,y-ground),-z)
cam.lookAt(x-5*fx,ground+2.86+.45*max(0,y-ground),-d+5*fd)
cam.updateProjectionMatrix()}

let stepNo=0
function closestHut(){
let best=Infinity,result
for(let a of huts){
let dist=Math.hypot(P.x-a.x,P.d-a.d+4.45)
if(dist<best){result=a;best=dist}}
return [result,best]}
function indoorAt(x,d){return huts.find(a=>abs(x-a.x)<4.07&&d-a.d> -3.12&&d-a.d<11.39)}
function footHeight(x,d){
let a=huts.find(a=>abs(x-a.x)<4&&d-a.d> -3.1&&d-a.d<11.39)
if(a)return a.y
return height(x,d)+(huts.some(a=>abs(x-a.x)<2.6&&d-a.d> -4.7&&d-a.d< -3)?.12:0)}
function canWalk(x,d){
for(let a of huts){
let u=x-a.x,v=d-a.d
if(abs(u)>4.25||v< -3.28||v>11.52)continue
if(abs(v+3)<.33&&(abs(u)>.53||!a.open||a.hinge.rotation.y<1.62))return false
if((park===a||holding&&inside===a)&&v< -2.44){if(P.d-a.d>=-2.44&&P.t>until)say(park?'Collect your board at the rack':'Return your mug at the counter');return false}
if(v<=-3)return true
if(abs(u)>3.6||v>10.91)return false
if(v>7.42&&v<8.17&&(abs(u+2.47)>.61||!a.slide||a.glass.position.x< -1.14))return false
if(v>6.1&&v<=7.42&&u> -1.4)return false
if(v>1.79&&v<3.89&&u< -1.2)return false
if(u< -1.39&&abs(v)<1.56)return false
if(u>1.44&&abs(v)<1.89)return false
if(v< -2.34&&u<-.55&&u> -2.69)return false
return true}
let t=tiles.get(floor(x/48)+','+floor(d/48))
return !t||!t.userData.contacts.some(([u,v,r])=>(u-x)**2+(v-d)**2<(r*.76)**2)}
function toggleFoot(){
if(liftTrip)return
if(!exploring()||mode!=='ride'||P.air||P.crash)return
if(foot&&(inside||action||pick<MOUNT))return
if(foot&&huts.some(a=>abs(a.x-P.x)<4.6&&P.d-a.d> -3.72&&P.d-a.d<11.74)){say('Step clear of the walls',1.2);return}
if(foot){mountShift=1;action={job:'ride',age:0,duration:MOUNT/1.55,t:0,from:P.yaw,angle:0,turn:0};keys={};return}
changeBoots()}
function changeBoots(){holdPose();mountShift=0;bankLine(true);tape.length=0;P.attempt=null;
let transition=P.t>.05?{time:0,x:P.x,y:P.y,d:P.d,pos:cam.position.clone(),q:cam.quaternion.clone(),lens:cam.fov}:null
closeGlass();clearTrip();foot=!foot;if(!foot)queueMicrotask(()=>P&&setMark(P,4));P.sport=flight(P.sport)?ground:P.sport;P.slip=0;P.rise=null;keys={};tail=null;until=0;rig={transition};P.u=P.edge=0;P.v=0;P.stop=!foot;P.drift=0
P.y=foot?footHeight(P.x,P.d):height(P.x,P.d)
nearHut=null;inside=null;lookPitch=-.075;pace=stepNo=0
if(foot){
let [a,dist]=closestHut()
if(dist<12&&P.d<a.d-3&&abs(a.x-P.x)<1.5)P.yaw=Math.atan2(a.x-P.x,a.d-P.d)

}else{let [hut,dist]=closestHut()
P.yaw=dist<7&&P.d<hut.d?(hut.x>stops[hut.id].x?-1.18:1.18):P.yaw;rig.camera=P.yaw;warm.intensity=0}
}

function stepWalk(dt){
let p=P;p.t+=dt
pick+=dt*1.55
if(pick<MOUNT||action){animateAction(dt);if(!foot)return;footStep(p,dt,0,0);return}
let ahead=padState.y||+(!!(keys.KeyW||keys.ArrowUp))-+(!!(keys.KeyS||keys.ArrowDown))
let across=padState.x||+(!!keys.KeyD)-+(!!keys.KeyA)
let spin=+(!!keys.ArrowRight)-+(!!keys.ArrowLeft)
turnV+=(spin*2.14-turnV)*(1-Math.exp(-dt*14))
p.yaw+=turnV*dt
let heading=p.yaw
if(!dragLook&&motion.orbit&&(ahead||across||spin)){
let drift=motion.orbit,turn=clamp(drift*(1-Math.exp(-dt*10)),-dt*4.3,dt*4.3)
p.yaw+=turn;motion.orbit-=turn
if(abs(motion.orbit)<.0002)motion.orbit=0
heading=p.yaw+motion.orbit
}
let dx=sin(heading)*ahead+cos(heading)*across,dz=cos(heading)*ahead-sin(heading)*across
let boost=keys.ShiftLeft||keys.ShiftRight||padState.run>.2
let speed=inside?(boost?3.35:2.25):(boost?5.2:2.65)
let len=max(1,Math.hypot(dx,dz)),ox=p.x,od=p.d
let slopeAlongPath=inside?0:(motion.grade||0)*ahead/len
speed*=(1-.34*max(0,slopeAlongPath)-.10*abs(slopeAlongPath))*(1-.19*max(0,-ahead/len)-.105*abs(across/len))
let k=1-Math.exp(-dt*(ahead||across?14:inside?31:25))
velX+=(dx/len*speed-velX)*k;velD+=(dz/len*speed-velD)*k
if(canWalk(p.x+velX*dt,p.d))p.x+=velX*dt;else velX=0
if(canWalk(p.x,p.d+velD*dt))p.d+=velD*dt;else velD=0
let move=Math.hypot(p.x-ox,p.d-od)
footStep(p,dt,p.x-ox,p.d-od)
pace+=move;p.distance+=move

inside=indoorAt(p.x,p.d)
if(!inside)holding=false
if(inside){
if(!found.includes(inside.id)){found.push(inside.id);save['visited'+index]=found;persist()}
if(!book().stays.includes(inside.name)){book().stays.push(inside.name);milestone(inside.name)}
if(!save.cabinVisits)save.cabinVisits=[]
if(!save.cabinVisits.includes(inside.name)){save.cabinVisits.push(inside.name);persist()}}
p.y+=(footHeight(p.x,p.d)-p.y)*(1-Math.exp(-dt*25))
discover(p)}
function lodgePose(t,dt){
for(let h of huts)if(h.tailShadow)h.tailShadow.material.opacity=h===inside?.83*smooth((stow-.84)/.16):0
warm.intensity=0
if(!exploring())return
let [a,dist]=closestHut()
nearHut=dist<35?a:null
for(let h of huts)if(h.hinge){
let through=(center,depth,width)=>{
let u=P.x-h.x-center,v=P.d-h.d-depth,camV=-cam.position.z-h.d-depth
return v*camV<=0&&abs(v)<4&&abs(u+(cam.position.x-P.x)*v/(v-camV||.001))<width}
if(!foot||((abs(P.x-h.x)>2.25||abs(P.d-h.d+3)>2.1)&&!through(0,-3,.94)))h.open=false
if(!foot||((abs(P.x-h.x+2.47)>2.25||abs(P.d-h.d-7.8)>1.68)&&!through(-2.47,7.8,1.06)))h.slide=false
let open=h.open
h.glass.position.x+=((h.slide?-.47:-2.47)-h.glass.position.x)*(1-Math.exp(-dt*10))
h.hot.visible=!(inside===h&&holding)
h.hinge.rotation.y+=((open?2.96:0)-h.hinge.rotation.y)*(1-Math.exp(-dt*11))}
if(nearHut){
warm.position.set(a.x,a.y+2.52,-a.d-clamp(P.d-a.d+.5,.38,5.7))
warm.intensity=14+1.2*sin(t*9)+.7*sin(t*13)}
}
let park=null,cup=null,pick=0,stow=0,holding=false,stride=0,travel=0
function clearTrip(){
park=null;holding=false;pick=stow=travel=stride=0;action=null;velX=velD=turnV=lean=0;stepDir=1;for(let a of huts)a.slide=a.open=false
motion={};for(let l of legs)l.sole=null
if(cup)cup.visible=false}
function deckAt(){return inside&&P.d-inside.d>7.8}
let action=null,velX=0,velD=0,turnV=0,stepDir=1,lean=0
function available(job){
if(!foot||action||pick<MOUNT||mode!=='ride')return false
let a=inside||closestHut()[0];if(!a)return false
let x=P.x-a.x,d=P.d-a.d
if(job==='door')return !a.open&&abs(x)<.65&&abs(d+3)<1.14
if(!inside)return false
if(job==='deck')return !a.slide&&abs(x+2.47)<.94&&abs(d-7.8)<1.14
if(job==='rack')return d<=6.11&&Math.hypot(x-boardStand.x,d-boardStand.d)<1.04
if(job==='cocoa'&&holding)return true
return (job==='cocoa'||job==='put'&&holding)&&d>=3.88&&Math.hypot(x+2.48,d-3.48)<1.02}
function lodgeAction(job){
if(!available(job))return
let a=inside||closestHut()[0],x=P.x-a.x,d=P.d-a.d
if(job==='door'&&(park||holding)){say(park?'Collect your board at the rack':'Return your mug at the counter',1.8);return}
if(job==='cocoa'&&holding)job='sip'
let yaw=job==='rack'?Math.atan2(boardStand.x-x,boardStand.d-d)-.36:
job==='cocoa'||job==='put'?Math.atan2(-2.48-x,3.48-d)+.32:
job==='door'?(d<-3?0:pi):job==='deck'?(d<7.8?0:pi):P.yaw
let angle=Math.atan2(sin(yaw-P.yaw),cos(yaw-P.yaw))
action={a,job,age:0,from:P.yaw,angle,turn:abs(angle)*.225,duration:job==='sip'?2.16:job==='rack'?1.52:job==='cocoa'||job==='put'?1.36:1.04,t:0,take:!!park}
velX=velD=turnV=0;dragLook=null;if(job!=='sip')motion.orbit=0}
function animateAction(dt){
let m=action;if(!m)return
m.age+=dt
P.yaw=m.from+m.angle*smooth(m.age/max(.001,m.turn))
let t=m.t=clamp((m.age-m.turn)/m.duration,0,1)
if(m.job==='rack'){
let f=smooth((t-.24)/.51)
stow=m.take?1-f:f
if(t>.5)park=m.take?null:m.a}
if(m.job==='cocoa'||m.job==='put'){
if(t>.36&&m.job==='cocoa')holding=true
if(t>.67&&m.job==='put')holding=false}
if(!m.sounded&&t>(m.job==='rack'?(m.take?.31:.71):.35)){m.sounded=true;objectFoley(m.job)}
if(t>.36&&m.job==='door')m.a.open=true
if(t>.33&&m.job==='deck')m.a.slide=true
if(m.job==='ride'){pick=MOUNT*(1-t);if(t===1){changeBoots();return}}
if(t===1)action=null}
// Retargeted from the CMU Graphics Lab motion capture database, 07_01 and 09_01,
// BVH conversion by Bruce Hahne. The data used in this project was obtained
// from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
const cycles=[[[0.0059,-0.0041,-0.1189,0.0916,0.0359,-0.0004,-0.0287,0.1496,0.8506,0.2674,-0.8393,-0.0201,-0.3691,-0.3633,0.1176,-0.3886,-0.84,0.7504,0.5889],[0.0044,-0.0092,-0.1198,0.1084,0.0399,0.0046,-0.0296,0.1692,0.8679,0.2974,-0.8259,-0.094,-0.4083,-0.3864,0.0882,-0.3923,-0.8392,0.7438,0.5978],[0.0021,-0.0147,-0.1178,0.1081,0.0447,0.0124,-0.0229,0.1782,0.884,0.3382,-0.8076,-0.2143,-0.4642,-0.408,0.0525,-0.3561,-0.8509,0.6118,0.5818],[0.0008,-0.015,-0.1204,0.1016,0.0453,0.0176,-0.0207,0.1729,0.8892,0.3652,-0.7941,-0.3307,-0.5027,-0.4141,0.0401,-0.3394,-0.852,0.4262,0.5931],[-0.0001,-0.0159,-0.1103,0.0736,0.0531,0.0234,-0.0237,0.1585,0.8875,0.3878,-0.7837,-0.4895,-0.5369,-0.4101,0.0225,-0.3076,-0.8543,0.2958,0.5898],[-0.0017,-0.0162,-0.0949,0.0467,0.0615,0.0256,-0.027,0.1334,0.8808,0.394,-0.7724,-0.6881,-0.4209,-0.3959,0.0224,-0.2794,-0.8533,0.2256,0.588],[-0.0063,-0.0108,-0.0937,0.0066,0.0665,0.0315,-0.0269,0.1043,0.8485,0.3852,-0.746,-0.9417,-0.2697,-0.3622,0.0435,-0.2327,-0.8604,0.2008,0.5296],[-0.0108,-0.0058,-0.1038,-0.0535,0.0606,0.0298,-0.0235,0.0848,0.8119,0.373,-0.7237,-1.0842,-0.1684,-0.3295,0.0639,-0.1954,-0.8662,0.1995,0.4575],[-0.0129,0.0028,-0.1179,-0.0826,0.0424,0.0287,-0.0301,0.0737,0.7542,0.3401,-0.7105,-1.111,-0.0546,-0.293,0.1013,-0.1628,-0.8733,0.199,0.3882],[-0.0147,0.0101,-0.1204,-0.0597,0.0241,0.0271,-0.0326,0.057,0.6954,0.3025,-0.7038,-1.0327,0.0467,-0.2417,0.1269,-0.1331,-0.8826,0.1991,0.3339],[-0.0167,0.0198,-0.103,-0.0486,-0.0028,0.0211,-0.0263,0.0327,0.6248,0.2414,-0.7115,-0.9189,0.1709,-0.1656,0.1583,-0.0894,-0.8923,0.2007,0.2434],[-0.0187,0.0245,-0.0833,-0.0564,-0.027,0.0138,-0.017,0.0092,0.5864,0.1992,-0.724,-0.7688,0.245,-0.0998,0.1862,-0.0573,-0.896,0.2059,0.1768],[-0.0191,0.0258,-0.058,-0.0454,-0.0436,0.0054,-0.0118,-0.0291,0.5748,0.1465,-0.743,-0.5904,0.3199,-0.0431,0.2416,-0.0248,-0.8977,0.2007,0.1299],[-0.0191,0.0256,-0.0306,-0.0365,-0.0512,0.0002,-0.0074,-0.073,0.5684,0.0914,-0.7657,-0.4164,0.3826,0.0222,0.29,0.0067,-0.8973,0.1965,0.0944],[-0.0186,0.0195,0.0025,-0.0536,-0.0632,-0.008,0.0006,-0.1312,0.5779,0.0114,-0.7974,-0.1752,0.4549,0.114,0.3603,0.0469,-0.8914,0.1851,0.0502],[-0.0183,0.015,0.0229,-0.0535,-0.0697,-0.012,0.0005,-0.1875,0.5956,-0.0538,-0.8224,0.0198,0.4874,0.1765,0.4281,0.0784,-0.8871,0.1856,0.0144],[-0.0166,0.0126,0.039,-0.065,-0.0658,-0.0108,-0.0023,-0.2331,0.5918,-0.124,-0.8437,0.2171,0.5114,0.245,0.4799,0.1091,-0.8839,0.1746,-0.0445],[-0.0156,0.0092,0.0613,-0.0768,-0.0666,-0.0084,0.0028,-0.2874,0.5983,-0.1931,-0.857,0.4177,0.5227,0.3148,0.5186,0.1411,-0.8803,0.1672,-0.1132],[-0.0128,0.004,0.0791,-0.0872,-0.0611,-0.0022,-0.0026,-0.3343,0.5646,-0.2779,-0.8559,0.6722,0.5439,0.3891,0.5823,0.1847,-0.8736,0.1475,-0.269],[-0.0117,-0.0009,0.0906,-0.1008,-0.0598,-0.0023,0.0151,-0.3597,0.5181,-0.3229,-0.8458,0.8175,0.5784,0.4359,0.6201,0.2176,-0.8625,0.1151,-0.3099],[-0.0094,-0.0054,0.0929,-0.1014,-0.0616,-0.0009,0.0231,-0.3757,0.4655,-0.3458,-0.8374,0.8917,0.6034,0.4669,0.6588,0.2518,-0.8509,0.072,-0.3546],[-0.0082,-0.012,0.09,-0.1126,-0.0578,-0.0006,0.0227,-0.3833,0.4097,-0.3419,-0.8391,0.8516,0.5992,0.488,0.6979,0.2849,-0.8362,0.0146,-0.3997],[-0.0048,-0.0202,0.0819,-0.1057,-0.0701,-0.0043,0.0327,-0.377,0.3339,-0.308,-0.8458,0.6727,0.5817,0.4884,0.7511,0.329,-0.8163,-0.101,-0.462],[-0.0022,-0.0223,0.0883,-0.1079,-0.08,-0.0107,0.0478,-0.3668,0.2933,-0.2807,-0.8493,0.4932,0.5722,0.4705,0.7955,0.3598,-0.7997,-0.2326,-0.5053],[0.002,-0.0222,0.0989,-0.084,-0.078,-0.0134,0.0554,-0.3557,0.2676,-0.2546,-0.8498,0.3629,0.5555,0.4441,0.8277,0.3855,-0.787,-0.4549,-0.5427],[0.0051,-0.0214,0.1075,-0.0256,-0.0773,-0.0168,0.0533,-0.339,0.2497,-0.2206,-0.8494,0.3207,0.5196,0.4129,0.846,0.3969,-0.7621,-0.7059,-0.3526],[0.0107,-0.0175,0.1223,0.0253,-0.0626,-0.0213,0.0503,-0.3225,0.2534,-0.1724,-0.8531,0.3004,0.4497,0.3593,0.8491,0.3854,-0.727,-0.9969,-0.2091],[0.0126,-0.0122,0.143,0.0387,-0.0434,-0.0233,0.0427,-0.3065,0.2667,-0.1399,-0.8585,0.2839,0.393,0.3181,0.8258,0.36,-0.7069,-1.1018,-0.1],[0.0147,-0.0054,0.15,0.0562,-0.0212,-0.0222,0.0341,-0.2799,0.2774,-0.1089,-0.8644,0.2919,0.328,0.2799,0.7805,0.3241,-0.6957,-1.0872,0.0128],[0.0177,-0.0001,0.1431,0.0693,0.011,-0.0191,0.0321,-0.2517,0.2868,-0.0785,-0.8692,0.2801,0.264,0.2478,0.7123,0.2822,-0.6965,-1.0209,0.1186],[0.0177,0.0071,0.1104,0.0498,0.0404,-0.0153,0.0301,-0.1973,0.3108,-0.0338,-0.8759,0.2936,0.1846,0.1915,0.6223,0.2247,-0.7099,-0.8443,0.2314],[0.019,0.0098,0.0958,0.0411,0.0588,-0.0098,0.0304,-0.1586,0.3502,-0.0056,-0.8774,0.2771,0.1404,0.1465,0.5584,0.1739,-0.7276,-0.674,0.3183],[0.0225,0.0075,0.0705,0.0554,0.0718,-0.0059,-0.019,-0.1245,0.4054,0.0078,-0.8742,0.2729,0.1311,0.0893,0.5068,0.0987,-0.7526,-0.5223,0.4343],[0.019,0.0088,0.0469,0.0425,0.0755,-0.0015,-0.0011,-0.0884,0.4613,0.0481,-0.8728,0.2548,0.0804,0.0276,0.4576,0.0517,-0.7759,-0.3518,0.4704],[0.0171,0.0093,0.0107,0.0433,0.0742,-0.0025,0.0002,-0.0368,0.5505,0.0844,-0.8706,0.2228,0.026,-0.0519,0.3768,-0.0394,-0.8119,-0.1019,0.5335],[0.0167,0.0088,-0.013,0.0514,0.0692,-0.0035,-0.0179,-0.0001,0.6087,0.1109,-0.8685,0.1992,-0.0216,-0.1138,0.3243,-0.1168,-0.8375,0.0921,0.5621],[0.0155,0.0071,-0.0401,0.0703,0.057,-0.004,-0.0263,0.0375,0.6675,0.1379,-0.864,0.1806,-0.0678,-0.1715,0.2738,-0.1964,-0.8563,0.264,0.57],[0.014,0.0058,-0.0629,0.077,0.0494,-0.0043,-0.039,0.064,0.7269,0.166,-0.8592,0.149,-0.1106,-0.2294,0.2339,-0.2728,-0.8626,0.4476,0.5616],[0.0106,0.0021,-0.0944,0.0696,0.0361,-0.0043,-0.0316,0.1133,0.7818,0.2049,-0.8539,0.0952,-0.1766,-0.2864,0.1774,-0.3535,-0.8521,0.6836,0.5521],[0.0079,-0.0019,-0.1057,0.0897,0.0369,-0.0067,-0.0244,0.1375,0.8193,0.234,-0.8474,0.0374,-0.2471,-0.3273,0.1467,-0.391,-0.8406,0.7448,0.576]],[[0.0021,-0.0396,-0.0327,0.076,-0.0175,-0.0499,-0.0333,-0.2008,1.7506,0.1697,-0.8219,0.623,0.0858,-0.6002,1.7085,0.1654,-0.4891,-0.7468,0.5371],[0.0032,-0.0329,-0.0857,0.0892,0.0234,-0.0462,-0.0347,-0.165,1.7999,0.2179,-0.8147,0.5406,0.0028,-0.6297,1.7206,0.1339,-0.5228,-0.5918,0.6045],[0.0005,-0.0192,-0.0853,0.0941,0.073,-0.0381,-0.0158,-0.1425,1.8623,0.29,-0.8,0.3742,-0.1442,-0.6719,1.7469,0.0814,-0.5875,-0.3221,0.6924],[-0.0021,-0.0121,-0.0685,0.0873,0.0944,-0.0348,-0.0015,-0.1276,1.8893,0.3308,-0.7907,0.2382,-0.2387,-0.6971,1.7596,0.0514,-0.6288,-0.1551,0.7185],[-0.002,-0.0029,-0.0409,0.0854,0.1132,-0.03,0.004,-0.1172,1.9046,0.364,-0.7815,0.0292,-0.3401,-0.7231,1.7785,0.0073,-0.6749,0.012,0.7446],[-0.002,0.0058,-0.0181,0.0773,0.1249,-0.0238,0.0224,-0.1181,1.9179,0.3971,-0.7711,-0.1312,-0.4632,-0.7459,1.7913,-0.0393,-0.7206,0.1925,0.7481],[-0.0028,0.0161,0.0025,0.0769,0.1543,-0.0052,0.0489,-0.1292,1.941,0.4399,-0.7471,-0.3705,-0.6179,-0.7665,1.8172,-0.1079,-0.7805,0.438,0.7218],[-0.0022,0.0224,0.0054,0.0762,0.1622,0.0024,0.0468,-0.1341,1.9337,0.4662,-0.7288,-0.4634,-0.6408,-0.7742,1.8385,-0.1618,-0.8124,0.5772,0.6978],[-0.0011,0.023,0.0094,0.0856,0.1698,0.0092,0.0394,-0.1486,1.9225,0.488,-0.7001,-0.526,-0.5645,-0.769,1.8545,-0.2113,-0.8355,0.708,0.663],[0.0003,0.0233,-0.0298,0.1047,0.1703,0.0124,0.0308,-0.1709,1.9006,0.5047,-0.6727,-0.5934,-0.522,-0.7504,1.8615,-0.2484,-0.8522,0.8242,0.6157],[0.0012,0.0159,0.0469,0.0979,0.1654,0.0185,0.041,-0.2088,1.8484,0.5175,-0.6199,-0.7476,-0.4757,-0.7065,1.8603,-0.2704,-0.8626,0.9584,0.5613],[0.0016,0.0114,0.0418,0.0888,0.1628,0.0253,0.0351,-0.2392,1.7956,0.5118,-0.5905,-0.8682,-0.4107,-0.667,1.8598,-0.2644,-0.8692,0.978,0.5195],[0.0019,0.0028,0.0368,0.0721,0.1577,0.0334,0.0305,-0.2652,1.7317,0.4976,-0.56,-0.9712,-0.3377,-0.6195,1.8605,-0.2465,-0.8751,0.9432,0.479],[0.0023,-0.0074,0.0435,0.0489,0.1477,0.0378,0.0306,-0.2897,1.6659,0.4779,-0.5295,-1.0543,-0.2667,-0.5653,1.8718,-0.2137,-0.8767,0.9457,0.4603],[0.0017,-0.0223,0.0768,0.0374,0.129,0.0425,0.0284,-0.3308,1.5707,0.4341,-0.4914,-1.1193,-0.1509,-0.459,1.8932,-0.1347,-0.8713,0.9369,0.4459],[0.0011,-0.0296,0.0811,0.0029,0.1183,0.0457,0.012,-0.372,1.5204,0.3971,-0.4759,-1.1645,-0.0611,-0.3747,1.9057,-0.0859,-0.8623,0.9203,0.421],[0.0025,-0.0346,0.0593,-0.0556,0.1174,0.0479,-0.0077,-0.425,1.4803,0.3493,-0.4773,-1.1863,0.0672,-0.2814,1.9125,-0.0369,-0.8543,0.9098,0.3727],[0.0011,-0.0367,0.0529,-0.0427,0.1075,0.046,-0.0207,-0.4762,1.4456,0.3057,-0.483,-1.1423,0.1841,-0.1871,1.9101,0.0139,-0.853,0.8841,0.3105],[-0.0005,-0.0339,0.0303,-0.0335,0.0748,0.0517,-0.0308,-0.5406,1.4354,0.246,-0.5077,-1.0007,0.3449,-0.0735,1.9252,0.0921,-0.8476,0.8134,0.1956],[-0.0015,-0.0285,0.0278,-0.0581,0.0388,0.0502,-0.0362,-0.576,1.4414,0.2101,-0.5341,-0.8306,0.4334,-0.0251,1.9516,0.1399,-0.8416,0.7415,0.1129],[-0.0009,-0.0194,0.0429,-0.0626,0.0045,0.0487,-0.041,-0.6097,1.4472,0.1679,-0.5696,-0.6703,0.5181,0.0154,1.9797,0.1917,-0.8363,0.6539,0.0168],[-0.0036,-0.0091,0.0756,-0.0976,-0.0297,0.0411,-0.0501,-0.6414,1.455,0.1306,-0.6086,-0.5242,0.5692,0.0414,2.0176,0.2339,-0.8274,0.5409,-0.0653],[0.0015,0.0088,0.0724,-0.074,-0.0805,0.0276,-0.0356,-0.69,1.4718,0.0684,-0.6698,-0.2252,0.6291,0.0741,2.0603,0.2898,-0.8194,0.314,-0.1826],[0.0019,0.0195,0.0693,-0.0665,-0.1029,0.0201,-0.0326,-0.7197,1.4762,0.0214,-0.7107,-0.0419,0.6519,0.0886,2.0923,0.3217,-0.8131,0.1501,-0.2604],[0.0022,0.0289,0.0526,-0.0597,-0.1184,0.0111,-0.0237,-0.7494,1.4815,-0.0302,-0.7485,0.1394,0.6665,0.0962,2.1268,0.3514,-0.8055,0.001,-0.3414],[0.0014,0.0366,0.0354,-0.0585,-0.1322,0.0039,-0.0248,-0.7783,1.4956,-0.0846,-0.7815,0.3121,0.6685,0.1029,2.1518,0.3829,-0.794,-0.1426,-0.4345],[0.0001,0.0474,0.011,-0.0729,-0.1477,-0.0017,-0.0443,-0.8175,1.5037,-0.1611,-0.8209,0.5466,0.6407,0.0961,2.1888,0.4264,-0.77,-0.2718,-0.5958],[-0.0002,0.0509,-0.0001,-0.073,-0.1488,-0.0029,-0.0233,-0.8306,1.5117,-0.2087,-0.8365,0.6703,0.6117,0.0805,2.1968,0.4582,-0.747,-0.3161,-0.6459],[-0.0008,0.0516,-0.008,-0.1022,-0.1547,-0.005,-0.0174,-0.8397,1.5151,-0.247,-0.8463,0.7757,0.5818,0.0597,2.1964,0.486,-0.719,-0.3621,-0.6174],[-0.0015,0.0502,-0.019,-0.1195,-0.1542,-0.0056,-0.0142,-0.8379,1.5335,-0.2722,-0.8503,0.8938,0.5559,0.0287,2.1853,0.5057,-0.6888,-0.4407,-0.5756],[-0.0034,0.044,-0.0287,-0.1125,-0.1546,-0.016,0.006,-0.8178,1.5394,-0.2785,-0.8555,0.9427,0.5098,-0.0401,2.1542,0.5193,-0.637,-0.6231,-0.4931],[-0.0039,0.0365,-0.0441,-0.1058,-0.1556,-0.0213,0.0126,-0.7938,1.5457,-0.2647,-0.8617,0.9215,0.4681,-0.098,2.1232,0.5152,-0.5991,-0.7696,-0.4263],[-0.0041,0.0262,-0.0666,-0.0818,-0.1538,-0.0237,0.0251,-0.7596,1.5526,-0.2381,-0.8685,0.8363,0.4191,-0.1489,2.0819,0.503,-0.558,-0.895,-0.36],[-0.004,0.0127,-0.0704,-0.0745,-0.1513,-0.0255,0.0338,-0.7182,1.563,-0.2021,-0.8746,0.7531,0.3873,-0.2024,2.0362,0.4818,-0.5162,-0.9987,-0.2877],[-0.0018,-0.008,-0.0577,-0.0629,-0.1381,-0.0255,0.0356,-0.6413,1.5971,-0.1251,-0.8752,0.8377,0.3612,-0.2847,1.9628,0.433,-0.4626,-1.0986,-0.1638],[0.0002,-0.0205,-0.0525,-0.0465,-0.1265,-0.0284,0.0249,-0.5743,1.6128,-0.0789,-0.8678,0.8372,0.3498,-0.3343,1.9036,0.3919,-0.4379,-1.149,-0.0715],[0.0021,-0.0305,-0.0514,0.011,-0.1098,-0.0308,0.0187,-0.5014,1.6307,-0.0308,-0.8567,0.8234,0.318,-0.386,1.8474,0.3459,-0.4238,-1.1729,0.0327],[0.0019,-0.0396,-0.0508,0.0784,-0.104,-0.0402,-0.0046,-0.4244,1.6475,0.0149,-0.8453,0.8002,0.2796,-0.4411,1.7912,0.3002,-0.4216,-1.1544,0.1491],[0.0034,-0.0442,-0.0288,0.066,-0.0707,-0.0477,-0.019,-0.3156,1.6795,0.0788,-0.8364,0.7499,0.213,-0.5174,1.7344,0.2365,-0.4377,-1.0166,0.3334],[0.0027,-0.0435,-0.0228,0.054,-0.0462,-0.0533,-0.0121,-0.2538,1.7134,0.1295,-0.8296,0.6921,0.1467,-0.563,1.7154,0.2058,-0.4578,-0.8961,0.4268]]]
const downAxis=new V(0,-1,0),upAxis=new V(0,1,0)
const skinRoot=group(slope)
function joint(parent,name,x=0,y=0,z=0){
let bone=new T.Bone();bone.name=name;parent.add(bone);bone.position.set(x,y,z);return bone}
function suitLeg(l){
let hip=joint(skinRoot,'hip'+l.s),knee=joint(hip,'knee'+l.s,0,-.41),ankle=joint(knee,'ankle'+l.s,0,-.41)
Object.assign(l,{upper:hip,lower:knee,heel:ankle})}
function solveLeg(l,hip,ankle,pole){
let n=ankle.clone().sub(hip),distance=clamp(n.length(),.217,.819)
n.normalize();pole.addScaledVector(n,-pole.dot(n)).normalize()
let top=n.clone().multiplyScalar(distance*.5).addScaledVector(pole,Math.sqrt(.41**2-distance**2*.25))
let bottom=n.multiplyScalar(distance).sub(top)
l.upper.position.copy(hip);l.upper.quaternion.setFromUnitVectors(downAxis,top.normalize())
l.lower.quaternion.setFromUnitVectors(downAxis,bottom.normalize()).premultiply(l.upper.quaternion.clone().invert())
l.heel.quaternion.copy(l.lower.quaternion).premultiply(l.upper.quaternion).invert().multiply(l.boot.quaternion)
let knee=hip.clone().addScaledVector(top,.41),foot_=knee.clone().addScaledVector(bottom,.41);align(l.shin,foot_,knee,.44);align(l.thigh,knee,hip,.46);l.knee.position.copy(knee)}
function frameValue(phase,i,run){
let f=T.MathUtils.euclideanModulo(phase*20,40),n=floor(f),u=f-n
function sample(clip){
let a=clip[(n+39)%40][i],b=clip[n][i],c=clip[(n+1)%40][i],d=clip[(n+2)%40][i]
return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))}
let w=sample(cycles[0]);return w+(sample(cycles[1])-w)*run}
let motion={}
const wrapAngle=a=>Math.atan2(sin(a),cos(a))
function easeValue(k,target,dt,rate){
let old=motion[k]??target
return motion[k]=old+(target-old)*(1-Math.exp(-dt*rate))}
// Paired boot impressions follow the tangent of the snow, in a bounded ring buffer.
const prints=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0x345072,transparent:true,opacity:.27,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),1024)
let imprint=0;prints.frustumCulled=false;prints.count=0;scene.add(prints)
function footfall(f){
impactSound(inside?.13:.085);soundHit(inside?132:83,inside?.066:.036,.128,.57,'triangle')
if(inside||huts.some(a=>abs(f.x-a.x)<2.75&&abs(f.d-a.d+3.9)<1.1))return
let m=new T.Object3D(),forward=sin(f.yaw),down=cos(f.yaw)
let side=(height(f.x+.13*down,f.d-.13*forward)-height(f.x-.13*down,f.d+.13*forward))/.26
for(let j=0;j<8;j++){
let v=(j-3.5)*.04,x=f.x+v*forward,d=f.d+v*down
m.position.set(x,height(x,d)+.014,-d)
m.rotation.set(f.slope,-f.yaw,Math.atan(side),'YXZ')
m.scale.set(j===3?.105:j===0||j===7?.133:.174,.008,.035)
m.updateMatrix();prints.setMatrixAt(imprint++%1024,m.matrix)}
prints.count=min(1024,imprint);prints.instanceMatrix.needsUpdate=true}
function soleSlope(x,d,yaw){
let dx=.15*sin(yaw),dd=.15*cos(yaw)
return clamp(Math.atan((footHeight(x+dx,d+dd)-footHeight(x-dx,d-dd))/.3),-.58,.58)}
function footStep(p,dt,mx,md){
let vx=mx/dt,vd=md/dt,speed=Math.hypot(vx,vd),c=cos(p.yaw),sn=sin(p.yaw)
let omega=wrapAngle(p.yaw-(motion.lastYaw??p.yaw))/dt;motion.lastYaw=p.yaw
let forward=vx*sn+vd*c,side=vx*c-vd*sn
let grade=easeValue('grade',soleSlope(p.x,p.d,p.yaw),dt,9)
let run=easeValue('run',smooth((speed-1.76)/1.93),dt,14)
travel=easeValue('speed',speed,dt,12)
lean=easeValue('side',clamp(side,-2.1,2.1),dt,12);stepDir=easeValue('forward',clamp(forward/max(.25,speed),-1,1),dt,9)
let turning=easeValue('omega',clamp(omega,-4,4),dt,10)
let pivot=abs(turning)>.34,active=speed>.14||pivot
let cadence=1.31+min(1.46,speed*.585)+run*.38+max(0,speed-3)*.2+abs(grade)*.78
if(speed<.14&&pivot)cadence=2.35
motion.state=action?action.job:pick<MOUNT?'unstrap':!active?travel>.16?'stop':'idle':speed<.14?'pivot':run>.54?'run':forward<-.2?'reverse':abs(side)>abs(forward)?'strafe':travel<.52?'start':'walk'
if(speed<.14&&!pivot)motion.settle=(motion.settle||0)+dt
else motion.settle=0
let starting=active&&!motion.walking&&!legs.some(l=>l.sole?.air)
if(starting){
stride=Math.ceil(stride)
if(abs(side)>.1&&((stride%2===0)!==(side>0)))stride++
for(let l of legs)if(l.sole)l.sole.cycle=-2}
motion.walking=active
// At rest both boots are under the hips. Start partway through the first
// step so the supporting boot releases before it trails a full stride.
let launch=starting&&speed>.14
if(launch)stride+=.55
if(active)stride+=dt*cadence
else if(legs.some(l=>l.sole?.air))stride+=dt*3.2
let stance=1.04-.56*run,span=2-stance
for(let l of legs){
let s=l.s,x=p.x+c*s*.121,d=p.d-sn*s*.121
if(!l.sole)l.sole={x,d,yaw:p.yaw,roll:0,up:0,slope:soleSlope(x,d,p.yaw),cycle:-2,ground:footHeight(x,d)}
let f=l.sole,local=stride-(s===1?0:1),cycle=floor(local/2),phase=local-cycle*2
let settle=!active&&!f.air&&motion.settle>.08&&Math.hypot(f.x-x,f.d-d)>.06&&!legs.some(b=>b.sole?.air)
if(!f.air&&((active&&phase<(launch?.64:.47)&&f.cycle!==cycle)||settle)){
Object.assign(f,{air:true,cycle,start:stride,span:settle?.56:launch?.57:span,launch,settle,x0:f.x,d0:f.d,y0:f.ground,yaw0:f.yaw,tilt0:f.slope,goalX:x,goalD:d})}
if(!f.air)continue
if(f.launch)f.span=.57+.35*run
let u=clamp((stride-f.start)/f.span,0,1),k=smooth(u),time=f.settle?0:((1-u)*f.span+stance*.5)/cadence
let lead=p.yaw+clamp(turning*time,-.54,.54)
let dx=vx*time+cos(lead)*s*.121,dd=vd*time-sin(lead)*s*.121
let damp=1-Math.exp(-dt*48)
if(u<.82||!active||speed<.8){
f.goalX+=(p.x+dx-f.goalX)*damp;f.goalD+=(p.d+dd-f.goalD)*damp}
let step=Math.hypot(f.goalX-f.x0,f.goalD-f.d0),weight=min(1,step/.47)
let lateral=s*.03*sin(pi*u)
f.x=f.x0+(f.goalX-f.x0)*k+c*lateral
f.d=f.d0+(f.goalD-f.d0)*k-sn*lateral
f.yaw=f.yaw0+wrapAngle(p.yaw-f.yaw0)*k
let end=footHeight(f.goalX,f.goalD)
f.ground=f.y0+(end-f.y0)*k
f.slope=f.tilt0+(soleSlope(f.goalX,f.goalD,f.yaw)-f.tilt0)*k
let j=s===1?0:6,clock=(s===1?0:1)+u*(.88+.55*run)
let toe=frameValue(clock,11+j,run),rise=clamp(frameValue(clock,10+j,run)+.847,0,.37)
let arch=Math.sin(pi*u)*(f.launch?.68:1)
f.roll=stepDir*toe*.46*arch*weight
f.up=arch*(.043+rise*.61*weight+min(.12,abs(end-f.y0)*.37))
if(u>=1){f.air=false;f.roll=f.up=0;f.ground=end;if(step>.09)footfall(f)}
}
}

function reachArm(arm,target,weight){
let {a,fore,s}=arm
let vec=target.clone().sub(torso.position).applyQuaternion(torso.quaternion.clone().invert()).sub(a.position)
let n=vec.clone().normalize(),l=clamp(vec.length(),.12,.657),proj=(.301**2-.36**2+l*l)/(2*l)
let bend=new V(.41*s,-1,.53);bend.addScaledVector(n,-bend.dot(n)).normalize()
let elbow=n.multiplyScalar(proj).addScaledVector(bend,Math.sqrt(max(0,.301**2-proj**2)))
let axis=new V(0,-1,0),q=new T.Quaternion().setFromUnitVectors(axis,elbow.clone().normalize())
let lower=new T.Quaternion().setFromUnitVectors(axis,vec.sub(elbow).normalize())
a.quaternion.slerp(q,weight);fore.quaternion.slerp(q.clone().invert().multiply(lower),weight)}
// ---- Stepping on and off ----
// One timeline, played forwards to get off and backwards to get on. Positions are in the walker's own frame, with the
// board or skis lying where they were left. Both ends ease out of, and into, whatever pose came before.
const MOUNT=3.2
let mountShift=0,held=null
function holdPose(){
if(liftTrip||mode!=='ride'||!arms.length||P.t<.05){held=null;return}
rider.updateWorldMatrix(true,true);let o=new V(P.x,P.y,-P.d),tops=[pelvis,torso,boardRig,...legs.flatMap(l=>[l.boot,l.thigh,l.shin]),...gearRig.skis],rows=[]
for(let n of tops)rows.push([n,n.getWorldPosition(new V()).sub(o),n.getWorldQuaternion(new T.Quaternion()),n.scale.clone(),true])
for(let n of [head,...arms.flatMap(a=>[a.a,a.fore])])rows.push([n,n.position.clone(),n.quaternion.clone(),n.scale.clone(),false])
held={age:0,rows}}
function easePose(dt){
if(!held)return
held.age+=dt;let k=smooth(held.age/.22);if(k>=1){held=null;return}
rider.updateWorldMatrix(true,true);let o=new V(P.x,P.y,-P.d),turn=rider.getWorldQuaternion(new T.Quaternion()).invert()
let now=held.rows.map(r=>r[4]?[r[0].getWorldPosition(new V()),r[0].getWorldQuaternion(new T.Quaternion())]:null)
held.rows.forEach(([n,p,q,s,top],i)=>{
if(top){n.position.copy(rider.worldToLocal(p.clone().add(o).lerp(now[i][0],k)));n.quaternion.copy(turn).multiply(q.clone().slerp(now[i][1],k))}
else n.quaternion.copy(q.clone().slerp(n.quaternion,k))
if(n!==boardRig)n.scale.lerpVectors(s,n.scale.clone(),k)})}
const swell=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)))
const carryGrip=()=>ground==='ski'?1:-1
function bundlePoles(){
let g=gearRig,on=ground==='ski';for(let i of [0,1]){let q=g.loose[i];q.visible=on;if(!on)continue
let s=i?1:-1;q.position.set(.52,.022,.082*s).applyQuaternion(boardRig.quaternion).add(boardRig.position);q.quaternion.copy(boardRig.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(0,-pi/2,0)))}}
function walkRig(p,t,dt){
if(pick>=MOUNT){carryRig(p,t,dt);bundlePoles();return}
let ski=ground==='ski',u=pick,ox=ski?-.42:-.40,k=smooth((u-1.2)/1.7),c=cos(p.yaw),sn=sin(p.yaw)
// The walker's own position moves with him as he steps clear.
let dk=k-mountShift;mountShift=k;p.x+=ox*c*dk;p.d-=ox*sn*dk;p.y=footHeight(p.x,p.d)
let B=-ox*k,F=ox*(1-k)
// Where he will be standing with the gear in hand.
let real=pick;for(let l of legs)l.sole=null
pick=99;carryRig(p,t,dt);pick=real
let shift=new V(F,0,0),W={hip:pelvis.position.clone().add(shift),hq:pelvis.quaternion.clone(),tq:torso.quaternion.clone(),head:head.quaternion.clone(),arms:arms.map(a=>[a.a.quaternion.clone(),a.fore.quaternion.clone()]),boots:legs.map(l=>[l.boot.position.clone().add(shift),l.boot.quaternion.clone()]),gear:boardRig.position.clone().add(shift),gq:boardRig.quaternion.clone()}
let hR=footHeight(p.x+.5*c,p.d-.5*sn)-footHeight(p.x-.5*c,p.d+.5*sn),hF=footHeight(p.x+.5*sn,p.d+.5*c)-footHeight(p.x-.5*sn,p.d-.5*c)
let lie=new T.Quaternion().setFromUnitVectors(upAxis,new V(-hR,1,hF).normalize()),spin=a=>new T.Quaternion().setFromAxisAngle(upAxis,a),floor_=(x,z)=>hR*x-hF*z
let theta=ski?0:1.395,rest=new V(B,floor_(B,0)+.009,0),flat=lie.clone().multiply(spin(ski?-pi/2:theta))
// Feet: out of the bindings one at a time, down beside the gear, then a small shuffle square.
let first=ski?-1:1,outA=smooth((u-(ski?.66:.78))/.50),outB=smooth((u-(ski?1.12:1.42))/.50),lifts={}
let face=theta*(1-smooth((u-1.35)/.95)),settle=smooth((u-1.95)/.7)
for(let l of legs){let s=l.s,out=s===first?outA:outB,phi=ski?0:.95*(1-settle),yaw0=ski?0:theta-s*.25
let on=(ski?new V(s*.112,.014,0):new V(s*.296,.004,0)).applyQuaternion(ski?lie:flat).add(rest)
let x=B+ox+s*.135*cos(phi),z=-s*.135*sin(phi)-(ski?.03*s:0),off=new V(x,floor_(x,z)-.047,z)
let shuffle=s===first?swell(u,1.9,2.1,2.12,2.32):swell(u,2.2,2.4,2.42,2.62)
let arc=sin(pi*out);lifts[s]=arc
l.boot.position.copy(on).lerp(off,out);l.boot.position.y+=(ski?.17:.15)*arc+(ski?0:.045*shuffle)
l.boot.quaternion.copy(lie).multiply(spin(yaw0*(1-out)+phi*out)).multiply(new T.Quaternion().setFromAxisAngle(new V(1,0,0),-.42*sin(pi*min(1,out*1.35))*(out<.75?1:.4)))}
// Body: over whichever foot is carrying him, folding at hip and knee to reach the straps.
let reachF=ski?0:swell(u,.05,.34,.62,.92),reachB=ski?0:swell(u,.98,1.20,1.36,1.62),drop_=ski?swell(u,.06,.38,.54,.80):0,grab=swell(u,ski?1.62:1.90,ski?2.0:2.24,ski?2.16:2.36,3.1)
let fold=max(.18*(1-smooth(u/.5)),.92*reachF,.86*reachB,.62*drop_,.98*grab,.20*max(lifts[1],lifts[-1]))
let mid=new V();for(let l of legs)mid.addScaledVector(l.boot.position,.5)
for(let l of legs)mid.addScaledVector(l.boot.position.clone().sub(mid),-.42*lifts[l.s])
let dirX=-sin(face),dirZ=-cos(face),h=.915-.37*fold+floor_(mid.x,mid.z)
let hip=new V(mid.x-dirX*.13*fold,h,mid.z-dirZ*.13*fold)
let sway=-.20*reachF+.20*reachB-.26*grab,twist=-.38*reachF+.38*reachB-.22*grab,lean_=-.06-.98*fold+.12*grab
let hq=new T.Quaternion().setFromEuler(new T.Euler(-.22*fold,face,.35*sway,'YXZ')),tq=new T.Quaternion().setFromEuler(new T.Euler(lean_,face+twist,sway,'YXZ'))
let w=smooth((u-2.35)/.82),carry=smooth((u-(ski?2.12:2.30))/.88)
for(let i of [0,1]){let l=legs[i];l.boot.position.lerp(W.boots[i][0],w);l.boot.quaternion.slerp(W.boots[i][1],w)}
pelvis.position.copy(hip).lerp(W.hip,w);pelvis.quaternion.copy(hq).slerp(W.hq,w)
for(let l of legs){l.ankle=new V(0,.171,.018).applyQuaternion(l.boot.quaternion).add(l.boot.position);l.socket=new V(l.s*.112,0,0).applyQuaternion(pelvis.quaternion)
let n=(l.ankle.x-pelvis.position.x-l.socket.x)**2+(l.ankle.z-pelvis.position.z-l.socket.z)**2;pelvis.position.y=min(pelvis.position.y,l.ankle.y-l.socket.y+Math.sqrt(max(.10,.806**2-n)))}
torso.position.copy(pelvis.position);torso.quaternion.copy(tq).slerp(W.tq,w)
head.quaternion.setFromEuler(new T.Euler(-lean_*.42-.20*fold,-twist*.35,-sway*.4)).slerp(W.head,w)
for(let l of legs){let b=face*(1-w),toe=new V(0,0,-1).applyQuaternion(l.boot.quaternion);solveLeg(l,l.socket.clone().add(pelvis.position),l.ankle,new V(-sin(b),0,-cos(b)).add(toe).add(new V(l.s*.35*cos(b),0,-l.s*.35*sin(b))))}
// Gear: lies still until it is picked up.
let lift=carry;boardRig.position.copy(rest).lerp(W.gear,lift);boardRig.position.x+=.05*sin(pi*lift);boardRig.position.y+=.05*sin(pi*lift);boardRig.quaternion.copy(flat).slerp(W.gq,lift)
let open=[smooth((u-.44)/.2),smooth((u-1.22)/.2)];for(let l of legs)l.binding.scale.y=ski?1:1-.60*(l.s===first?open[0]:open[1])*(1-lift)
// Hands.
let grip=new V(0,.017,.117*carryGrip()).applyQuaternion(boardRig.quaternion).add(boardRig.position)
if(ski)grip.set(.10,.03,0).applyQuaternion(boardRig.quaternion).add(boardRig.position)
let hold=smooth((u-(ski?1.72:1.98))/.36)
arms.forEach((arm,i)=>{let {a,fore,s}=arm
a.rotation.set(-.12-.30*fold,.08*s,s*(.24+.30*fold+.18*max(lifts[1],lifts[-1])),'ZXY');fore.rotation.set(.42+.35*fold,.02*s,-.1*s)
a.quaternion.slerp(W.arms[i][0],w);fore.quaternion.slerp(W.arms[i][1],w)
let foot_=legs.find(l=>l.s===s),r=s>0?reachF:reachB
if(r>0)reachArm(arm,new V(-.02*s,.16,-.05).applyQuaternion(foot_.boot.quaternion).add(foot_.boot.position),r)
let other=s>0?reachB:reachF;if(other>0){let knee=legs.find(l=>l.s===s);reachArm(arm,knee.shin.localToWorld(new V(0,.44,0)).applyMatrix4(rider.matrixWorld.clone().invert()).add(new V(-sin(face)*.07,.05,-cos(face)*.07)),other*.85)}
if(drop_>0)reachArm(arm,new V(B+s*.30,floor_(B+s*.3,-.12)+.07,-.16),drop_)
if(s>0&&hold>0)reachArm(arm,grip,hold)})
if(!ski){bundlePoles();return}
// Skis slide together base to base before they leave the snow. Poles are laid down first and picked up with them.
let g=gearRig,close=smooth((u-1.62)/.46);g.pair.visible=false;rider.updateWorldMatrix(true,true);let back=rider.matrixWorld.clone().invert()
g.skis.forEach((q,i)=>{let s=i?1:-1;q.visible=true
let apart=new V(s*.112,0,0).applyQuaternion(lie).add(rest),pair=new V(0,.02+s*.012,0).applyQuaternion(boardRig.quaternion).add(boardRig.position)
let pq=boardRig.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0,pi/2,s>0?0:pi,'YXZ')))
q.position.copy(apart).lerp(pair,close);q.position.y+=.05*sin(pi*close);q.quaternion.copy(lie).slerp(pq,close)})
bundlePoles();let down=smooth((u-.36)/.26);for(let q of g.poles)q.visible=u<.36
g.loose.forEach((q,i)=>{q.visible=u>=.36;let s=i?1:-1,m=g.poles[i].matrixWorld.clone().premultiply(back),hp=new V(),hr=new T.Quaternion(),hs=new V();m.decompose(hp,hr,hs)
let laid=new V(B+s*.30,floor_(B+s*.3,-.1)+.02,-.10),lq=lie.clone().multiply(spin(pi)),fp=q.position.clone(),fr=q.quaternion.clone()
q.position.copy(hp).lerp(laid,down).lerp(fp,close);q.quaternion.copy(hr).slerp(lq,down).slerp(fr,close)})}
function carryRig(p,t,dt){
let run=motion.run||0,gait=smooth(travel/1.21),grade=motion.grade||0
let key=i=>frameValue(stride,i,run)*gait
let wave=key(2)*8*stepDir,shift=key(0)*1.22+.008*lean
let m=action,u=m?.t||0,job=m?.job,reach=smooth(u/.32)*smooth((1-u)/.32)
let door=job==='door'||job==='deck',serve=job==='cocoa'||job==='put',rack=job==='rack'
let drink=job==='sip'?smooth(u/.35)*smooth((1-u)/.32):0
let clip=(start,length)=>smooth((pick-start)/length)
let releaseA=clip(.42,.33),releaseB=clip(1.04,.34),lift=clip(1.87,.73)
let plantA=clip(2.03,.29),plantB=clip(2.34,.29)
let moveOff=.345*(clip(.49,.99)-clip(2.02,.6))
let buckleA=clip(.02,.31)*(1-clip(.46,.28)),buckleB=clip(.78,.28)*(1-clip(1.12,.29))
let squat=clip(.02,.34)*(1-clip(1.94,.65))*(.74+.26*clip(1.4,.35)+.095*(buckleA+buckleB))
let bend=(rack?.55:serve?.46:door?.26:0)*reach
let c=cos(p.yaw),sn=sin(p.yaw)
slope.rotation.set(0,-p.yaw,0);rider.position.set(0,0,0);rider.rotation.set(0,0,0)
let hipYaw=key(2)*stepDir+.14*lean,hipRoll=key(3)*.54
let h=.925-.029*gait+key(1)*.76-.032*run+.004*sin(t*2.1)-.351*squat-.112*bend-.06*abs(grade)
let lateral=shift+.083*squat-moveOff-.045*buckleB,depth=.112*squat+.052*bend+.18*grade*gait
for(let l of legs){
let {s,boot,sole:f}=l,release=s===1?releaseA:releaseB
let x=f?f.x-p.x:0,d=f?f.d-p.d:0
let ang=f?wrapAngle(f.yaw-p.yaw):0
let toeOff=f&&!f.air?smooth(((-sn*x-c*d)*stepDir-.18)/.24)*-.32*stepDir*gait:0
let tilt=f?f.slope+f.roll+toeOff:0
let ground=f?clamp(f.ground-p.y,-.38,.38):0
let baseY=inside?(abs(x+p.x-inside.x)<1.6&&abs(p.d+d-inside.d+.25)<1.7?.008:-.034):-.049
let rise=(f?.up||0)+ground+baseY+.15*abs(sin((f?.roll||0)+toeOff))
boot.position.set(f?c*x-sn*d:s*.121,rise,-sn*x-c*d)
let adjust=s===1?plantA:plantB
boot.position.x-=.345*(1-adjust)
boot.position.y+=.076*sin(pi*adjust)
boot.position.lerp(new V(0,.012-s*.296*Math.tan(grade),.296*s),1-release)
boot.position.y+=.152*sin(pi*release)
boot.rotation.set(tilt*release,-s*.079-ang*release-(pi/2+s*.17)*(1-release),grade*(1-release),'YXZ')
l.ankle=new V(0,.171,.018).applyQuaternion(boot.quaternion).add(boot.position)
l.socket=new V(s*.114,0,0).applyEuler(new T.Euler(0,hipYaw,hipRoll))
if(f?.air&&pick>=MOUNT){
let delta=l.ankle.clone().sub(l.socket).sub(new V(lateral,h,depth))
if(delta.length()>.82){
let correction=delta.clone().setLength(.82).sub(delta)
correction.multiplyScalar(smooth(f.up/.06));l.ankle.add(correction);boot.position.add(correction)}}
let range=(l.ankle.x-lateral-l.socket.x)**2+(l.ankle.z-depth-l.socket.z)**2
h=min(h,l.ankle.y-l.socket.y+Math.sqrt(max(.29,.817**2-range)))
}
h=min(h+.012,easeValue('hipHeight',h,dt,18))
pelvis.position.set(lateral,h,depth);pelvis.rotation.set(0,hipYaw,hipRoll)
torso.position.copy(pelvis.position)
let twist=key(4)*stepDir-.087*lean-.056*(motion.omega||0)
let leanPitch=-.057-.061*gait-.142*run+key(6)-.92*squat-bend-.34*grade*gait
torso.rotation.set(leanPitch,twist-.63*squat+.89*buckleB,key(5)*.87-.30*squat-.041*lean-.031*(motion.omega||0),'YXZ')
head.rotation.set(-leanPitch*.76-.23*squat-.12*bend+.037*drink-lookPitch*.41,-twist*.61+.027*sin(t*1.3)-.06*(motion.omega||0),-.5*torso.rotation.z)
for(let l of legs){
let rel=l.s===1?releaseA:releaseB
solveLeg(l,l.socket.add(pelvis.position),l.ankle,new V(.14*l.s+.64*(1-rel)+.1*lean,0,-.84))
}

let tight=0
if(nearHut){
let u=p.x-nearHut.x,v=p.d-nearHut.d
if(abs(u)<4.45&&v> -4.9&&v<11.42){
let gap=min(abs(v-11.25),abs(v+3),abs(v-7.8),abs(v-6.75)+max(0,-u-1),abs(u-3.84),abs(u+3.84))
if(v> -2.8&&v<2.56)gap=min(gap,1.53-abs(u))
if(u< -1.21)gap=min(gap,abs(v-3.48))
tight=smooth((1.48-gap)/.9)}}
tight=easeValue('tuckBoard',tight,dt,13)
let carrySide=.422+shift+.018*run-.076*tight
if(nearHut&&tight>.02){
// Sample the board side against the passage and furnishings before the rider turns.
let u=p.x-nearHut.x,v=p.d-nearHut.d
for(let reach=.19;reach<.62;reach+=.04){
let x=u+reach*c,z=v-reach*sn
if((abs(v+3)<.39&&abs(x)>.78)||(abs(v-7.8)<.4&&abs(x+2.47)>.91)||
(v> -3&&v<11.26&&(abs(x)>3.72||z>11.08||z< -2.91&&abs(x)>.82||
z>1.9&&z<3.62&&x< -1.48||z>6.36&&z<7.88&&x> -1.21||
abs(z)<1.5&&(x< -1.71||x>1.71)))){
carrySide=min(carrySide,max(.278,reach-.155));break}}}
carrySide=easeValue('clearance',carrySide,dt,17)
let inertia=easeValue('boardTrail',clamp(travel*.038,0,.115),dt,5)
let hand=new V(carrySide-moveOff,.845+key(1)*.4-.05*run+.20*tight,-.13+inertia+.043*wave-.09*tight)
let local=(x,y,d)=>new V(c*x-sn*d,y,-sn*x-c*d)
let item=(x,y,d)=>local(inside.x+x-p.x,y+inside.y-p.y-.006,inside.d+d-p.d)
let grip=clip(1.45,.38)
let start=new V(0,.009,0)
for(let l of legs)l.binding.scale.y=.38+.62*((l.s===1?1-releaseA:1-releaseB)+lift)
boardRig.position.copy(start).lerp(hand,lift);boardRig.position.y-=.126*lift
let nose=carryGrip()
boardRig.rotation.set((-.19-1.14*tight)*lift+.03*wave+(1-lift)*clamp(Math.atan(footHeight(p.x+sn*.66,p.d+c*.66)-footHeight(p.x-sn*.66,p.d-c*.66))*.76,-.54,.54),-nose*pi/2,-pi/2*lift,'XZY')
boardRig.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new V(0,1,0),(.178-.15*tight-.033*(motion.omega||0))*lift))
let grabPoint=new V(0,.017,.117*nose)
let rotatedGrip=grabPoint.clone().applyQuaternion(boardRig.quaternion)
boardRig.position.copy(start).lerp(hand.clone().sub(rotatedGrip),lift)
boardRig.position.x+=.045*sin(pi*lift)
hand.copy(boardRig.position).add(rotatedGrip)
if((stow>0||rack)&&inside){
let slot=standSlot(0)
let q=slot.q.premultiply(new T.Quaternion().setFromAxisAngle(upAxis,p.yaw));if(nose<0)q.multiply(new T.Quaternion().setFromAxisAngle(upAxis,pi))
// Rotate in front of the pegs, slide in above the lip, then lower into the cradle.
// Taking the board back uses the same path in reverse.
let align=smooth(stow/.65),insert=smooth((stow-.53)/.39),land=smooth((stow-.85)/.15)
let dest=item(slot.x,slot.y+.132*(1-land),slot.d-.275*(1-insert))
boardRig.position.lerp(dest,align)
boardRig.quaternion.slerp(q,align)

hand.copy(boardRig.position).add(grabPoint.clone().applyQuaternion(boardRig.quaternion))
grip=rack?(m.take?smooth(u/.24):smooth((1-u)/.25)):0}
let mugHand=holding?1:0
cup.visible=holding
cup.position.set(-.34+.31*drink,1.061+.271*drink-.02*wave**2,-.38+.045*drink)
cup.rotation.set(.54*drink,serve?.32*(1-smooth((u-.3)/.4)):0,0)
if(serve){
let take=job==='cocoa',f=take?smooth((u-.36)/.4):1-smooth((u-.24)/.43)
cup.position.lerp(item(-2.48,1.055,3.48),1-f)
cup.position.y+=.127*sin(pi*f);cup.rotation.y=wrapAngle(p.yaw)*(1-f)
mugHand=take?smooth(u/.36):smooth((1-u)/.33)}
let left=cup.position.clone().add(new V(-.087,.078,0).applyQuaternion(cup.quaternion))
if(door){
let q=m.a.hinge.rotation.y
let press=job==='door'?local(m.a.x-.81+.62*cos(q)-p.x,m.a.y+1.11-p.y,m.a.d-3+.62*sin(q)-p.d):
local(m.a.x+m.a.glass.position.x+clamp(p.x-m.a.x+2.47-.26,-.75,.75)-p.x,1.17,m.a.d+7.69-p.d)
let release=1-smooth((u-.36)/.29)
press.lerp(new V(-.25,1.15,-.48),1-release)
if(holding&&park){hand.lerp(press,reach);grip=max(grip,reach)}
else if(!holding){left=press;mugHand=reach}
else{cup.position.z-=.14*reach;left.z-=.14*reach}}

for(let [j,v] of cup.userData.vapor.entries()){
let k=(t*.63+j/6)%1;v.position.set(.036*sin(9*k+j),.167+.223*k,.023*cos(j+k*6));v.material.opacity=.29*sin(pi*k)}
for(let arm of arms){
let {a,fore,s}=arm
let j=s===1?0:6,flex=clamp(key(8+j)*.8+(1-gait)*.34,.23,1.68)
a.rotation.set(-.145*(1-gait)+key(7+j)*.86*stepDir-.064*gait-.15*squat,.08*s,s*(.182+.067*gait+.26*squat),'ZXY')
fore.rotation.set(flex,.02*s,-.1*s)
if(s===1&&buckleA>0)reachArm(arm,new V(.065,.13,.245),buckleA)
if(s===-1&&buckleB>0)reachArm(arm,new V(-.05,.13,-.28),buckleB)
if(s===1&&grip>0)reachArm(arm,hand,grip)
else if(s===-1&&mugHand)reachArm(arm,left,mugHand)}
}

function followWalker(p,dt){
let target=p.yaw+(motion.orbit||0),angle=motion.facing??target
let delta=wrapAngle(target-angle)
motion.facing=angle+=clamp(delta*(1-Math.exp(-dt*(dragLook?23:14))),-dt*5.2,dt*5.2)
let pitch=easeValue('pitch',clamp(.24-lookPitch,-.18,.92),dt,18)
let dx=sin(angle),dz=cos(angle)
let length=easeValue('followDistance',inside?2.49:3.18,dt,5.6)
let side=easeValue('shoulder',(inside?.23:.34)*cos(motion.orbit||0),dt,6)
let eye=easeValue('eye',p.y,dt,12)
let anchor=eye+1.08,desired=length*cos(pitch)
let rx=-dx+side/desired*dz,rd=-dz-side/desired*dx
// Test the whole path to the lens, including the shoulder offset.
// Shorten the path progressively near corners, before the sightline is obstructed.
let limit=desired,ceiling=Infinity
for(let h of huts){
let u=p.x-h.x,v=p.d-h.d
if(abs(u)>8||v< -7||v>15)continue
function obstacle(x0,x1,z0,z1){
let nx=u-clamp(u,x0,x1),nd=v-clamp(v,z0,z1)
let clearance=0
let x=u+rx*limit,d=v+rd*limit
if(min(x,u)>x1+.55||max(x,u)<x0-.55||min(d,v)>z1+.55||max(d,v)<z0-.55)return
for(let r=.06;r<=limit+.01;r+=.06){
let a=u+rx*r,b=v+rd*r
let gap=Math.hypot(max(0,x0-a,a-x1),max(0,z0-b,b-z1))
if(gap<.57){
let relief=(1-smooth((r-.12)/1.45))*smooth((gap-.12)/.2)
limit=min(limit,max(.045,r-.14+(gap-.12)*3.2+relief*desired))
}
}}
for(let sign of [-1,1]){
obstacle(sign*3.96-.105,sign*3.96+.105,-3.1,7.94)
obstacle(sign*3.9-.1,sign*3.9+.1,7.94,11.35)}
obstacle(-4,-.8,-3.11,-2.89);obstacle(.8,4,-3.11,-2.89)
if(abs(h.hinge?.rotation.y||0)<1.48)obstacle(-.81,.81,-3.1,-2.9)
obstacle(-4,-3.39,7.7,7.91);obstacle(-1.56,4,7.7,7.91)
if(!h.slide)obstacle(-3.39,-1.56,7.65,7.78)
obstacle(-1.17,1.17,6.45,7.7);obstacle(boardStand.x-.31,boardStand.x+3*boardStand.pitch+.31,boardStand.d-.32,7.7)
obstacle(-3.65,-1.47,2.19,3.54)
if(h.type===1)obstacle(2.27,3.78,-1.76,1.76)
let x=u+rx*limit,d=v+rd*limit
if(abs(x)<4.42&&d> -3.7&&d<8.52)ceiling=h.y+2.78
if(abs(x)<1.1&&abs(d+3)<.64)ceiling=min(ceiling,h.y+2.24)
}
let prev=rig.boom??limit
rig.boom=min(limit,prev+(limit-prev)*(1-Math.exp(-dt*6.4)))
let r=rig.boom,k=smooth((r-.1)/1.95)
let x=p.x+rx*r,d=p.d+rd*r
let ground=height(x,d)+.38
let desiredY=anchor+length*sin(pitch)
let rise=max(0,1.57-length*sin(pitch))*(1-k)
let y=max(ground,anchor+1.28*(1-k),min(ceiling,easeValue('lensY',min(ceiling,desiredY+rise),dt,14)))
cam.position.set(x,y,-d)
cam.fov=easeValue('lens',wide?73:64,dt,8)
let offset=side*r/desired
cam.lookAt(p.x+offset*dz+.12*dx,anchor,-p.d+offset*dx-.12*dz)
blendCamera(p,dt)
cam.updateProjectionMatrix()
}
function blendCamera(p,dt){
let b=rig.transition
if(!b)return
b.time+=dt
let f=smooth(b.time/(b.span||.46))
let pos=cam.position.clone(),old=b.pos.clone().add(new V(p.x-b.x,p.y-b.y,b.d-p.d))
let center=new V(p.x,p.y+1,-p.d)
let prev=old.sub(center),next=pos.sub(center)
let from=Math.atan2(prev.x,prev.z),to=Math.atan2(next.x,next.z)
let a=from+wrapAngle(to-from)*f,r=Math.hypot(prev.x,prev.z)*(1-f)+Math.hypot(next.x,next.z)*f
cam.position.set(p.x+sin(a)*r,center.y+prev.y*(1-f)+next.y*f,-p.d+cos(a)*r)
cam.quaternion.slerp(b.q,1-f);cam.fov=b.lens+(cam.fov-b.lens)*f
if(f===1)rig.transition=null}
function footPose(t,dt){
let p=P
if(rig.tile!==floor(p.x/48)+','+floor(p.d/48)){stream(p.x,p.d);rig.tile=floor(p.x/48)+','+floor(p.d/48)}
walkRig(p,t,dt);followWalker(p,dt)
baseShadow.set(p.x,p.y,-p.d);sun.target.position.set(p.x,p.y,-p.d);sun.position.set(p.x+39,p.y+24,-p.d-24)
lightingTime.value=t;weather(t,p.x,p.y,p.d);flurry.visible=!inside||deckAt();scenery(p.x,p.d,t)
}
const jobs=['rack','cocoa','put','deck','door']
for(let job of jobs)$(job).onclick=()=>lodgeAction(job)
function walkUI(){
if(chairUI())return
let enabled=exploring()&&!immersive
let any=false
for(let job of jobs){let ok=enabled&&available(job);$(job).hidden=!ok;if(ok)any=true}
$('amenities').hidden=!any
put('rack',park?'B  ·  Pick up board':'B  ·  Rack board')
put('cocoa',holding?'G  ·  Sip cocoa':'G  ·  Take cocoa')
put('deck',deckAt()?'T  ·  Open lodge door':'T  ·  Open balcony door')
put('door',inside?'F  ·  Open exit':'F  ·  Open '+(nearHut?.name||'door'))
$('walk').hidden=!enabled||!!inside||!!action||!!P.air||!!P.crash||foot&&(pick<MOUNT||huts.some(a=>abs(a.x-P.x)<4.6&&P.d-a.d> -3.72&&P.d-a.d<11.74))
put('walk',foot?'X · Ride':'X · Walk')
$('back').hidden=immersive||foot
$('touch').hidden=foot
$('steps').hidden=!foot||immersive
$('speedbox').hidden=foot
$('trailMap').hidden=!!inside||$('trailMap').hidden
$('room').hidden=!foot||!inside
put('room',inside?inside.name+(deckAt()?'  ·  Balcony':'')+'  ·  '+(save.cabinVisits?.length||0)+' / '+huts.length+' visited':'')
if(foot){
$('tips').hidden=false
put('tips','[W][A][S][D] Walk · [Shift] Run · [←][→] Turn')
put('notice',P.t<until?msg:'')}
}
$('lodgeStart').onclick=()=>{start();let a=huts[0];P.x=a.x;P.d=a.d-5.48;P.yaw=0;P.sport=ground;P.y=height(P.x,P.d);toggleFoot();say('Walk up to the door',2)}
$('walk').onclick=toggleFoot
let viewElement=$('view')
viewElement.oncontextmenu=e=>e.preventDefault()
viewElement.addEventListener('wheel',e=>{if(mode==='map'){e.preventDefault();atlas.gr=clamp(atlas.gr*Math.exp(e.deltaY*.0011),110,4200)}},{passive:false})
viewElement.addEventListener('pointerup',e=>mode==='map'&&atlasUp(e));viewElement.addEventListener('pointercancel',e=>{fingers.delete(e.pointerId);grip=null})
viewElement.onpointerdown=e=>{if(mode==='map'){atlasDown(e);return}if(liftTrip&&mode==='ride'){viewElement.setPointerCapture(e.pointerId);liftDrag=[e.clientX,e.clientY];return}if(fitting){viewElement.setPointerCapture(e.pointerId);swipe=[e.clientX,e.clientY];return}if(lens){viewElement.setPointerCapture(e.pointerId);shuttle=[e.clientX,e.clientY];return}if(foot&&pick>=2.65&&!action&&mode==='ride'){viewElement.setPointerCapture(e.pointerId);dragLook=[e.clientX,e.clientY]}}
viewElement.onpointermove=e=>{if(mode==='map'){atlasMove(e);return}if(liftTrip&&liftDrag&&mode==='ride'){liftTrip.angle-=(e.clientX-liftDrag[0])*.006;liftTrip.tilt=clamp(liftTrip.tilt+(e.clientY-liftDrag[1])*.004,-.22,1.02);liftDrag=[e.clientX,e.clientY];return}if(fitting&&swipe){fitting.goal+=(e.clientX-swipe[0])*.009;fitting.tilt=clamp(fitting.tilt+(e.clientY-swipe[1])*.005,-.69,1.25);swipe=[e.clientX,e.clientY];return}if(lens&&shuttle){lens.orbit+=(e.clientX-shuttle[0])*.006;lens.pitch=clamp(lens.pitch+(e.clientY-shuttle[1])*.006,-.28,1.38);shuttle=[e.clientX,e.clientY];return}if(!foot||action||!dragLook||mode!=='ride')return
motion.orbit=wrapAngle((motion.orbit||0)+(e.clientX-dragLook[0])*.0044)
lookPitch=clamp(lookPitch-(e.clientY-dragLook[1])*.0035,-.68,.42)
dragLook=[e.clientX,e.clientY]}
viewElement.onlostpointercapture=()=>{liftDrag=swipe=dragLook=shuttle=null}

function reset(){liftTrip=liftDrag=null;tape.length=0;lastEmission=null;flakeCarry=sprayCursor=0;sprayGeo.attributes.life.array.fill(0);sprayGeo.attributes.life.addUpdateRange(0,sprayN*3);sprayGeo.attributes.life.needsUpdate=true;clearTrip();foot=false;inside=null;nearHut=null;dragLook=null;warm.intensity=0;front=-53;gap=53;escapeTime=0;slide.visible=false;
P={yaw:0,distance:0,edge:0,d:0,x:0,v:14,u:0,y:0,vy:0,t:0,air:0,spin:0,flip:0,grab:0,crash:0,score:0,chain:0,hits:0,falls:0,tricks:0,rail:0,cool:0,boost:0,slip:0,drift:0,g:0,gShock:0,stop:false,soar:0,sport:(chase||!free)&&flight(sport)?ground:sport}
closeGlass();clearRings();ribbonReset();$('wheel').hidden=true
prints.count=imprint=0;trailReset();rig={};keys={};items.forEach(o=>o.used=false);;echo.visible=false;ghost=[];previous=free?[]:save[index]?.path||[];until=0;dtRecord=0
}
let immersive=false,wide=!!save.wide
let ctx,volume,windFilter,edgeSound,edgeFilter,noiseSource
let envAudio
function layers(){
function band(type,hz,q){
let f=ctx.createBiquadFilter(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
f.type=type;f.frequency.value=hz;f.Q.value=q;gain.gain.value=0
noiseSource.connect(f).connect(gain).connect(pan).connect(ctx.destination)
return {f,gain,pan}}
envAudio={snow:band('bandpass',369,.95),high:band('highpass',4400,.3),shelter:band('lowpass',320,.2),fire:band('bandpass',750,.47),next:0}}
function soundHit(hz,vol,duration,ratio=1,kind='sine',delay=0){
if(!ctx||muted||mode!=='ride')return
let o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay
o.type=kind;o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(hz*ratio,t+duration)
g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+duration+.02)}
function spatialBed(t,on,speed,bite,P){
let {snow,high,shelter,fire}=envAudio,soft=P.soft||0
let driving=on&&!foot&&!P.air&&!P.rail?speed:0,pan=clamp(-P.edge*.59,-.9,.9)
snow.f.frequency.setTargetAtTime(260+440*speed+170*bite-140*soft,t,.06)
snow.gain.gain.setTargetAtTime(driving*(.029+.088*soft+.12*bite),t,.06)
high.gain.gain.setTargetAtTime(driving*(1-soft*.92)*(.003+.019*bite)*(.87+.13*sin(P.distance*23)),t,.028)
snow.pan.pan.setTargetAtTime(pan,t,.05);high.pan.pan.setTargetAtTime(pan*.72,t,.035)
let room=inside&&!deckAt()
let wind=(room?.012:index===2?.085:.049)*(.86+.14*sin(P.t*.48))
shelter.gain.gain.setTargetAtTime(on?wind:0,t,.22)
shelter.pan.pan.setTargetAtTime(.36*sin(P.t*.67),t,.19)
let x=inside?inside.x-P.x:0,z=inside?inside.d+6.35-P.d:0
let heat=room&&on?1/(1+.14*(x*x+z*z)):0
fire.pan.pan.setTargetAtTime(room?clamp((x*cos(P.yaw)-z*sin(P.yaw))*.35,-1,1):0,t,.07)
fire.gain.gain.setTargetAtTime(heat*(.055+.011*sin(8*t)),t,.12)
if(on&&t>envAudio.next){
envAudio.next=t+.1+Math.random()*.57
if(heat>.01)soundHit(490+Math.random()*1640,.026*heat,.103,.23,'triangle')
if(P.rail)soundHit(1120,.036,.28,.78,'triangle')
}}
function objectFoley(job){
if(job==='cocoa'||job==='put'){
soundHit(1390,.039,.24,.99);soundHit(2245,.022,.17,.99,'sine',.018)}
else if(job==='sip'){impactSound(.086);soundHit(185,.012,.15,.72)}
else if(job==='door'||job==='deck'){impactSound(.37);soundHit(264,.047,.195,.48,'triangle');soundHit(143,.033,.32,1.54,'sine',.17)}
else if(job==='rack'||job==='ride'){impactSound(.49);soundHit(137,.071,.13,.65,'triangle');soundHit(77,.049,.21,.92,'sine',.081)}
}

function audio(){
if(!ctx){
ctx=new AudioContext()
let buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),data=buffer.getChannelData(0)
for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
noiseSource=ctx.createBufferSource();noiseSource.buffer=buffer;noiseSource.loop=true
windFilter=ctx.createBiquadFilter();windFilter.frequency.value=420;windFilter.Q.value=.3
volume=ctx.createGain();volume.gain.value=0
noiseSource.connect(windFilter).connect(volume).connect(ctx.destination)
edgeFilter=ctx.createBiquadFilter();edgeFilter.type='bandpass';edgeFilter.frequency.value=1700;edgeFilter.Q.value=.78
edgeSound=ctx.createGain();edgeSound.gain.value=0
noiseSource.connect(edgeFilter).connect(edgeSound).connect(ctx.destination)
let bass=ctx.createBiquadFilter();bass.frequency.value=190;bass.Q.value=2
roar=ctx.createGain();roar.gain.value=0;noiseSource.connect(bass).connect(roar).connect(ctx.destination);noiseSource.start();layers()}
ctx.resume()}
function impactSound(strength){
if(!ctx||muted)return
let t=ctx.currentTime,f=ctx.createBiquadFilter(),a=ctx.createGain()
f.frequency.setValueAtTime(1400,t);f.frequency.exponentialRampToValueAtTime(95,t+.18)
a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(.4*strength,t+.012);a.gain.exponentialRampToValueAtTime(.001,t+.39)
noiseSource.connect(f).connect(a).connect(ctx.destination)
setTimeout(()=>{noiseSource.disconnect(f);f.disconnect();a.disconnect()},550)}
function rideAudio(){
if(!volume)return
if(liftTrip){mixRide(P,0,0,false)
let t=ctx.currentTime,level=mode==='ride'&&!muted?.125:0
volume.gain.setTargetAtTime(level,t,.18);windFilter.frequency.setTargetAtTime(395,t,.14)
roar.gain.setTargetAtTime(level*(.32+.11*sin(P.t*4.6)),t,.14);return}
let sound=lens?.sample
mixRide(sound||P,sound?sound.skid:rig.skid,sound?sound.gap:gap,(mode==='ride'||lens?.play)&&!muted)}
function mixRide(P,skid,gap,on){
let speed=clamp(P.v/24,0,1.4),bite=abs(P.edge)*.95+(skid||0)*.94,t=ctx.currentTime
spatialBed(t,on,speed,bite,P)
roar.gain.setTargetAtTime(on&&chase?clamp(17/max(9,gap),.15,.93)*(.83+.15*sin(P.t*8)):0,t,.11);windFilter.frequency.setTargetAtTime(165+(P.soar||P.kit?520:340)*speed+39*sin(P.t*2.2),t,.082)
volume.gain.setTargetAtTime(on?.235*speed**1.38:0,t,.07)
edgeFilter.frequency.setTargetAtTime(910-(P.soft||0)*480+1290*bite+240*sin(P.distance*.84),t,.026)
edgeSound.gain.setTargetAtTime(on&&!P.air?speed*(.044+bite*.139)*(.84+.16*sin(P.distance*1.68)):0,t,.032)}

function tone(freq,len=.14,end=freq*1.5){
if(!ctx||muted||free&&mode==='ride')return
let o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(end,t+len);g.gain.value=.085;g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(ctx.destination);o.start();o.stop(t+len)}
function say(s,d=1.25){msg=s;until=P.t+d}
function award(s,p){
P.chain=min(5,P.chain+1);let n=round(p*P.chain);P.score+=n;say(s+'  +'+n);tone(440+P.chain*85)}
// Free ride: linked tricks build a line. It banks when the timer runs out and is lost in a fall.
const lineTime=4
const worth=c=>c.pts*c.mult
function chime(step){soundHit(523*2**(min(step,9)*2/12),.05,.32,.998);soundHit(784*2**(min(step,9)*2/12),.03,.4,.998,'sine',.06)}
function flowAdd(label,points){
if(!free||foot)return
let c=P.combo??={pts:0,mult:0,left:0}
let seen=P.seen??={},n=seen[label]=(seen[label]||0)+1
points=10*round(points*[1,.7,.45,.25][min(n,4)-1]/10)
c.pts+=points;c.mult=min(8,c.mult+1);c.left=lineTime;chime(c.mult)
return points}
function bankLine(quiet){
let c=P.combo;if(!c)return
let b=book(),n=worth(c);P.combo=null;P.score+=n
let record=P.score>(b.score||0)
b.line=max(b.line||0,n);if(record)b.score=P.score
if(record||n>=b.line)persist()
if(n>=3000&&!b.linked){b.linked=true;milestone('Linked up · '+n.toLocaleString())}
else if(!quiet&&P.t>=until)say('Line banked  +'+n.toLocaleString(),1.2)
if(!quiet)soundHit(1046,.045,.5,.998)}
function landTrick(p,label,points){
let error=max(abs(p.spin-180*round(p.spin/180))/65,abs(p.flip-360*round(p.flip/360))/75)
let clean=error<.3,sketchy=error>.75
let n=flowAdd(label,points*(clean?1.25:sketchy?.5:1))
say((clean?'Clean · ':sketchy?'Sketchy · ':'')+label+'  +'+n)}
function flowTick(p,dt){
let c=p.combo
if(c&&(!p.air||p.soar)){c.left-=dt*(p.soar||abs(p.edge)>.55?.5:1);if(c.left<=0)bankLine()}}
function crash(cause){padPulse(.93,215);let lost=free&&P.combo?worth(P.combo):0;P.combo=null;
let quick=P.v,high=P.soar&&P.y-height(P.x,P.d)>1.4,soaring=P.soar
if(soaring){P.soar=0;P.sport=sport=ground;P.bank=P.gam=0;blendFrom(.7)}
P.falls++;P.chain=0;P.crashSpan=P.crash=free?clamp(1.25+quick*.018,1.3,1.95):.87;P.rolls=max(1,min(3,round(quick*.075)));P.twist=(P.falls%2?1:-1)*(.6+.5*(P.falls%3));P.load=0;P.rise=null;P.stop=false;P.shift=0;P.g=1;P.gShock=1
let force=3.2+quick*.26+(soaring?4:0)
P.v=free?min(26,quick*.80):6;P.u=0;P.air=P.spin=P.flip=P.grab=P.rail=P.boost=0;if(high){P.air=.001;P.vy=min(0,P.vy);P.aerial=null}
impactSound(1.4);say(free?(typeof cause==='string'?cause:'KO')+'  ·  '+force.toFixed(1)+' g'+(lost?'  −'+lost.toLocaleString():''):'Wipeout!',2);tone(155,.42,24)}
function pitchInput(){
let front=keys.ArrowUp||keys.KeyW||padState.y>.53,back=keys.ArrowDown||keys.KeyS||padState.y<-.53
return keys.KeyX||padState.flip?1:+!!front-+!!back}
function takeAir(p){
p.omega=p.flip=p.spin=p.grab=0;p.air=.001
p.aerial={prev:keys.KeyX||padState.flip?0:pitchInput(),pending:0,dir:0,age:0,front:0,back:0}}
function airMoves(p,dt){
let a=p.aerial,dir=pitchInput()
if(!a)return
if(dir&&dir!==a.prev)a.pending=dir
a.prev=dir
if(!a.dir&&a.pending){
a.dir=a.pending;a.pending=0;a.age=0}
if(!a.dir)return
a.age=min(1,a.age+dt/.64)
p.flip=360*(a.front-a.back+a.dir*smooth(a.age))
if(a.age>=1){
if(a.dir>0)a.front++;else a.back++
a.dir=0}}
function airLabel(p,live,spins,grab){
let a=p.aerial,parts=[],n=round(spins*180)
if(a){
let front=a.front+(a.dir>0&&(live||smooth(a.age)>=.5)?1:0),back=a.back+(a.dir<0&&(live||smooth(a.age)>=.5)?1:0)
if(front)parts.push((front>1?front+'× ':'')+'Frontflip')
if(back)parts.push((back>1?back+'× ':'')+'Backflip')}
if(n)parts.push((n<0?'Left ':'Right ')+abs(n)+'°')
if(grab)parts.push('Grab')
return parts.join(' + ')}
// ---- The ride ----
// Left hand moves the body, right hand works the edges: turn with A and D, drift with the side arrows, brake to a standstill.
// Jumps load while Space is held. Rotation is set at the lip, held in the air, and let go to come round for the landing.
const EDGE={board:{turn:1,set:5,grip:4.6,drag:1,ollie:4.6,spin:415},ski:{turn:1.12,set:6,grip:6,drag:.95,ollie:4.3,spin:460}}
function rideInput(){
let k=keys,p=padState,grabR=!!(k.KeyE||k.KeyZ||p.grabR),grabL=!!(k.KeyQ||p.grabL)
return {steer:p.x||(+!!k.KeyD)-(+!!k.KeyA),drift:p.rx||(+!!k.ArrowRight)-(+!!k.ArrowLeft),tuck:!!(k.KeyW||p.y>.55),brake:!!(k.KeyS||k.ArrowDown||p.y<-.6||p.ry<-.6),
fwd:!!k.KeyW,back:!!k.KeyS,up:!!k.ArrowUp||p.ry>.5,downKey:!!k.ArrowDown||p.ry<-.5,padFlip:p.y,grabR,grabL,hold:!!(k.ShiftLeft||k.ShiftRight||p.brake>.3)}}
const grabbing=()=>!!(P?.air&&!P.soar&&(keys.KeyE||keys.KeyQ||keys.KeyZ||padState.grabR||padState.grabL))
// Where Retry puts you back: the last place you set off from.
function setMark(p=P,v=7){p.mark={x:p.x,d:p.d,yaw:p.yaw,sport:p.soar?ground:p.sport,v}}
function respawn(){
let m=P.mark,score=P.score,seen=P.seen;if(!m)return false
bankLine(true);blendFrom(.45)
Object.assign(P,{x:m.x,d:m.d,yaw:m.yaw,line:m.yaw,sport:m.sport,v:flight(m.sport)?0:m.v,stop:flight(m.sport),air:0,soar:0,vy:0,spin:0,flip:0,grab:0,crash:0,slip:0,edge:0,drift:0,g:0,gam:0,bank:0,load:0,push:0,cool:1,aerial:null,rise:null,land:0,attempt:null,chute:false,shift:0})
sport=m.sport;P.y=height(P.x,P.d);P.floor=undefined;rig.camera=P.yaw;rig.spin=rig.flip=0;tail=null;keys={};stream(P.x,P.d);tone(330,.12,520);return true}
function addG(p,n,cause){
if(n<=0||p.crash)return false
p.g=(p.g||0)+n;p.gShock=min(1,(p.gShock||0)+n*1.6)
if(p.g<1)return false
crash(cause||'Too much impact');return true}
function stand(p,keep){p.v=0;p.stop=true;p.slip=p.edge=p.drift=0;if(!keep)setMark(p,3)}
// Below running speed, W is a push: double-pole on skis, a kick with the back foot on a board. It climbs gentle slopes too.
const TOP=95
// Gravity along the fall of the slope. It bites hardest from a slow roll, and a climb spends speed gradually instead of killing it.
const hillPull=(s,v)=>s>0?17.5*s/(1+.28*s)*(1+.50*(1-smooth(v/26))):8.2*s/Math.sqrt(1+s*s)
function pushOff(p,dt,on,hill){
let ski=p.sport==='ski',limit=ski?13:9,live=p.push>0&&p.push<.45
if(!on||p.v>limit&&!live){p.push=0;return 0}
let last=p.push||0;p.push=last+dt/(ski?.80:.92);if(p.push>=1)p.push-=1
if(!last||p.push<last){p.push=max(.001,p.push);soundHit(ski?420:190,.07,.12,.35,'triangle');padPulse(.18,70)}
return (p.push<.45?(ski?16:11)*sin(pi*min(1,p.push/.45))*1.45*(1-.7*smooth((p.v-4)/(limit-4))):0)+8.2*hill/Math.sqrt(1+hill*hill)*(1-smooth((p.v-4)/7))}
function snowRide(p,dt,I){
let x=p.x,d=p.d,e=EDGE[p.sport]||EDGE.board,crashed=p.crash>0
let fall=height(x,d-.5)-height(x,d+.5),bank=height(x+.5,d)-height(x-.5,d)
let contact=routeStatus(),soft=exploring()?(contact?smooth((abs(offset(contact,x,d))-contact.w+1.5)/2.8):1):0
p.soft=(p.soft||0)+(soft-(p.soft||0))*(1-Math.exp(-dt*7));p.slip=p.slip||0
let wild=exploring()?wildness(x,d):0,aim=fallLine(x,d,p.yaw);p.line=(p.line||0)+wrapAngle(aim-(p.line||0))*(1-Math.exp(-dt*(wild?1.7:4)))
if(p.stop){
p.v=0;p.slip=0;p.drift=0;p.edge+=(0-p.edge)*(1-Math.exp(-dt*8));p.yaw+=(I.steer||I.drift)*1.9*dt
if(!flight(p.sport)&&(I.tuck||p.t<(p.shove||0))){p.stop=false;p.v=4;setMark(p,4)}
return}
let cross=I.steer*I.drift<-.4
if(cross&&p.t>(p.nextSwitch||0)&&p.v>2&&!crashed){p.nextSwitch=p.t+.8;p.reverse=!p.reverse;rig.spin=(rig.spin||0)+(I.drift>0?-1:1)*pi;soundHit(150,.06,.16,.6,'triangle');say(p.reverse?'Switch':'Regular',.7)}
let slide=cross||crashed?0:I.drift
p.drift=(p.drift||0)+(slide-(p.drift||0))*(1-Math.exp(-dt*(slide?8:6)))
p.edge+=((crashed?0:clamp(I.steer+slide*.6,-1,1))-p.edge)*(1-Math.exp(-dt*e.set))
let rate=p.edge*e.turn*clamp(30/(p.v+9),.72,1.95)*(I.tuck&&!slide?.60:1)+p.drift*1.9*min(1,p.v/6)
// Point the skis anywhere, straight up the hill included. Only gravity argues.
let turned=rate*dt
p.yaw+=turned
let grip=e.grip*(1-.28*p.soft)*(1-.80*min(1,abs(p.drift)))*(I.brake?.40:1)*(crashed?.2:1)
let g=9.81/(1+fall*fall+bank*bank),way=p.yaw+p.slip,across=-bank*g*cos(way)-fall*g*sin(way)
p.slip+=-turned+clamp(across/max(6,p.v),-1,1)*.26*dt;p.slip*=Math.exp(-dt*grip);p.slip=clamp(p.slip,-1.3,1.3)
way=p.yaw+p.slip
let downhill=fall*cos(way)-bank*sin(way),scrub=max(0,sin(abs(p.slip))-.14)
let pull=hillPull(downhill,p.v)-.22-(.0033+.0007*p.soft)*e.drag*(I.tuck?.42:1)*p.v*p.v-7*scrub*min(1,p.v/6)-abs(p.edge)*.15
if(I.tuck&&!crashed)pull+=2
pull+=pushOff(p,dt,I.tuck&&!crashed&&!slide&&!I.brake,max(0,-downhill))
p.v=max(0,p.v+dt*(crashed?-6.5:I.brake?-(6.2+9*scrub+min(4,p.v*.18)):pull));p.v=min(p.v,TOP)
if(!crashed&&(I.brake&&p.v<.9||!I.tuck&&p.v<.35))stand(p)
p.u=p.v*sin(way);p.x+=p.u*dt;p.d+=cos(way)*p.v*dt;p.distance+=p.v*dt
if(exploring()){let hut=huts.find(a=>abs(p.x-a.x)<4.43&&p.d-a.d> -3.6&&p.d-a.d<11.64)
if(hut&&p.y<hut.y+5.4){if(abs(x-hut.x)>=4.43)p.x=x;else p.d=d
p.v=min(p.v,2.5);if(!p.wall||p.t>p.wall+.95){say('[X] Walk to '+hut.name,1.1);p.wall=p.t}}}
strike(p,d)}
// Trees and rocks stop you. A brush at the edge of the trunk only shakes you.
function strike(p,d){
if(p.crash||p.cool)return
let base=height(p.x,p.d)
for(let i=floor((p.x-6)/48);i<=floor((p.x+6)/48);i++)for(let j=floor((p.d-6)/48);j<=floor((p.d+6)/48);j++){
let t=tiles.get(i+','+j);if(!t)continue
for(let [a,b,r,h] of t.userData.contacts){
let size=h>r*2.4?r*.74:r,dx=p.x-a,dd=p.d-b
if(!p.crash&&!p.cool&&dx*dx+dd*dd<size*size&&(!p.air||p.y<base+h*.86)){
let way=p.yaw+(p.slip||0),side=dx*cos(way)-dd*sin(way),turn=side>=0?1:-1
if(!p.soar&&(abs(side)>size*.45||p.v<6)){
p.x=a+turn*cos(way)*size*1.08;p.d=b-turn*sin(way)*size*1.08;p.yaw+=turn*.16;p.slip=turn*.12;p.v*=.78;p.cool=.35;p.jolt=.32;impactSound(.5);padPulse(.5,110);addG(p,.10+p.v*.009)}
else{crash('Direct hit');p.cool=1.6;p.yaw+=turn*.8;p.slip=0}}
else if(!p.air&&d<b&&p.d>=b&&r<1.7&&abs(dx)<r+.8&&p.v>10&&p.t-(p.close||-9)>.7){
p.close=p.t;let n=flowAdd('Close call',80);soundHit(210,.05,.2,.4,'triangle');if(p.t>=until)say('Close call  +'+n,.9)}
}}}
// Rollers and lips throw you when the snow falls away faster than gravity can follow. Tucking soaks them up.
function lipCheck(p,dt,ground,I){
if(p.air||p.crash||p.rail||p.stop||!exploring()){p.rise=null;return false}
let rise=(ground-(p.floor??ground))/dt,old=p.rise;p.floor=ground
if(old===null||old===undefined||abs(rise-old)>3){p.rise=rise;p.light=0;return false}
let pull=(rise-old)/dt;p.rise=rise
if(pull>80&&p.v>17)p.g=min(.92,(p.g||0)+dt*(min(pull,240)-80)*.0028)
p.light=pull<-(I?.tuck?19:keys.Space?21:14)&&p.v>12?(p.light||0)+dt:max(0,(p.light||0)-dt*3)
if(p.light<.055)return false
p.light=0;leaveSnow(p,min(9,rise+.8),true);p.y=ground+.02;return true}
function leaveSnow(p,vy,natural){
p.omega=p.flip=p.spin=p.grab=0;p.air=.001;p.vy=vy;p.natural=!!natural;p.rise=null
let I=rideInput();p.aerial={hot:0,flipV:0,waitSteer:natural&&I.steer,waitF:I.fwd,waitB:I.back,waitUp:natural&&I.up,waitDown:natural&&I.downKey,right:0,left:0,tweak:'',shifty:0,charge:p.charge||0}}
function jump(force){
if(liftTrip||P.crash)return
// Rolling off the lip a moment before letting go still counts as the jump.
let late=free&&P.air&&P.natural&&P.air<.26
if(P.air&&!late)return
if(!free){P.load=0;takeAir(P);P.vy=force;P.rail=0;tone(170,.14,360);return}
let I=rideInput(),c=min(1,(P.load||0)/.6);P.load=0;P.charge=c
let dx=sin(P.yaw)*.5,dz=cos(P.yaw)*.5,slope_=height(P.x+dx,P.d+dz)-height(P.x-dx,P.d-dz)
leaveSnow(P,((EDGE[P.sport]||EDGE.board).ollie*(.62+.72*c))*(I.tuck?.66:1)+P.v*slope_,false)
P.stop=false;P.rail=0;tone(150+60*c,.14,360)}
function airRide(p,dt,I){
let a=p.aerial;p.air+=dt;p.y+=p.vy*dt-4.905*dt*dt;p.vy-=9.81*dt
if(!a||p.crash){p.spin+=(p.omega||0)*dt;return}
if(!I.steer)a.waitSteer=0;if(!I.fwd)a.waitF=false;if(!I.back)a.waitB=false;if(!I.up)a.waitUp=false;if(!I.downKey)a.waitDown=false
let grab=I.grabR||I.grabL,turn=a.waitSteer?0:I.steer,over=((I.up&&!a.waitUp)||(I.fwd&&!a.waitF)?1:0)-((I.downKey&&!a.waitDown)||(I.back&&!a.waitB)?1:0)
if(grab){
p.grab+=dt;if(I.grabR)a.right+=dt;if(I.grabL)a.left+=dt;p.grabSide=I.grabL&&!I.grabR?-1:1
if(I.up)a.tweak='nose';else if(I.downKey)a.tweak='tail';else if(I.drift)a.tweak=I.drift>0?'late':'method'
if(I.up||I.downKey)over=a.lastOver||0}
else{a.lastOver=over;if(I.drift){a.shifty+=dt}}
p.shift=(p.shift||0)+((grab?0:-I.drift*.8)-(p.shift||0))*(1-Math.exp(-dt*8))
// Push at the lip and the whole body winds up. Push late and the rotation is slow and easy to read.
if((turn||over)&&!a.hot)a.hot=p.air<.24?1:.64
let e=EDGE[p.sport]||EDGE.board,power=(a.hot||.64)*(.86+.14*a.charge)
let nearS=180*round((p.spin+(p.omega||0)*.15)/180),wantS=turn?turn*e.spin*power:clamp((nearS-p.spin)*6.5,-300,300)
let nearF=360*round((p.flip+a.flipV*.20)/360),wantF=over?over*395*power:clamp((nearF-p.flip)*5.5,-430,430)
p.omega=(p.omega||0)+(wantS-(p.omega||0))*(1-Math.exp(-dt*(turn?6:11)));p.spin+=p.omega*dt
a.flipV+=(wantF-a.flipV)*(1-Math.exp(-dt*(over?6:11)));p.flip+=a.flipV*dt}
function trickName(p,live){
let a=p.aerial;if(!a)return ''
let f=live?p.flip/360:round(p.flip/360),s=live?round(p.spin/90)*90:round(p.spin/180)*180,n=live?floor(abs(f)+.35):abs(f),parts=[]
if(n)parts.push((n>1?['','','Double ','Triple ','Quad '][min(4,n)]:'')+(f>0?'Frontflip':'Backflip'))
if(abs(s)>=180)parts.push(abs(s)+'')
if(p.grab>.14){let ski=p.sport==='ski',both=a.left>.1&&a.right>.1,base=both?'Double grab':a.left>a.right?ski?'Mute':'Melon':ski?'Safety':'Indy'
let tweaked={nose:ski?'Tip grab':'Nose grab',tail:'Tail grab',method:ski?'Japan':'Method',late:ski?'Truckdriver':'Stalefish'}[a.tweak];parts.push(both?base:tweaked||base)}
else if(a.shifty>.28)parts.push('Shifty')
return parts.join(' ')}
function comeDown(p,ground,dt,before){
let sink=(ground-before)/dt-p.vy,hop=p.air<.3,a=p.aerial||{charge:0},spins=round(p.spin/180),flips=round(p.flip/360)
let offS=abs(p.spin-180*spins),offF=abs(p.flip-360*flips),time=p.air,name=trickName(p)
p.land=.001;p.impact=clamp(sink*.12,hop?.05:.3,1.35);p.rise=null;p.floor=ground;p.y=ground
if(!hop){impactSound(p.impact);soundHit(91,.12*p.impact,.34,.49)}padPulse(min(.77,p.impact*.51),120)
let done=()=>{p.aerial=null;p.air=p.spin=p.flip=p.grab=0;p.shift=0}
if(p.crash){done();return}
if(offF>68||offS>74){crash(offF>68?'Landed on your back':'Landed sideways');done();return}
if(abs(spins)%2){p.reverse=!p.reverse;rig.spin=(rig.spin||0)+spins*pi}
let miss=offS/52+offF/52+max(0,sink-16)/20,clean=miss<.22,rough=miss>.62
p.v*=1-clamp((offS/52+offF/52-.12)*.22+max(0,sink-17)*.006,0,.30)
// Coming down onto a falling slope turns the drop into speed.
{let w=p.yaw+(p.slip||0),fallen=height(p.x-.5*sin(w),p.d-.5*cos(w))-height(p.x+.5*sin(w),p.d+.5*cos(w));if(!hop&&fallen>0&&free)p.v=min(TOP,p.v+clamp(-p.vy*fallen/(1+fallen*fallen)*.55*(1-min(1,miss)),0,7))}
p.slip=clamp((p.slip||0)+(p.spin-180*spins)*.006,-.6,.6)
let shock=clamp((sink-16)/28,0,1)**1.5+(offS/90)*.42+(offF/90)*.6
if(!hop&&addG(p,shock,'Landed too hard')){done();return}
if(exploring()&&time>book().air){let first=time>=1.2&&book().air<1.2;book().air=time;if(first)milestone('Hang time · '+time.toFixed(2)+' s');else persist()}
if(name){p.tricks++
let base=abs(spins)*110+abs(flips)*340+round(min(2,p.grab)*170)+(flips&&spins?190:0)+(a.shifty>.28?60:0),n=flowAdd(name,base*(.75+.25*a.charge)*(clean?1.35:rough?.55:1))
say((clean?'Perfect · ':rough?'Sketchy · ':'')+name+'  +'+n,1.5)}
else if(time>=1.25){let n=flowAdd('Big air',time*110);say('Big air · '+time.toFixed(1)+' s  +'+n)}
done()}
function rideFree(p,dt){
let I=rideInput(),oldX=p.x,old=p.d,was=p.crash
p.t+=dt;if(p.land)p.land+=dt;flowTick(p,dt);p.cool=max(0,p.cool-dt);p.boost=0;if(I.steer)p.side=I.steer>0?1:-1
if(!p.air||p.air>.6)p.crash=max(0,p.crash-dt)
p.g=max(0,(p.g||0)-dt*(p.stop?.6:p.air?0:p.v<13?.26:.13));p.gShock=max(0,(p.gShock||0)-dt*1.5)
if(was&&!p.crash){stand(p,true);p.g=0}
if(flight(p.sport)&&!p.soar&&!p.air&&!p.crash){
if(!p.stop)launch(p,p.sport);else if(keys.Space||I.tuck){p.stop=false;setMark(p);launch(p,p.sport)}}
if(p.soar){soarTick(p,dt,I);if(exploring()){leaveWake(p);if((p.agl??0)<26)discover(p);roam(p)}return}
if(!p.air&&!p.crash){
if(p.want){if(p.t-p.want<.18&&!keys.Space)jump();p.want=0}
if(keys.Space)p.load=min(.6,(p.load||0)+dt);else if(p.load>0)jump()}
if(p.air&&p.natural&&p.air<.26&&p.load>0&&!keys.Space&&!p.crash)jump()
if(p.air)airTravel(p,dt,I);else snowRide(p,dt,I)
let ground=height(p.x,p.d),before=height(oldX,old)
if(!p.stop)hitBlack(p,old)
if(!p.air)lipCheck(p,dt,ground,I)
if(p.air){airRide(p,dt,I);if(p.y<=ground)comeDown(p,ground,dt,before)}
if(!p.air)p.y=ground
if(exploring()){leaveWake(p);discover(p);roam(p);lineProgress(p,old);if(rings)ringCheck(p,old)}if(chase)advanceSlide(p,dt)}
// In the air the body keeps the line it left on.
function airTravel(p,dt,I){
if(p.natural&&I.steer&&!p.crash&&p.air<.5){let t=I.steer*.7*dt;p.yaw+=t;p.slip=(p.slip||0)-t*.6}
let way=p.yaw+(p.slip||0),d=p.d;p.v=max(0,p.v-.0006*p.v*p.v*dt);p.u=p.v*sin(way);p.x+=p.u*dt;p.d+=cos(way)*p.v*dt;p.distance+=p.v*dt;strike(p,d)}
let padState={rx:0,ry:0,grabR:false,grabL:false,gopro:false,x:0,y:0,run:0,brake:0,grab:false,flip:false,back:false,buttons:[],device:null}
function padPulse(strength,duration){
let a=padState.device?.vibrationActuator
if(a?.playEffect)try{a.playEffect('dual-rumble',{duration,strongMagnitude:strength,weakMagnitude:strength*.62}).catch(()=>{})}catch{}}
function readPad(dt){
let pad=padState
if(typeof navigator==='undefined'||!navigator.getGamepads)return
let devices
try{devices=navigator.getGamepads()}catch{return}
let g=Array.from(devices).find(v=>v?.connected&&v.mapping==='standard')
if(!g){if(pad.device)Object.assign(pad,{device:null,x:0,y:0,run:0,brake:0,grab:false,flip:false,back:false,buttons:[]});return}
let dead=v=>Math.sign(v)*clamp((abs(v)-.15)/.85,0,1),pressed=i=>!!g.buttons[i]?.pressed,tap=i=>pressed(i)&&!pad.buttons[i]
pad.device=g
let x=dead(g.axes[0]||0),y=-dead(g.axes[1]||0)
pad.x=pad.y=pad.rx=pad.ry=pad.run=pad.brake=0;pad.grab=pad.flip=pad.back=pad.grabR=pad.grabL=pad.gopro=false
if(fitting){
fitting.goal+=x*dt*3
if(tap(0)||tap(9))closeGear(true)
else if(tap(1))closeGear(false)
else if(tap(4)||tap(5))posePart((fitting.part+(tap(4)?3:1))%4)
else if(tap(14)||tap(15))rollPick([0,1,0,2][fitting.part],tap(15)?1:-1)
}else if(lens){
if(tap(1)||tap(9))leaveReplay()
else{
if(tap(0))setPlaying(!lens.play)
if(tap(3))setLens((lens.view+1)%4)
if(abs(x)>.03){setPlaying(false);lens.at=clamp(lens.at+x*dt*3,lens.begin,lens.end)}
lens.orbit+=dead(g.axes[2]||0)*dt*2.5
lens.pitch=clamp(lens.pitch+dead(g.axes[3]||0)*dt,-.28,1.38)
lens.zoom=clamp(lens.zoom-y*dt*4,2.15,12)}}
else if(mode==='ride'){
pad.x=x;pad.y=y;pad.rx=dead(g.axes[2]||0);pad.ry=-dead(g.axes[3]||0);pad.run=g.buttons[7]?.value||0;pad.brake=g.buttons[6]?.value||0;pad.grabR=pad.run>.3;pad.grabL=pad.brake>.3;pad.gopro=pressed(4);if((pad.buttons[0]||pad.buttons[7])&&!pressed(0)&&!pressed(7)&&!foot)keys.Space=false
if(wheelOpen()){if(tap(15)||tap(13))aimWheel(wheelAt+1);if(tap(14)||tap(12)||tap(4))aimWheel(wheelAt-1);if(abs(x)+abs(y)>.6)aimWheel(round(((Math.atan2(x,y)/(2*pi)+1)%1)*4)%4);if(tap(0)||pad.buttons[5]&&!pressed(5))closeWheel(true);if(tap(1))closeWheel(false);pad.x=pad.y=0}
else if(tap(9))pause()
else if(tap(5)&&!liftTrip)openWheel()
else if(liftTrip){if(tap(0))toggleExpress();if(tap(5))changeView()}
else if(tap(0)&&liftNear())boardChair()
else if((tap(8)||tap(1))&&exploring()&&!foot)openMap()
else if(tap(3)&&!foot)retryLine()
else if(tap(13)&&!foot)changeView()
else if(glass&&tap(1))closeGlass()
else if(tap(10))openGlass()
else if(tap(12)&&!foot)replay()
else if(tap(foot?1:2))toggleFoot()
else if(foot){
if(tap(0)){
let j=['door','deck','rack','cocoa'].find(available);if(j)lodgeAction(j)}
if(tap(2))lodgeAction('put')
if(!action&&pick>=MOUNT){
motion.orbit=wrapAngle((motion.orbit||0)+dead(g.axes[2]||0)*dt*2.8)
lookPitch=clamp(lookPitch-dead(g.axes[3]||0)*dt*1.65,-.68,.42)}}
else if(tap(0)||tap(7))down('Space')}
else {
let menu=mode==='home'&&$('modal').hidden
let opts=Array.from((menu?$('menu'):$('box')).querySelectorAll('button')).filter(b=>!b.disabled&&b.getClientRects().length)
let selected=opts.indexOf(document.activeElement)
let dir=+(tap(13)||tap(15))-+(tap(12)||tap(14))
if(dir&&opts.length)opts[selected<0?0:(selected+dir+opts.length)%opts.length].focus()
if(tap(0)) (opts[selected]|| (menu?$('start'):opts[0]))?.click()
if(tap(1)&&!menu){if(mode==='pause')resume();else if(mode==='map')closeMap();else home()}
if(menu&&tap(4))choose(-1);if(menu&&tap(5))choose(1)}
pad.buttons=g.buttons.map(b=>b.pressed)}

function down(code){if(mode!=='ride')return;keys[code]=true
if(P.air&&P.aerial&&['KeyW','KeyS','KeyX','ArrowUp','ArrowDown'].includes(code)){
let a=P.aerial;a.pending=a.prev=pitchInput()}
if(!foot&&code==='Space'){if(P.soar)return;if(P.air||P.crash)P.want=P.t;else if(free){if(!flight(P.sport))P.load=.001}else jump(6.9)}}
const turn=()=>padState.x||+(!!(keys.ArrowRight||keys.KeyD))-(!!(keys.ArrowLeft||keys.KeyA))
function tick(dt){
if(liftTrip){updateLift(dt);return}
if(foot){stepWalk(dt);return}
if(free){rideFree(P,dt);return}
let p=P,oldX=p.x,steer=turn(),brake=keys.ArrowDown||keys.KeyS||padState.brake>.2,old=p.d
p.t+=dt;if(p.land)p.land+=dt
p.cool=max(0,p.cool-dt);p.crash=max(0,p.crash-dt);p.boost=max(0,p.boost-dt)
if(p.want&&!p.air&&!p.crash){if(p.t-p.want<.2)jump(6.9);p.want=0}
let tuck=keys.ArrowUp||keys.KeyW||padState.run>.2
{
let slopeAngle=height(p.x,p.d-.5)-height(p.x,p.d+.5)
let sideAngle=height(p.x+.5,p.d)-height(p.x-.5,p.d)
let drive=steer
if(!p.air&&!p.crash&&!p.rail){
let ahead=center(p.d+max(5,p.v*.54)),deviation=p.x-ahead
let guidance=clamp(-.047*deviation,-.37,.37)*(steer?.14:1)
let aim=clamp(drive+guidance,-1,1)
p.edge+=(aim-p.edge)*(1-Math.exp(-dt*(steer?9:6)))
let limit=Math.min(16,p.v*.68)
let lateral=limit*p.edge-sideAngle*4
p.u+=(lateral-p.u)*(1-Math.exp(-dt*(brake?6:5)))
}else if(p.air){p.u+=dt*(steer*3-p.u*.58)}
let push=3.5+index*.55+12*slopeAngle+(p.boost?4.7:0)
let drag=p.v*p.v*(tuck?.0089:.0137)+abs(p.edge)*1.8
if(!p.air)p.v=clamp(p.v+dt*(p.crash?-4:brake?-16:push-drag),5.5,34)
p.d+=Math.sqrt(max(24,p.v*p.v-p.u*p.u*.78))*dt
p.x+=p.u*dt
let cx=center(p.d),limit=width(p.d)-1.6
if(abs(p.x-cx)>limit){
let sign=Math.sign(p.x-cx);p.x=cx+sign*limit
p.u=-sign*abs(p.u)*.26;p.edge=-sign*.42;p.v=max(6,p.v-dt*22)}
}
let ground=height(p.x,p.d)
if(!p.crash&&!p.air&&!p.rail)for(let r of ramps){
let s=p.d-r.d
if(abs(p.x-r.x)<3.4&&s>=-8&&old<r.d){ground+=2.04*((8+min(s,0))/8)**2;if(s>=0)jump(6.4+p.v*.115)}
}

if(p.air){
p.air+=dt
if(free){p.y+=p.vy*dt-4.905*dt*dt;p.vy-=9.81*dt}
else{p.vy-=16*dt;p.y+=p.vy*dt+height(p.x,p.d)-height(oldX,old)}
if(p.lock&&Math.sign(steer)!==p.lock)p.lock=0
let twist=p.crash||p.natural&&(p.lock||p.air<.55)?0:steer
let near=180*round((p.spin+(p.omega||0)*.16)/180),want=twist*(p.sport==='ski'?470:430)
if(!twist&&free&&p.aerial&&!p.crash)want=clamp((near-p.spin)*7,-330,330)
p.omega=((p.omega||0)+(want-(p.omega||0))*(1-Math.exp(-dt*14)));p.spin+=p.omega*dt
airMoves(p,dt)
if(keys.KeyE||keys.KeyZ||padState.grabR)p.grab+=dt
if(p.y<=ground&&(free||p.vy<0)){p.land=.001;let sink=(ground-height(oldX,old))/dt-p.vy,hop=p.air<.3;p.impact=free?clamp(sink*.125,hop?.05:.3,1.35):1;p.rise=null;p.floor=ground

if(!hop){impactSound(p.impact);soundHit(91,.12*p.impact,.34,.49)}padPulse(min(.77,p.impact*.51),120);let spins=round(p.spin/180),flips=round(p.flip/360),grab=p.grab>.16
if(p.crash){}
else if(abs(p.spin-180*spins)>(free?84:65)||abs(p.flip-360*flips)>(free?100:75)||free&&sink>27)crash()
else{if(exploring()&&p.air>book().air){let first=p.air>=1.2&&book().air<1.2;book().air=p.air;if(first)milestone('Hang time · '+p.air.toFixed(2)+' s');else persist()}
if(abs(spins)%2){p.reverse=!p.reverse;rig.spin=(rig.spin||0)+spins*pi}let label=airLabel(p,false,spins,grab),a=p.aerial
let count=a?a.front+a.back+(a.dir&&smooth(a.age)>=.5?1:0):abs(flips)
let bonus=(count&&spins?175:0)+(grab&&(count||spins)?80:0)
let points=abs(spins)*95+count*330+round(p.grab*155)+bonus
if(label){p.tricks++;if(free)landTrick(p,label,points);else award(label,points);p.boost=1.25}
else if(free&&p.air>=1.25){let n=flowAdd('Big air',p.air*110);say('Big air · '+p.air.toFixed(1)+' s  +'+n)}
else if(!hop)tone(100,.1,52)}
p.aerial=null;
p.air=p.spin=p.flip=p.grab=0}}
for(let o of items){
if(o.used||o.d>p.d)continue;o.used=true
if(p.crash)continue
let dx=abs(o.x-p.x)
if(o.type==='gate'){
if(dx<=o.w){award('Gate',50);p.hits++;p.boost=.8}else{p.chain=0;say('Gate missed',.8)}
}else if(o.type==='rail'&&dx<=o.w&&(!p.air||p.y-ground<.8)){p.rail=o.d+11;p.x=o.x;p.u=p.air=p.grab=p.spin=p.flip=0;say('Boardslide');tone(260)}
else if(o.type==='hazard'&&dx<o.w&&(!p.air||o.w<1.3||p.y-ground<1.6))crash()
}
if(p.rail&&p.d>=p.rail){p.tricks++;award('Boardslide',220);p.rail=0;p.boost=1}
if(!p.air)p.y=ground+(p.rail?.86:0)
if(exploring()){leaveWake(p);discover(p);roam(p);lineProgress(p,old)}if(chase)advanceSlide(p,dt);if(free)return; if(p.t>=dtRecord){ghost.push([round(p.x*20),round(p.d*20),round(p.y*20)]);dtRecord+=.1}
if(p.d>=C[2])finish()
}
const calm=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion:reduce)')
function cameraWeight(p,t){
if(calm.matches)return
let hit=p.land&&p.land<.34?sin(pi*p.land/.34)*(1-p.land/.34)*(p.impact||0)*.2:0
let rumble=chase?clamp((30-gap)/30,0,1)**2*.045:0
cam.position.y-=hit
if(rumble){cam.position.x+=rumble*(sin(t*61)+.6*sin(t*37));cam.position.y+=rumble*(sin(t*53)+.5*sin(t*29))}}
function pose(now,dt){
let p=P,menu=mode==='home',x=menu?0:p.x,d=menu?0:p.d,y=menu?0:p.y,t=menu?now:p.t,u=menu?0:free?p.edge*.42:p.u/15,grab=grabbing()
if(free&&(rig.tile!==floor(x/48)+','+floor(d/48))){stream(x,d);rig.tile=floor(x/48)+','+floor(d/48)};let pitch=Math.atan(height(x,d+.5)-height(x,d-.5)),roll=Math.atan(height(x+.5,d)-height(x-.5,d))
slope.position.set(x,y+.006,-d)
let incline=p.air?0:pitch+(!menu&&y-height(x,d)>.13&&!p.rail?.32:0)
rig.incline=(rig.incline??incline)+(incline-(rig.incline??incline))*(1-Math.exp(-dt*22))
if(exploring()){let q=tiles.get("-1,0");if(q)for(let o of q.children)if(o.userData.sign)o.visible=!menu}
let kit=menu?fitting?.part===3?ground:sport:P.sport;if((foot||liftTrip)&&flight(P.sport)&&!menu)P.sport=kit=ground
lodgePose(t,dt);slope.visible=true;if(!menu)for(let l of movingLifts)for(let c of l.chairs)c.chair.visible=true;wearGear(kit,!!foot)
skinRoot.visible=foot
// Boots go back in the bindings whenever the rider is off his feet, chairlift included.
for(let l of legs){if(!foot){l.binding.scale.y=1;l.boot.position.set(l.s*.296,0,0);l.boot.rotation.set(0,-l.s*.25,0)}l.thigh.visible=l.shin.visible=l.knee.visible=!foot}
wornOn(foot)
if(!foot)pelvis.rotation.set(0,0,0)
if(!foot){boardRig.position.set(0,0,0);boardRig.rotation.set(0,0,0);cup.visible=false};flurry.visible=true
if(liftTrip){cablePose(t,dt);if(kit==='ski')legs.forEach((l,i)=>{gearRig.skis[i].position.copy(l.boot.position);gearRig.skis[i].quaternion.copy(l.boot.quaternion)});return}
if(foot){echo.visible=false;footPose(t,dt);easePose(dt);return}
if(free){
let weight=p.air?clamp((p.y-height(x,d))*2.2,0,1):0
let normal=new V(-Math.tan(roll)*(1-weight),1,Math.tan(pitch)*(1-weight)).normalize()
slope.quaternion.setFromUnitVectors(new V(0,1,0),aloft(p)&&!menu?new V(0,1,0):normal)
}else slope.rotation.set(rig.incline,0,p.air?0:roll)
if(menu?flight(kit):aloft(p))animateFlight(p,t,dt,menu);else if(!menu&&flight(kit)&&!p.crash)(animateFlight(p,t,dt,true),rider.rotation.set(0,-p.yaw,0,'YXZ'));else if(kit==='ski'||flight(kit)&&ground==='ski')animateSki(p,t,dt,menu);else animateRider(p,t,dt,menu,u)
if(menu)held=null;else easePose(dt)
baseShadow.set(x,y,-d)
lightingTime.value=t;weather(t,x,y,d)
if(!menu)carveLine(p)
let drop=aloft(p)&&!menu?min(15,p.agl||0):0;sun.target.position.set(x,y-2-drop,-d-10);sun.position.set(x+39,y+24-drop,-d-34)
if(menu){sky.rotation.y=0;for(let l of movingLifts)for(let c of l.chairs)c.chair.visible=Math.hypot(c.chair.position.x,c.chair.position.z-3)>13;
let portrait=innerWidth/innerHeight<1,dist=portrait?4.1:3.35
cam.position.set(-dist*cam.aspect*(portrait?.075:.194+.008*sin(t*.47)),1.08+.045*sin(t*.51),dist);cam.rotation.set(-.073,-(portrait?.045:.017),0);cam.fov=portrait?56:44;if(fitting)fitCamera(dt)
}else{
rig.view=(rig.view??+wide)+(+wide-(rig.view??+wide))*(1-Math.exp(-dt*6));rig.lens=(rig.lens??(56+rig.view*5))+(55+min(34,p.v*.42)+rig.view*5-(rig.lens??(56+rig.view*5)))*(1-Math.exp(-dt*5));cam.fov=rig.lens
if(aloft(p)){flightCamera(p,dt,t,x,d,y);rig.cy=undefined;rig.balance=0}else if(free){
let lead=p.air?p.yaw:p.yaw+(p.slip||0)*.45+p.edge*.06,angle=rig.camera=(rig.camera||0)+(lead-(rig.camera||0))*(1-Math.exp(-dt*(p.air?3:5.2))),dx=sin(angle),dz=cos(angle)
let length=4.3+rig.view*3.3+1.1*smooth(p.air*2)-1.15*smooth((p.v-22)/55)+.012*p.v,h=height(x,d),lift=max(0,y-h)
let shoulder=(.54+.16*rig.balance)*(1-rig.view)
let ex=x-dx*length+shoulder*dz,ed=d-dz*length-shoulder*dx
let cy=max(h+1.66+rig.view*1.9+lift*.80,height(ex,ed)+1.02)
rig.cy=(rig.cy??cy)+(cy-(rig.cy??cy))*(1-Math.exp(-dt*(16+max(0,p.v-15)*1.1)))
cam.position.set(ex,max(height(ex,ed)+.64,rig.cy),-ed)
let fallen=clamp(height(x+dx*7,d+dz*7)-h,-9,3);rig.dip=(rig.dip??fallen)+(fallen-(rig.dip??fallen))*(1-Math.exp(-dt*4));cam.lookAt(x+dx*6,h-.1-.3*rig.view+lift*.64+min(0,rig.dip+1.6)*.52,-d-dz*6)

}else{
let a=1-Math.exp(-dt*10.5)
cam.position.lerp(new V(x-u*.46,height(x,d)+1.84+rig.view*1.67+max(0,y-height(x,d))*.71-.13*(rig.tuck||0)+.02*sin(d*.55),-d+3.87+rig.view*2.25),a)
cam.position.z=-d+3.87+rig.view*2.25
cam.lookAt(x+u*2.45,height(x,d)-.99+max(0,y-height(x,d))*.38,-d-6.6)
}
cam.rotateZ(-rig.balance*.062);if(p.jolt>0){p.jolt-=dt;let j=p.jolt*.35;cam.position.x+=j*sin(t*71);cam.position.y+=j*sin(t*83)};cameraWeight(p,t);blendCamera(p,dt)
if(mode==='ride'){snowSpray(p,dt);wakeSnow(p,dt);slope.updateMatrixWorld(true);drawRibbons(p);drawRings(t);drawHorizon(p)}else $('horizon').hidden=true
let race=p.attempt&&exploring(),path=race?book().ghosts?.[p.attempt.j]||[]:previous,q=(race?t-p.attempt.time:t)*10
let f=floor(q),v=path[f],w=path[f+1];echo.visible=!!w&&abs(v[1]/20-d)>1.8
if(echo.visible){
if(!echo.children.length)ghostRider()
let k=q-f,mid=n=>(v[n]+(w[n]-v[n])*k)*.05
echo.position.set(mid(0),mid(2)+.02,-mid(1));echo.rotation.y=-Math.atan2(w[0]-v[0],max(1,w[1]-v[1]))}
}
for(let m of world.children)if(m.userData.chunk!==undefined)m.visible=m.userData.chunk<d+238&&m.userData.chunk>d-80;renderSlide(p,t);if(!menu)backCamera(x,d,y,p);cam.updateProjectionMatrix();if(!menu){if(glass)glassFrame(dt);else helmetCamera(p,dt)}else head.visible=true;scenery(x,d,t);if(!glass)captureRide()
}
// One writer for every prompt. "[F] Open door" or "F · Open door" draws a key cap; other separators become space.
const arrows={'←':'M20 12H5m6-6-6 6 6 6','→':'M4 12h15m-6-6 6 6-6 6','↑':'M12 20V5m-6 6 6-6 6 6','↓':'M12 4v15m-6-6 6 6 6-6'}
const caps=code=>({'←':'ArrowLeft','→':'ArrowRight','↑':'ArrowUp','↓':'ArrowDown',Shift:'ShiftLeft',Esc:'Escape'})[code]||(code.length===1?'Key'+code:code)
const cap=(code,down)=>'<kbd data-c="'+caps(code)+'"'+(keys[caps(code)]?' class=on':'')+'>'+(arrows[code]?'<svg viewBox="0 0 24 24"><path d="'+arrows[code]+'"/></svg>':code)+'</kbd>'
function keyed(text){
return String(text).split(/\s*　?\s*·\s*|\s{3,}|\s{2}(?=[+−])/).filter(Boolean).map(part=>/^[A-Z]$/.test(part)?cap(part):
'<span>'+part.replace(/\[([^\]]+)\]\s*/g,(m,c)=>cap(c))+'</span>').join('')}
function put(id,text){
let el=$(id);if(el.said===text)return
el.said=text;el.innerHTML=keyed(text)}
function icon(path){return '<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'}
$('prev').innerHTML=icon('M15 6l-6 6 6 6');$('next').innerHTML=icon('M9 6l6 6-6 6');
$('pause').innerHTML=icon('M8 5v14M16 5v14')
const fmt=t=>floor(round(t*100)/6000)+':'+(round(t*100)%6000/100).toFixed(2).padStart(5,'0')
// Mountain View: the real mountain from the air. Pick a drop zone, or any point on the last line, and fall into it.
let atlas=null
const zoneColor={0:'#3ad89d',1:'#3ad89d',2:'#54bfff',3:'#3ad89d',4:'#54bfff',5:'#3ad89d',6:'#ffc66b',7:'#3ad89d',8:'#3ad89d',9:'#54bfff',10:'#3ad89d'}
const zoneGrade={'#3ad89d':'Easy','#54bfff':'Intermediate','#ffc66b':'Advanced','#ff6178':'Extreme'}
const baseAltitude=[2380,2910,3340],altitude=y=>round(baseAltitude[index]+y)
let wake=[],wakeMesh=null
function leaveWake(p){
let l=wake.at(-1)
if(!l||Math.hypot(p.x-l[0],p.d-l[2])>(p.soar?16:4)){wake.push([+p.x.toFixed(1),+p.y.toFixed(1),+p.d.toFixed(1)]);if(wake.length>700)wake.shift()}}
function keepWake(){if(wake.length>12)save['wake'+index]=wake}
function zonesHere(){
let list=stops.map((a,i)=>{let lift=i>=9,open=lift||found.includes(i)
return {name:a.name,x:a.x,d:a.d,color:lift?'#ffffff':zoneColor[a.id],kind:lift?'Chairlift':zoneGrade[zoneColor[a.id]],open,
note:lift?'Ride back up to the summit':open?lines[a.id][0]:'Ride near it to open this drop zone',go:lift?()=>visitLift(i):()=>dropAt(i)}})
blackRuns.forEach((r,j)=>{let best=book().wins?.[j]
list.push({name:r.label,x:pathX(r.id,r.spawn),d:r.spawn,color:'#ff6178',kind:'Extreme',open:true,note:r.desc,fact:best?['Best',best.toFixed(2)+' s']:null,go:()=>dropBlack(r)})})
for(let [id,c] of Object.entries(RINGS)){let best=book().rings?.[id];let at=c.pin();list.push({name:runName(c),x:at[0],d:at[1],big:c.far,color:c.color,kind:c.race?'Race':SPORTS.find(s=>s.id===c.sport).name+' run',open:true,note:c.note,fact:best?['Best',(medalNames[best.medal||0]+' ').trimStart()+best.time.toFixed(1)+' s']:null,go:()=>startRings(id)})}
if(country){let log=places()
for(let p of country.peaks)list.push({name:p.name,x:p.x,d:p.d,big:true,color:'#ffffff',kind:'Summit',open:true,note:log.includes(p.name)?'Reached':'Not reached yet',go:()=>dropPeak(p)})
for(let t of country.towns){let been=log.includes(t.name);list.push({name:t.name,x:t.x,d:t.d,big:true,color:'#ffd27a',kind:'Village',open:been,note:been?'Start above the rooftops':'Fly or ride there to open this drop zone',go:()=>dropTown(t)})}}
list.forEach(z=>{if(z.name==='Summit')z.big=true})
return list.sort((a,b)=>a.d-b.d)}
function openMap(){
if(mode==='map'){closeMap();return}
if(!exploring()||mode==='ride'&&(P.air&&!P.soar||liftTrip||inside||action))return
let back=mode==='ride'?'ride':'home'
if(back==='ride'){keepWake();persist()}
let from={pos:cam.position.clone(),q:cam.quaternion.clone(),fov:cam.fov}
keys={};show('map')
let at=back==='ride'?clamp(P.d+60,-900,4700):900
atlas={back,from,age:0,x:back==='ride'?P.x:0,d:at,r:back==='ride'?700:3000,yaw:.7,pitch:.62,gx:back==='ride'?P.x:0,gd:at,gr:back==='ride'?700:3000,gyaw:.7,gpitch:.5,zones:zonesHere(),pick:-1,near:null}
for(let t of tiles.values())t.visible=false
drawWake();drawRuns();$('zones').innerHTML=''
atlas.zones.forEach((z,i)=>{let b=document.createElement('button');$('atlasUI').classList.toggle('dark',index===2);b.className='zone'+(z.open?'':' shut');b.style.setProperty('--c',z.color)
b.innerHTML='<i></i><span>'+z.name+'</span>';b.setAttribute('aria-label',z.name+', '+z.kind)
b.onclick=()=>{if(atlas.pick===i&&z.open)dropIn();else pickZone(i)};z.el=b;$('zones').append(b)})
$('atlasName').textContent=C[0];$('atlasInfo').textContent=C[1]+', '+places().filter(n=>country.peaks.some(p=>p.name===n)).length+' of '+country.peaks.length+' summits, '+found.length+' of '+stops.length+' resort zones'
let first=0
first=max(0,atlas.zones.findIndex(z=>z.name==='Summit'))
if(back==='ride'){let far=z=>Math.hypot(z.x-P.x,z.d-P.d);atlas.zones.forEach((z,i)=>{if(z.open&&far(z)<far(atlas.zones[first]))first=i})}
pickZone(first,true)}
function pickZone(i,still){
let a=atlas;a.pick=(i+a.zones.length)%a.zones.length
let z=a.zones[a.pick];a.zones.forEach((o,k)=>o.el.classList.toggle('on',k===a.pick))
$('zoneName').textContent=z.name;$('zoneKind').textContent=z.kind;$('zoneKind').style.color=z.color
$('zoneNote').textContent=z.note
let facts=[['Altitude',altitude(height(z.x,z.d)).toLocaleString()+' m'],['Drop to village',round(height(z.x,z.d)-height(0,1200)).toLocaleString()+' m']];if(z.fact)facts.push(z.fact)
$('zoneFacts').innerHTML=facts.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('')
$('zoneGo').disabled=!z.open;$('zoneGo').innerHTML=z.open?cap('Enter')+'<span>Drop in</span>':'<span>Not open yet</span>'
if(!still){a.gx=z.x*(abs(z.x)<250?.8:1);a.gd=z.d+30;a.gr=z.big&&z.name!=='Summit'?clamp(a.gr,900,1500):min(a.gr,440)}}
// Leave the air through whatever the player chose, with the camera falling to the board.
function fly(go,span=1.9){
let from={pos:cam.position.clone(),q:cam.quaternion.clone(),lens:cam.fov}
go();if(liftTrip)return
rig.transition={time:0,x:P.x,y:P.y,d:P.d,...from,span};P.hold=span*.78}
function dropIn(){let z=atlas?.zones[atlas.pick];if(z?.open)fly(z.go)}
function dropAtWake(w){
fly(()=>{let line=save['wake'+index]||wake,k=line.indexOf(w),n=line[min(line.length-1,k+3)];start()
P.x=w[0];P.d=w[2];P.y=height(P.x,P.d);P.v=7;if(n!==w)P.yaw=Math.atan2(n[0]-w[0],n[2]-w[2])
rig.camera=P.yaw;setMark(P,7);stream(P.x,P.d);say('Back on your line',1.4)})}
function closeMap(){
let back=atlas?.back
if(back==='ride'){let run=P;fly(()=>show('ride'),1.2);P=run}else home()}
function leaveAtlas(){
if(mode!=='ride')$('horizon').hidden=true
if(!atlas)return
ringRoot.visible=true
atlas=null;for(let t of tiles.values())t.visible=true
if(wakeMesh)wakeMesh.visible=false
if(runsMesh)runsMesh.visible=false
seaOfCloud.visible=false;cam.clearViewOffset();$('wakeTip').hidden=true}
let runsMesh=null,runsIndex=-1
function drawRuns(){
if(runsIndex!==index){
if(runsMesh){scene.remove(runsMesh);runsMesh.geometry.dispose();runsMesh.material.dispose()}
runsIndex=index;let pos=[],col=[],face=[],tone=new T.Color
lines.forEach(([name,w,c,pts],id)=>{let from=max(0,pts[0][0]),to=min(1240,pts.at(-1)[0]);tone.set(c)
for(let d=from;d<=to;d+=4){let x=pathX(id,d),slant=pathX(id,min(d+1,to))-x,n=pos.length/3,h=id>=11?1.5:2.1
for(let e of [-1,1]){let u=x+e*h,v=d-e*h*slant;pos.push(u,height(u,v)+1.5,-v);col.push(tone.r,tone.g,tone.b)}
if(d>from)face.push(n-2,n-1,n+1,n-2,n+1,n)}})
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(face)
runsMesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-40}));runsMesh.frustumCulled=false;runsMesh.renderOrder=3;scene.add(runsMesh)}
runsMesh.visible=true;runsMesh.material.depthTest=true}
function drawWake(){
let line=save['wake'+index]
if(wakeMesh){scene.remove(wakeMesh);wakeMesh.geometry.dispose();wakeMesh.material.dispose();wakeMesh=null}
if(!line?.length)return
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(line.flatMap(([x,y,d])=>[x,y+2.2,-d]),3))
wakeMesh=new T.Points(g,new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{size:{value:1},clock:{value:0},count:{value:line.length}},
vertexShader:'uniform float size,clock,count;varying float glow;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);float u=float(gl_VertexID)/count;glow=smoothstep(.06,0.,abs(fract(clock*.22)-u));gl_PointSize=size*(1.+.9*glow);}',
fragmentShader:'varying float glow;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(r>.34?vec3(.03,.08,.16):mix(vec3(1.),vec3(1.9,.42,.08),glow),smoothstep(.5,.44,r));}'}))
wakeMesh.renderOrder=6;wakeMesh.frustumCulled=false;scene.add(wakeMesh)}
const seaOfCloud=new T.Mesh(new T.PlaneGeometry(26000,26000,1,1).rotateX(-pi/2),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:skyTime,tint:{value:new T.Color()},shade:{value:new T.Color()}},
vertexShader:'varying vec3 at;void main(){vec4 w=modelMatrix*vec4(position,1.);at=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
fragmentShader:'varying vec3 at;uniform float clock;uniform vec3 tint,shade;'+weatherNoise+`
void main(){vec2 p=at.xz*.0009+vec2(clock*.004,0.);float a=billow(p+billow(p*2.1)*.6),b=billow(p+vec2(-.09,.13)+billow(p*2.1)*.6);
float cover=smoothstep(.26,.50,a);vec3 c=mix(shade,tint,clamp(.38+2.6*(a-b)+.5*(a-.45),0.,1.));
gl_FragColor=vec4(c,cover*.96*(1.-smoothstep(6000.,12000.,length(at.xz-cameraPosition.xz))));
#include <colorspace_fragment>
}`}))
seaOfCloud.visible=false;seaOfCloud.renderOrder=2;scene.add(seaOfCloud)
const pin=new V()
function atlasFrame(dt,now){
$('horizon').hidden=true
let a=atlas;if(!a)return
a.age+=dt
let turn=(+!!keys.KeyD)-(+!!keys.KeyA),zoom=(+!!keys.KeyS)-(+!!keys.KeyW)
a.gyaw+=(turn+padState.x)*dt*1.3;a.gr=clamp(a.gr*(1+zoom*dt*1.4),110,4200)
a.gx=clamp(a.gx,-2350,2350);a.gd=clamp(a.gd,-1100,4900);a.gpitch=clamp(a.gpitch,.2,1.25)
let k=1-Math.exp(-dt*5)
for(let n of ['x','d','r','yaw','pitch'])a[n]+=(a['g'+n]-a[n])*k
let drift=a.yaw+.05*sin(now*.11),fy=height(a.x,a.d),flat=a.r*cos(a.pitch)
let px=a.x+sin(drift)*flat,pz=-a.d-cos(drift)*flat
cam.position.set(px,max(fy+a.r*sin(a.pitch),farHeight(px,-pz)+26+a.r*.03),pz)
cam.fov=46
// Hold the zone panel's side of the frame open.
let wideScreen=innerWidth>820
cam.setViewOffset(innerWidth,innerHeight,wideScreen?-innerWidth*.09:0,wideScreen?0:innerHeight*.12,innerWidth,innerHeight)
cam.lookAt(a.x,fy,-a.d)
let f=smooth(a.age/1.5)
if(f<1){cam.position.lerp(a.from.pos,1-f);cam.quaternion.slerp(a.from.q,1-f);cam.fov+=(a.from.fov-cam.fov)*(1-f);let floorY=farHeight(cam.position.x,-cam.position.z)+3;cam.position.y=max(cam.position.y,floorY+30*f)}
cam.updateProjectionMatrix();cam.updateMatrixWorld()
for(let r of ribbons)r.m.visible=false
ringRoot.visible=slope.visible=spray.visible=cut.visible=flurry.visible=echo.visible=slide.visible=false
massif.visible=true;farStream(a.x,a.d);nearBox.value.set(1e6,1e6,-1e6,-1e6);ranges.forEach(r=>r.visible=false);if(runsMesh)runsMesh.position.y=max(0,(a.r-600)*.006)
skyTime.value=now;sky.position.copy(cam.position);sun.intensity=SUN[index]
let day=index!==2;ambient.intensity=day?1.62:2.06;sun.target.position.set(0,0,-4000);sun.position.set(-20,17,-4041)
seaOfCloud.visible=true;seaOfCloud.position.set(0,valleyFloor(5100)-90,-1900)
seaOfCloud.material.uniforms.tint.value.set([0xffffff,0xffd9c4,0x7f98c8][index]);seaOfCloud.material.uniforms.shade.value.set([0xa9bde6,0xb994b8,0x2d4272][index])
moveChairs(now)
if(wakeMesh){wakeMesh.material.uniforms.size.value=clamp(3000/a.r,6,12)*renderer.getPixelRatio();wakeMesh.material.uniforms.clock.value=now}
let ui=smooth((a.age-.7)/.6);$('atlasUI').style.opacity=ui
let placed=[]
let order=a.zones.map((z,i)=>[z,i]).sort((p,q)=>(q[1]===a.pick)-(p[1]===a.pick)||!!q[0].big-!!p[0].big),wideOut=a.r>1150
order.forEach(([z,i])=>{
pin.set(z.x,height(z.x,z.d)+16,-z.d).project(cam)
let on=i===a.pick;z.el.classList.toggle('peak',!!z.big&&z.kind==='Summit');if(wideOut&&!z.big&&!on){z.el.style.display='none';return}
let x=(pin.x*.5+.5)*innerWidth,y=(.5-pin.y*.5)*innerHeight,out=pin.z>1||x<-40||x>innerWidth+40||y<-20||y>innerHeight+20||(wideScreen?x<innerWidth*.04+345&&(y<112||y>innerHeight-335):y<84||y>innerHeight-255)
z.sx=x;z.sy=y;z.el.style.display=out?'none':'';if(out)return
z.el.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)'
let clash=!on&&placed.some(([u,v])=>abs(u-x)<112&&abs(v-y)<24);z.el.classList.toggle('mute',clash||innerWidth<700&&!on);if(!clash)placed.push([x,y])})}
let grip=null,fingers=new Map()
function atlasDown(e){viewElement.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);grip={x:e.clientX,y:e.clientY,moved:0,turn:e.button===2||e.shiftKey}}
function nearestWake(x,y){
let line=save['wake'+index],best=null,reach=20
if(!line)return null
for(let w of line){pin.set(w[0],w[1]+2,-w[2]).project(cam);if(pin.z>1)continue
let r=Math.hypot((pin.x*.5+.5)*innerWidth-x,(.5-pin.y*.5)*innerHeight-y);if(r<reach){reach=r;best=w}}
return best}
function atlasMove(e){
let a=atlas,old=fingers.get(e.pointerId)
if(!old){a.near=e.pointerType==='touch'?null:nearestWake(e.clientX,e.clientY)
$('wakeTip').hidden=!a.near;viewElement.style.cursor=a.near?'pointer':'grab'
if(a.near)$('wakeTip').style.transform='translate('+(e.clientX+14)+'px,'+(e.clientY-16)+'px)'
return}
let dx=e.clientX-old[0],dy=e.clientY-old[1]
if(fingers.size===2){
let [p,q]=[...fingers.values()],before=Math.hypot(p[0]-q[0],p[1]-q[1]);fingers.set(e.pointerId,[e.clientX,e.clientY]);[p,q]=[...fingers.values()]
a.gr=clamp(a.gr*before/max(20,Math.hypot(p[0]-q[0],p[1]-q[1])),110,4200);a.gyaw+=dx*.003;grip.moved=99;return}
fingers.set(e.pointerId,[e.clientX,e.clientY]);grip.moved+=abs(dx)+abs(dy);$('wakeTip').hidden=true
if(grip.turn){a.gyaw+=dx*.005;a.gpitch+=dy*.004}
else{let s=a.r*.00125,c=cos(a.yaw),n=sin(a.yaw);a.gx-=(dx*c-dy*n/sin(a.pitch)*.8)*s*-1;a.gd+=(dy*c/sin(a.pitch)*.8+dx*n)*s*-1}}
function atlasUp(e){
fingers.delete(e.pointerId);if(!grip||fingers.size)return
if(grip.moved<6&&atlas){let w=nearestWake(e.clientX,e.clientY);if(w)dropAtWake(w)}
grip=null}
function atlasKey(k){
let step=n=>pickZone(atlas.pick+n)
if(['KeyM','Escape','KeyP'].includes(k))closeMap()
else if(k==='Enter'||k==='Space'){if(atlas.age>.5)dropIn()}
else if(k==='ArrowDown'||k==='ArrowRight')step(1)
else if(k==='ArrowUp'||k==='ArrowLeft')step(-1)
else keys[k]=true}
// Keep the last twelve seconds at up to 30 samples/s, in memory only.
const tape=[],recordSpan=12
let lens=null,shuttle=null
function captureRide(){
if(mode!=='ride'||foot||P.t-(tape.at(-1)?.time??-1)<.032)return
let nodes=[slope,rider,pelvis,torso,head,...arms.flatMap(a=>[a.a,a.fore]),...legs.flatMap(l=>[l.shin,l.thigh,l.knee,l.boot]),...gearRig.skis,gearRig.canopy,...gearRig.poles]
let transforms=new Float32Array(nodes.length*10)
nodes.forEach((n,i)=>{n.position.toArray(transforms,i*10);n.quaternion.toArray(transforms,i*10+3);n.scale.toArray(transforms,i*10+7)})
tape.push({kit:P.sport,time:P.t,speed:P.v,yaw:free?P.yaw:Math.atan2(P.u,P.v),alt:P.y,air:P.air,slide:front,sound:{kit:P.soar?P.sport:'',v:P.v,t:P.t,distance:P.distance,air:P.air,edge:P.edge,soft:P.soft,rail:P.rail,skid:rig.skid,gap,impact:P.impact},nodes,transforms,cam:cam.position.clone(),rot:cam.quaternion.clone(),fov:cam.fov})
while(P.t-tape[0].time>recordSpan)tape.shift()}
function readyReplay(){return !foot&&tape.length>1&&tape.at(-1).time-tape[0].time>.36}
function replay(){
if(!readyReplay()){say('Ride a little farther to record a replay');return}
let begin=tape[0].time,end=tape.at(-1).time
lens={begin,end,at:begin,rate:.5,play:true,view:0,zoom:4.4,orbit:0,pitch:.26,prevMode:mode,wasHidden:immersive}
keys={};mode='film'
for(let id of ['play','hud','modal'])$(id).hidden=true
$('studio').hidden=false;$('timeline').max=end-begin;$('clipName').textContent=C[0]
$('rate').textContent='0.5×';$('frameName').textContent='Chase';$('playClip').textContent='Pause'
echo.visible=false;warm.intensity=0;renderReplay(0)}
function setPlaying(on){
lens.play=on;if(on&&lens.at>=lens.end-.001)lens.at=lens.begin
$('playClip').textContent=on?'Pause':'Play'}
function setLens(i){
lens.view=i;lens.orbit=0;lens.pitch=i===2?.72:.26;lens.zoom=[4.4,4.3,8,4.8][i]
$('frameName').textContent=['Chase','Side','Aerial','Front'][i]}
function renderReplay(dt){
let l=lens
if(l.play){l.at=min(l.end,l.at+dt*l.rate);if(l.at>=l.end)setPlaying(false)}
let j=1;while(j<tape.length-1&&tape[j].time<l.at)j++
let a=tape[j-1],b=tape[j],k=clamp((l.at-a.time)/(b.time-a.time),0,1)
let pos=new V(),rot=new T.Quaternion(),t=l.at
if(l.play&&l.sample?.air&&!a.air&&l.sample.t<t&&t-l.sample.t<.15)impactSound(a.sound.impact||.4)
l.sample=a.sound
a.nodes.forEach((n,i)=>{
let q=10*i
n.position.fromArray(a.transforms,q).lerp(pos.fromArray(b.transforms,q),k)
n.quaternion.fromArray(a.transforms,q+3).slerp(rot.fromArray(b.transforms,q+3),k)
n.scale.fromArray(a.transforms,q+7).lerp(pos.fromArray(b.transforms,q+7),k)})
wearGear(a.kit,false);stretchSuit(t,clamp(a.speed/40,.3,1.2));for(let r of ribbons)r.m.visible=false
let x=slope.position.x,y=slope.position.y,d=-slope.position.z
let tile=floor(x/48)+','+floor(d/48)
if(free&&tile!==l.tile){stream(x,d);l.tile=tile}
if(!free)for(let m of world.children)if(m.userData.chunk!==undefined)m.visible=m.userData.chunk<d+238&&m.userData.chunk>d-80
cam.fov=a.fov+(b.fov-a.fov)*k
if(!l.view){
cam.position.copy(a.cam).lerp(b.cam,k);cam.quaternion.copy(a.rot).slerp(b.rot,k)
if(l.orbit||l.pitch!==.26||l.zoom!==4.4){
let pivot=new V(x,y+.79,-d),offset=cam.position.clone().sub(pivot)
let target=offset.clone().normalize()
let polar=new T.Spherical().setFromVector3(offset)
polar.theta-=l.orbit;polar.phi=clamp(polar.phi-l.pitch+.26,.105,1.99);polar.radius*=l.zoom/4.4
offset.setFromSpherical(polar)
offset.y=max(offset.y,height(x+offset.x,d-offset.z)+.38-pivot.y)
cam.position.copy(pivot).add(offset)
let up=new V(0,1,0)
let ref=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(target,new V(),up))
cam.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(offset,new V(),up)).multiply(ref.invert()))}
}else{
let angle=a.yaw+wrapAngle(b.yaw-a.yaw)*k+[0,-1.29,.36,pi][l.view]+l.orbit
let dist=l.zoom*cos(l.pitch),cx=x-sin(angle)*dist,cd=d-cos(angle)*dist
cam.position.set(cx,max(y+.81+l.zoom*sin(l.pitch),height(cx,cd)+.38),-cd)
cam.fov=48;cam.lookAt(x,y+.79,-d)}
cam.updateProjectionMatrix()
baseShadow.copy(slope.position);sun.target.position.set(x,y-2,-d-10);sun.position.set(x+39,y+24,-d-34)
let live=front;front=a.slide+(b.slide-a.slide)*k;renderSlide(null,t);front=live
lightingTime.value=t;weather(t,x,y,d);scenery(x,d,t)
$('timeline').value=t-l.begin;$('elapsed').textContent=(t-l.begin).toFixed(1)+' / '+(l.end-l.begin).toFixed(1)+' s'
put('telemetry',round((a.speed+(b.speed-a.speed)*k)*3.6)+' km/h'+(a.air?'  ·  '+a.air.toFixed(1)+' s air':''))
drawMountain()}
function leaveReplay(){
let prev=lens.prevMode,hidden=lens.wasHidden
lens.at=lens.end;lens.play=false;setLens(0);renderReplay(0)
$('studio').hidden=true;lens=shuttle=null;rig.tile=null;mode=prev;keys={}
if(mode==='ride'){$('play').hidden=false;$('hud').hidden=hidden;hud();walkUI()}
else {$('modal').hidden=false;$('hud').hidden=mode!=='pause'}
last=performance.now()}
$('playClip').onclick=()=>setPlaying(!lens.play)
$('rate').onclick=()=>{lens.rate=lens.rate===1?.25:lens.rate*2;$('rate').textContent=lens.rate+'×'}
$('frameName').onclick=()=>setLens((lens.view+1)%4)
$('timeline').oninput=()=>{setPlaying(false);lens.at=lens.begin+Number($('timeline').value)}
$('leaveClip').onclick=leaveReplay
$('photo').onclick=()=>{
setPlaying(false);renderReplay(0)
let a=document.createElement('a');a.download='Frostline-'+C[0].replace(/ /g,'-')+'-'+round(lens.at*1000)+'.png'
a.href=renderer.domElement.toDataURL('image/png');a.click()}
viewElement.onwheel=e=>{if(lens){e.preventDefault();lens.zoom=clamp(lens.zoom*Math.exp(e.deltaY*.0015),2.15,12)}}
function filmKey(k){
if(k==='Escape'||k==='KeyT')leaveReplay()
else if(k==='Space')setPlaying(!lens.play)
else if(k==='KeyC')setLens((lens.view+1)%4)
else if(k==='ArrowLeft'||k==='ArrowRight'){setPlaying(false);lens.at=clamp(lens.at+(k==='ArrowLeft'?-1:1)*.1,lens.begin,lens.end)}}

const book=()=>{let all=save.logbook??={};return all[index]??={top:0,air:0,wins:{},stays:[],escape:false}}
const prizes=['Spruce','Saffron','Glacier']
function challenges(){
let v=book(),names=['Breakaway','Needle Eye','Skyline']
return [
...names.map((n,i)=>[n,'Stay on the line and finish without falling',v.wins[i]?v.wins[i].toFixed(2)+' s':'Open',!!v.wins[i]]),
['Local knowledge','Visit the eleven marked places',found.length+' / 11',found.length>=11],
['Warm welcome','Walk inside three different lodges',min(3,v.stays.length)+' / 3',v.stays.length>=3],
['Hang time','Land a jump with 1.2 seconds of air',v.air.toFixed(2)+' s',v.air>=1.2],
['Outrun the slide','Escape an avalanche',v.outrun?v.outrun+' / 600 m':v.escape?'Clear':'Open',v.escape],
['Summit register','Reach every peak in the range',country?places().filter(n=>country.peaks.some(p=>p.name===n)).length+' / '+country.peaks.length:'0 / 7',!!country&&country.peaks.every(p=>places().includes(p.name))],
['Linked up','Bank one line worth 3,000 points in Free ride',(v.line||0).toLocaleString(),!!v.linked]]}
function stamps(){return challenges().filter(r=>r[3]).length}
function milestone(label){
let b=book()
if(!b.reward&&stamps()>=3){b.reward=true;label=prizes[index]+' jacket earned · Style'}
persist();say(label,2.35)}
function lineProgress(p,old){
let b=book()
if(p.v*3.6>b.top)b.top=round(p.v*360)/100
for(let j=0;j<3;j++){
let r=blackRuns[j],start=r.spawn+4,end=r.to-6
if(old<start&&p.d>=start&&abs(p.x-pathX(r.id,p.d))<=lines[r.id][1]+.65&&!p.crash)
p.attempt={j,time:p.t,falls:p.falls,track:[]}
let a=p.attempt
if(a?.j!==j)continue
if((p.t-a.time)*10>=a.track.length)a.track.push([round(p.x*20),round(p.d*20),round(p.y*20)])
if(p.falls!==a.falls||abs(p.x-pathX(r.id,p.d))>lines[r.id][1]+1.2){p.attempt=null;continue}
if(p.d>=end){
let time=p.t-a.time,best=!b.wins[j]||time<b.wins[j]
if(best){b.wins[j]=time;(b.ghosts??={})[j]=a.track}
p.attempt=null;flowAdd(r.label,500)
milestone((best?'Best · ':'')+r.label+'  '+time.toFixed(2)+' s')}}}
// Seconds ahead (negative) or behind the saved ghost at this point on the line.
function splitTime(p){
let path=book().ghosts?.[p.attempt.j],d=p.d*20
if(!path?.length)return null
let i=path.findIndex(v=>v[1]>=d)
if(i<1)return null
return p.t-p.attempt.time-.1*(i-1+(d-path[i-1][1])/max(1,path[i][1]-path[i-1][1]))}
function openBook(){
let b=book(),back=mode==='pause'?pause:home
let list=challenges().map(([title,note,value,done],i)=>{
let row='<span><strong>'+title+'</strong><small>'+note+'</small></span><b>'+(done?'✓  ':'')+value+'</b>'
return i<3?'<button class="lineTask" id="task'+i+'">'+row+'</button>':'<div class="lineTask">'+row+'</div>'}).join('')
dialog('Field journal','<div class="brief"><strong>'+C[0]+'</strong><span>'+stamps()+' of 9 complete</span></div><p>'+(b.reward?prizes[index]+' jacket earned. Select Style on the home screen to wear it.':'Complete any three goals here for the '+prizes[index]+' jacket.')+'</p>'+stat('Best run',(b.score||0).toLocaleString()+' pts')+stat('Best speed',b.top.toFixed(1)+' km/h')+'<div id="goals">'+list+'</div>',[['Back',back]])
for(let j=0;j<3;j++)$('task'+j).onclick=()=>{free=true;chase=false;tour=null;dropBlack(blackRuns[j])}}
$('journal').onclick=openBook

// Gear inspection uses the same joints and materials as the outdoor rider.
let fitting=null,swipe=null
const outfits=['Ember','Chalk','Fjord','Oxblood','Spruce','Saffron','Glacier']
const lenses=['Sunfire','Ice blue','Silver']
const tops=['Ridgeline','Drift','Redline','Summit']
function openGear(){
fitting={part:0,goal:-2.96,angle:-2.96,look:0,tilt:0,fov:32,distance:3.65,y:1.13,aim:.84,initial:[style,glassTone,deckStyle,who]}
$('menu').hidden=$('shade').hidden=false;$('menu').hidden=true
$('closet').hidden=false;refreshGear()}
function refreshGear(){
$('whoPick').textContent=riders[who].name;$('shellPick').textContent=outfits[style];$('glassPick').textContent=lenses[glassTone];$('deckPick').textContent=tops[deckStyle]
$('chip').style.background='#'+paints[style].toString(16).padStart(6,'0')
$('optic').style.background=['linear-gradient(120deg,#842443,#ff8740,#ffe597)','linear-gradient(120deg,#1c3e9b,#3dc3da,#dfedff)','linear-gradient(120deg,#434a57,#f0f7ff,#85919c)'][glassTone]
$('ski').style.background=['#fe6127','#92d9e3','#a92a26','#cca557'][deckStyle]
$('tailoring').textContent=[0,1,2].filter(i=>save.logbook?.[i]?.reward).length+' / 3 jackets earned in Journal'
for(let i=0;i<4;i++)$('focus'+i).setAttribute('aria-pressed',String(fitting.part===i))}
function posePart(i){
let f=fitting;f.part=i;f.tilt=0
f.goal+=wrapAngle([-2.96,-2.84,.37,.11][i]-f.goal);refreshGear()}
function rollPick(i,dir){
if(i===0){do{style=(style+dir+7)%7}while(style>=4&&!save.logbook?.[style-4]?.reward)}
if(i===1)glassTone=(glassTone+dir+3)%3
if(i===2)deckStyle=(deckStyle+dir+4)%4
if(i===3)who=(who+dir+riders.length)%riders.length
posePart([0,1,3,1][i]);dress();refreshGear()}
function closeGear(saveIt){
if(!fitting)return
if(saveIt){Object.assign(save,{style,glassTone,deckStyle,who});persist()}
else{[style,glassTone,deckStyle,who]=fitting.initial;dress()}
cam.clearViewOffset();fitting=swipe=null;$('closet').hidden=true;$('menu').hidden=false;rig={};updateMenu()}
function fitCamera(dt){
let f=fitting,i=f.part,small=cam.aspect<.95,a=1-Math.exp(-dt*13)
f.angle+=(f.goal-f.angle)*a
f.y+=([1.12,1.60,1.38,1.52][i]+f.tilt-f.y)*a
f.aim+=([.856,1.50,1.122,.12][i]-f.aim)*a
f.distance+=([4.12,1.45,1.96,3.13][i]-f.distance)*a
f.fov+=(([32,24,30,32][i]*(small?[1.85,2.23,2.08,2.03][i]:max(1,1.51/cam.aspect)))-f.fov)*a
rider.rotation.y=f.angle
cam.fov=f.fov;let pivot=i===1?head.getWorldPosition(new V()):i===2?torso.localToWorld(new V(0,.26,.18)):new V()
f.pan=(f.pan||0)+(pivot.x-(f.pan||0))*a
cam.position.set(f.pan,f.y,f.distance);cam.lookAt(f.pan,f.aim,0)
let framing=small?.145:-min(.205,183/innerWidth+.053)
cam.setViewOffset(innerWidth,innerHeight,small?0:innerWidth*framing,small?innerHeight*framing:0,innerWidth,innerHeight)}
$('equip').onclick=()=>closeGear(true);$('cancelKit').onclick=()=>closeGear(false)
for(let i=0;i<4;i++)$('focus'+i).onclick=()=>posePart(i)
for(let i=0;i<4;i++)for(let d of [-1,1])$('pick'+i+(d===1?'next':'prev')).onclick=()=>rollPick(i,d)
function kitKeys(k){
if(k==='Escape')closeGear(false)
else if(k==='Enter')closeGear(true)
else if(k==='ArrowRight'||k==='ArrowLeft')fitting.goal+=k==='ArrowRight'?.48:-.48
else if(k==='Space')posePart((fitting.part+1)%4)}

function updateMenu(){
$('issue').textContent='Mountain '+(index+1)+' / '+courses.length
let network=''
for(let [id,[name,w,c,pts]] of lines.entries()){
let d=''
for(let n=max(0,pts[0][0]);n<=pts[pts.length-1][0];n+=3)d+=(d?'L':'M')+(4+n/16).toFixed(1)+' '+(26+pathX(id,n)*.18).toFixed(1)
network+='<path d="'+d+'" stroke="'+(id>=11?'#ff6178':'#ffffff')+'" stroke-width="1.7"/>'}
$('profile').innerHTML=network+'<path d="M1 23h6v6H1zM81 23h6v6h-6z" fill="#fff"/>'
$('sound').innerHTML=icon('M3 9h4l5-5v16l-5-5H3z'+(muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14'))
$('name').textContent=C[0];put('level',C[1]+' · '+found.length+'/'+stops.length+' visited')
$('mapStart').innerHTML='<span>Mountain View</span>'+cap('M');let b=book(),row=(id,name,note)=>$(id).innerHTML='<span>'+name+'</span><small>'+note+'</small>'
row('start','Free ride',b.score?b.score.toLocaleString()+' pts':'')
row('free','Avalanche',b.outrun?b.outrun+' / 600 m':'')
row('extreme','Extreme lines',Object.keys(b.wins||{}).length+' / 3')
row('lodgeStart','Summit Lodge','')
$('sports').querySelectorAll('button').forEach((b,i)=>{let on=SPORTS[i].id===sport;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});$('sportName').textContent=SPORTS.find(s=>s.id===sport).name}
function show(s){if(s!=='map')leaveAtlas();$('atlasUI').hidden=s!=='map';cut.visible=s!=='home';$('trailMap').hidden=true;$('box').className='panel';mode=s;$('back').hidden=s!=='ride';$('danger').hidden=!chase;immersive=false;$('pause').hidden=false;$('menu').hidden=$('shade').hidden=s!=='home';$('play').hidden=s!=='ride';$('hud').hidden=!['ride','pause'].includes(s);$('modal').hidden=true}
function home(){if(P&&(mode==='ride'||mode==='pause')&&free)bankLine(true);if(fitting)closeGear(false);if(mode==='ride'||mode==='pause'){if(exploring())keepWake();persist()}wake=[];chase=false;tour=null;if(!free||!trailBuilt){free=true;course()}reset();show('home');updateMenu()}
function choose(n){index=(index+n+3)%3;save.course=index;persist();course();home()}
function retryLine(){if(rings)startRings(rings.id);else if(mode==='ride'&&exploring()&&!foot&&!liftTrip&&!P.blackStart&&respawn())return;else if(exploring()&&P.blackStart)dropBlack(blackRuns[P.blackStart-11]);else start()}
function start(){if(fitting)closeGear(true);if(trailBuilt!==exploring())course()
try{audio()}catch{muted=true;ctx=null}keepWake();wake=[];reset();show('ride');tone(330);cam.position.set(0,1.84,3.87)
clear(echo);P.stop=free&&flight(P.sport);if(free)setMark(P,12);say(chase?'Escape the slide':exploring()?'':(tour?'Cup '+(index+1)+'/3 · ':'')+C[0],1.35)}
function ghostRider(){
let copy=rider.clone();copy.traverse(m=>{if(m.isSkinnedMesh){m.visible=false;return}if(m.geometry){m.castShadow=false;m.geometry=m.geometry.clone();m.material=new T.MeshBasicMaterial({color:0x14b4e4,transparent:true,opacity:.42,depthWrite:false})}});copy.position.set(0,0,0);copy.rotation.set(0,1.38,0);echo.add(copy)}
function dialog(title,html,actions){
$('modal').hidden=false;$('box').innerHTML='<h2>'+title+'</h2>'+html
let row=document.createElement('div');row.className='row'
actions.forEach(([name,fn],i)=>{let b=document.createElement('button');b.innerHTML='<span>'+name+'</span>'+(title==='Paused'&&{Resume:cap('Esc'),Restart:cap('R'),'Mountain View':cap('M')}[name]||'');b.onclick=fn;if(!i)b.className='cta';row.append(b)});$('box').append(row)
if(title==='Paused'||mode==='done'&&actions.some(([label])=>label==='Ride again'||label==='Retry')){
let last=row.lastElementChild
function add(name,fn,key){let b=document.createElement('button');b.innerHTML='<span>'+name+'</span>'+(key?cap(key):'');b.onclick=fn;row.insertBefore(b,last)}
if(readyReplay())add('Replay',replay,'T')
if(title==='Paused'&&exploring())add('Field journal',openBook)}}
const stat=(a,b)=>'<div class=stat><span>'+a+'</span><strong class=lime>'+b+'</strong></div>'
function help(){
let section=(title,rows,tip)=>'<section><h3>'+title+'</h3>'+rows.map(([a,b])=>'<div class="stat"><span>'+a+'</span><b class=caps>'+b.split(' ').map(k=>k==='/'?'<i>or</i>':cap(k.replaceAll('_',' '))).join('')+'</b></div>').join('')+(tip?'<p>'+tip+'</p>':'')+'</section>'
dialog('Controls','<div class="guidebook">'+
section('On snow',[['Turn','A D'],['Push off, then tuck','W'],['Brake to a stop','S'],['Drift','← →'],['Switch stance','A + →'],['Jump, hold then release','Space'],['Retry from last start','R']],'Hold W from slow to push, even uphill. Tucking is faster but turns wide and flattens jumps. The bar beside you is impact. Hard landings and rough snow fill it. When it is full you are knocked out. Ride smoothly and it drains.')+
section('In the air',[['Spin','A D'],['Front or backflip','↑ ↓'],['Left or right hand grab','Q E'],['Tweak a grab','↑ ↓ ← →'],['Shifty','← →']],'Push as you leave the lip for a fast rotation, or a moment later for a slow one. Let go early and you come round for the landing.')+
section('Wingsuit',[['Dive or catch the wind','W S'],['Turn','A D'],['Dodge','← →'],['Steady','Shift'],['Parachute','Space']],'You cannot land a wingsuit. Open the parachute first. Points come from flying close.')+
section('Paraglider',[['Lean in or back','W S'],['Turn','A D'],['Brake to land','Shift']],'Stay near a slope to ride the updraft.')+
section('Sports',[['Sport wheel, hold','Tab'],['Pick directly','1 2 3 4']],'')+section('On foot',[['Dismount or ride','X'],['Walk','W A S D'],['Turn','← →'],['Run','Shift']],'Drag to orbit around. Walk to a door or object to see its prompt.')+
section('Inside a lodge',[['Front or balcony door','F / T'],['Store or collect board','B'],['Take or sip cocoa','G'],['Return mug','J']],'Collect your board and return your mug before leaving.')+
section('Mountain',[['Board lift or toggle 4×','F'],['Mountain View','M'],['Binoculars, when stopped','B'],['Replay last 12 s','T'],['Look back, hold','V'],['Change camera','C'],['Helmet camera, hold','G'],['Hide HUD','H'],['Pause or restart','Esc / R']],'Red trails are extreme. Escape an avalanche by riding 600 m or staying outside the slide for two seconds. Enter the Cup for timed runs.')+section('Controller',[['Turn, tuck, spin','Left_stick'],['Drift, brake, flip','Right_stick'],['Jump, then right grab','RT'],['Left grab or steady','LT'],['Sport wheel','RB'],['Helmet camera','LB'],['Retry','Y'],['Mountain View','B'],['Walk','X'],['Replay','D-pad_up'],['Pause','Start']],'')+'</div>',[['Close',()=>mode==='pause'?pause():home()]])}
function pause(){if(liftTrip){show('pause');keys={};liftDrag=null;dialog('Chairlift',stat(liftTrip.l.name,round(liftTrip.f*100)+'%'),[['Resume',resume],['Menu',home]]);return}if(exploring())persist();show('pause');keys={};dialog('Paused',stat(C[0],free?(chase?'Avalanche':'Free ride'):fmt(P.t))+(free?stat('Vertical drop',round(-height(P.x,P.d))+' m')+stat('Tricks',P.tricks)+stat('Score',(P.score+(P.combo?worth(P.combo):0)).toLocaleString()):'')+stat(free?'Distance':'Score',free?round(P.distance)+' m':P.score),[['Resume',resume],['Restart',retryLine],exploring()?['Mountain View',()=>{show('ride');openMap()}]:['Controls',help],['Menu',home]])}
function resume(){show('ride')}
const medals=['Bronze','Silver','Gold']
function leg(n){free=false;index=n;course();start()}
$('cup').onclick=()=>challenges_()
const cupDialog=()=>dialog('Alpine Cup','<p>Ride all three courses in order. Earn 1 point for finishing, 1 for beating the clock and 1 for reaching the score target on each run.</p>'+courses.map(c=>stat(c[0],fmt(c[3])+' · '+c[4]+' pts')).join('')+stat('Personal best',(save.cup||0)+' / 9')+'<p>Earn 6 points for silver or 8 for gold. Retry the current run before advancing.</p>',[['Start cup',()=>{tour=[];leg(0)}],['Back',home]])
function standings(){
let points=tour.reduce((s,r)=>s+r.medal+1,0)
save.cup=max(save.cup||0,points);persist()
dialog(medals[points>=8?2:points>=6?1:0]+' cup',tour.map((r,i)=>stat(courses[i][0],medals[r.medal]+' · '+r.score+' pts')).join('')+stat('Cup points',points+' / 9')+stat('Total time',fmt(tour.reduce((s,r)=>s+r.t,0)))+stat('Personal best',save.cup+' / 9'),[['New cup',()=>{tour=[];leg(0)}],['Menu',home]])}
function finish(){
if(free){show('done');dialog('Free ride',stat('Distance',round(P.distance)+' m')+stat('Tricks landed',P.tricks)+stat('Wipeouts',P.falls)+stat('Score',P.score),[['Ride again',start],['Menu',home]]);return}
let p=P,b=save[index],fast=!b||p.t<b.time
save[index]={time:fast?p.t:b.time,path:fast?ghost:b.path,score:max(p.score,b?.score||0)};persist();show('done');tone(392,.6,1047)
let medal=(p.t<=C[3]?1:0)+(p.score>=C[4]?1:0)
save[index].medal=max(medal,b?.medal||0);persist();let actions=tour?[[index===2?'Cup results':'Continue cup',()=>{tour[index]={medal,score:p.score,t:p.t};if(index===2)standings();else leg(index+1)}],['Retry',start],['Menu',home]]:[['Ride again',start],['Next run',()=>{choose(1);start()}],['Menu',home]]
dialog(medals[medal]+' run',stat(C[0],fast?'New best time':'Finish')+stat('Time  /  '+fmt(C[3]),fmt(p.t))+stat('Score  /  '+C[4],p.score)+stat('Gates',p.hits+' / '+total)+stat('Tricks landed',p.tricks)+stat('Wipeouts',p.falls)+'<p>Hit the time and score targets in one run for gold.</p>',actions)}
$('help').onclick=help;$('gear').onclick=openGear;
$('sound').onclick=()=>{muted=!muted;save.muted=muted;persist();audio();tone(550);updateMenu()}
$('free').onclick=beginChase;$('prev').onclick=()=>choose(-1);$('next').onclick=()=>choose(1);$('start').onclick=start;$('pause').onclick=pause
onkeydown=e=>{let k=e.code;if(!ready||e.metaKey||e.ctrlKey||e.altKey)return;if(k==='Tab'&&mode==='ride')e.preventDefault();if(e.repeat)return;if(k==='Space'||k==='Enter')e.preventDefault()
if(fitting){kitKeys(k);return}if(lens){filmKey(k);return}
if(mode==='ride'&&liftTrip){
if(k==='Escape'||k==='KeyP')pause()
else if(k==='KeyF')toggleExpress()
else if(k==='KeyC')changeView()
else if(k==='KeyH'){immersive=!immersive;$('hud').hidden=immersive;$('pause').hidden=immersive}
else keys[k]=true
return}
if(wheelOpen()&&mode==='ride'){
if(k==='ArrowRight'||k==='ArrowDown'||k==='KeyD')aimWheel(wheelAt+1)
else if(k==='ArrowLeft'||k==='ArrowUp'||k==='KeyA')aimWheel(wheelAt-1)
else if(k==='Enter'||k==='Space')closeWheel(true)
else if(k==='Escape')closeWheel(false)
else if(/^Digit[1-4]$/.test(k)){aimWheel(+k[5]-1);closeWheel(true)}
return}
if(mode==='ride'&&(k==='Tab'||k==='ShiftLeft'&&!foot&&P.stop)){openWheel();return}
if(/^Digit[1-4]$/.test(k)&&(mode==='ride'||mode==='home'&&$('modal').hidden)){pickSport(SPORTS[+k[5]-1].id);return}
if(k==='KeyF'&&liftNear()){boardChair();return}
if(glass){if(k==='Escape'||k==='KeyB')closeGlass();else keys[k]=true;return}
if(k==='KeyT'&&(mode==='ride'||mode==='pause'||mode==='done')&&!foot){replay();return}
if(k==='KeyL'&&mode==='home'&&$('modal').hidden){openBook();return}
if(mode==='map'){atlasKey(k);return}
if(k==='KeyM'&&mode==='home'&&$('modal').hidden){openMap();return}
// Lists answer to the arrow keys, Enter and the shortcut printed on the row.
let open=!$('modal').hidden,rows=open?[...$('box').querySelectorAll('button:enabled')]:mode==='home'?homeRows.map($):null
if(rows&&(k==='ArrowUp'||k==='ArrowDown')){e.preventDefault();moveFocus(rows,k==='ArrowUp'?-1:1);return}
if(open&&(k==='Enter'||k==='Space')){(rows.includes(document.activeElement)?document.activeElement:$('box').querySelector('.cta')||rows[0])?.click();return}
let hot=open&&k!=='Escape'&&$('box').querySelector('.row kbd[data-c="'+k+'"]');if(hot){hot.closest('button').click();return}
if(k==='Escape'||k==='KeyP'){if(mode==='ride')pause();else if(mode==='pause')resume();else home();return}
if(mode==='home'&&$('modal').hidden){if(k==='ArrowLeft'||k==='ArrowRight')choose(k==='ArrowLeft'?-1:1);if(k==='Enter'||k==='Space')(document.activeElement?.matches('#menu button')?document.activeElement:$('start')).click()}
else if(mode==='ride'){if(k==='KeyB'&&!inside)openGlass();else if(k==='KeyB')lodgeAction('rack');else if(k==='KeyG'&&foot)lodgeAction('cocoa');else if(k==='KeyT')lodgeAction('deck');else if(k==='KeyJ')lodgeAction('put');else if(k==='KeyX')toggleFoot();else if(k==='KeyF')lodgeAction('door');else if(k==='KeyM')openMap();else if(k==='KeyH'){immersive=!immersive;$('hud').hidden=immersive;$('pause').hidden=immersive}else if(k==='KeyR')retryLine();else if(k==='KeyC')changeView();else down(k)}}
addEventListener('keydown',e=>document.querySelectorAll('kbd[data-c="'+e.code+'"]').forEach(k=>k.classList.add('on')))
addEventListener('keyup',e=>document.querySelectorAll('kbd[data-c="'+e.code+'"]').forEach(k=>k.classList.remove('on')))
const homeRows=['start','mapStart','free','extreme','lodgeStart']
function moveFocus(list,by){
let at=list.indexOf(document.activeElement);list[at<0?(by>0?0:list.length-1):(at+by+list.length)%list.length]?.focus()}
onkeyup=e=>{keys[e.code]=false;if(e.code==='Tab'||e.code==='ShiftLeft')closeWheel(true)};onblur=()=>{if(mode==='ride')pause();if(lens)setPlaying(false)}
document.querySelectorAll('[data-k]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);down(b.dataset.k)};b.onlostpointercapture=()=>keys[b.dataset.k]=false})
function hud(){
if(liftTrip)return
updateCompass()
$('back').hidden=immersive;$('danger').hidden=!chase
if(chase){
put('danger',escapeTime>0?'Clear in '+(2-escapeTime).toFixed(1)+' s':'Avalanche   ·   '+max(0,round(gap))+' m behind')
$('danger').style.background=gap<22?'#a72e19ed':'#182538d9'}
let run=P,c=run.combo
$('flow').hidden=immersive||!free||foot||!(c||run.score)
if(!$('flow').hidden){
$('flowTotal').textContent=run.score.toLocaleString()+' pts';$('flowTotal').hidden=!run.score;$('flowLine').hidden=!c
if(c){$('flowPoints').textContent=c.pts.toLocaleString();$('flowMult').textContent='×'+c.mult;$('flowBar').style.transform='scaleX('+clamp(c.left/lineTime,0,1).toFixed(3)+')'}}
$('play').classList.toggle('quiet',run.t>12);$('hud').classList.toggle('flying',!!run.air)
let up=aloft(run)&&!immersive;$('flightbar').hidden=!up;$('kitCall').hidden=immersive||!!inside||!free
if(up&&!(rings&&!rings.done))$('junction').hidden=true
if(up){$('agl').textContent=max(0,round(run.agl||0))+' m up';}
if(rings&&!rings.done&&!immersive){$('junction').hidden=false;put('junction',(rings.c.race?'Gate ':'Ring ')+min(rings.list.length,rings.next+1)+' / '+rings.list.length+(rings.time===null?'':'  ·  '+(run.t-rings.time).toFixed(1)+' s'))}
let p=P;if(p.attempt&&!foot&&!immersive&&exploring()&&(!$('junction').textContent.includes('ahead')||$('junction').hidden)){
$('junction').hidden=false;let split=splitTime(p);put('junction',(p.t-p.attempt.time).toFixed(2)+' s  ·  '+(split===null?max(0,round(blackRuns[p.attempt.j].to-6-p.d))+' m left':(split<0?'−':'+')+abs(split).toFixed(2)+' vs best'))}
$('tips').hidden=free&&!chase&&(p.soar?p.soar>9:p.t>11&&!p.air&&!p.stop);$('scorebox').hidden=free;$('clock').hidden=$('gates').hidden=free;$('points').textContent=p.score.toLocaleString();$('multi').textContent='Score'+(p.chain?' ×'+p.chain:'');$('gates').textContent=p.hits+' / '+total+' gates';$('time').textContent=fmt(p.t);$('dist').textContent=max(0,round(C[2]-p.d))+' m left';$('bar').style.width=p.d/C[2]*100+'%';$('speed').textContent=round(p.v*3.6)
let gg=free?clamp(p.g||0,0,1):0,showG=!foot&&gg>.04&&!immersive&&!glass;$('gbar').hidden=!showG;if(showG){$('gfill').style.transform='scaleY('+gg.toFixed(3)+')';$('gbar').classList.toggle('hot',gg>.62)}
let drain=foot||immersive?0:clamp(max((gg-.5)*1.3,(p.gShock||0)*.55),0,.92);$('drain').hidden=drain<.02;$('drain').style.opacity=drain
put('notice',p.air&&!p.soar&&!p.crash?free?trickName(p,true):airLabel(p,true,round(p.spin)/180,grabbing()):p.t<until?msg:'');let warn=p.air&&!p.soar&&(abs(p.spin-round(p.spin/180)*180)>65||abs(p.flip-round(p.flip/360)*360)>75);$('notice').style.color=warn?'#ff9566':'#faf8ee'
$('frontKey').textContent=p.soar?'Dive':p.air?'Front':p.stop?'Go':p.push||p.v<8?'Push':'Tuck';$('grabKey').style.display=p.soar?'none':'';$('jumpKey').textContent=p.soar?p.sport==='wing'?'Chute':'':'Jump';$('airDown').textContent=p.soar&&p.sport==='glide'?'Flare':p.soar?'Climb':p.air?'Back':'Brake';put('tips',p.soar?(p.sport==='wing'?'[W] Dive · [S] Catch the wind · [A][D] Turn · [←][→] Dodge · [Shift] Steady · [Space] Parachute':'[W] Lean in · [S] Lean back · [A][D] Turn · [Shift] Brake to land'):p.air?free?'[A][D] Spin · [↑][↓] Flip · [←][→] Shifty · [Q][E] Grab':'[↑] Frontflip · [↓] Backflip · [←][→] Spin · [E] Grab':chase?'Escape sideways or ride '+max(0,Math.ceil(600-p.d))+' m · [↑] Tuck':p.stop&&free?flight(p.sport)?'[Space] Jump off · [A][D] Turn · [Shift] Sport':'[W] Ride · [Shift] Sport · [B] Binoculars · [M] Mountain View':p.t<14?free?'[A][D] Turn · [←][→] Drift · [W] '+(p.push||p.v<8?'Push':'Tuck')+' · [S] Brake · [Space] Hold, release to jump · [R] Retry':'[←][→] Carve · [↑] Tuck · [↓] Brake · [Space] Jump':free?C[0]+'   ·   '+(p.distance/1000).toFixed(2)+' km   ·   '+round(-height(p.x,p.d))+' m descent':'Gold   '+fmt(C[3])+'   /   '+C[4]+' pts')}
if(typeof window!=='undefined')window.addEventListener('pagehide',persist)
// Hold the frame rate by trading resolution. Steps back if a lower resolution does not help (a capped display).
const detail={scale:1,sum:0,n:0,good:0,wait:6,before:0,locked:false}
function fitDetail(ms){
let q=detail
if(q.locked||mode!=='ride'||document.hidden||ms>120){q.sum=q.n=0;return}
q.sum+=ms;if(++q.n<75)return
let avg=q.sum/q.n;q.sum=q.n=0
if(q.before){
let helped=avg<q.before*.94;q.before=0
if(!helped){q.miss=(q.miss||0)+1;if(q.miss>=2){q.scale=1;q.locked=true;onresize();return}}else q.miss=0}
if(avg>19.2&&q.scale>.55){q.before=avg;q.scale=max(.55,q.scale*.85);q.good=0;if(q.raised){q.wait*=2;q.raised=false}onresize()}
else if(avg<17.4&&q.scale<1){if(++q.good>=q.wait){q.good=0;q.scale=min(1,q.scale/.85);q.raised=true;onresize()}}
else q.good=0}
onresize=()=>{cam.aspect=innerWidth/innerHeight;renderer.setPixelRatio(max(.6,min(1.6,devicePixelRatio)*detail.scale));renderer.setSize(innerWidth,innerHeight)};onresize()
const blendFrom=span=>{if(P&&mode==='ride')rig.transition={time:0,x:P.x,y:P.y,d:P.d,pos:cam.position.clone(),q:cam.quaternion.clone(),lens:cam.fov,span}}
// ---- Sports ----
const SPORTS=[
{id:'board',name:'Snowboard',note:'Carve, spin and grab'},
{id:'ski',name:'Skis',note:'Faster edges, tighter turns'},
{id:'wing',name:'Wingsuit',note:'Dive for speed, skim for points'},
{id:'glide',name:'Paraglider',note:'Slow, high and steady'}]
const sportIcon={
board:'<path d="M4 20 20 4M6.500 21.500c-2 1-4-1-3-3L17.500 3.500c2-1 4 1 3 3zM9 12l3 3M13 8l3 3"/>',
ski:'<path d="M8 2v20M8 2c-1.500 0-1.500 2-1.500 3v17H8M14 2v20M14 2c1.500 0 1.500 2 1.500 3v17H14M3 7v13M2 18h2M20 7v13M19 18h2"/>',
wing:'<path d="M12 4v5M12 9 2 13l5 1 3 7h4l3-7 5-1zM12 4a1.600 1.600 0 1 0 0-.01"/>',
glide:'<path d="M2 9c3-6 17-6 20 0-3-1.500-5-1.500-6.700 0-2-1.500-4.600-1.500-6.600 0C7 7.500 5 7.500 2 9zM2 9l9 9M22 9l-9 9M8.700 9l2.700 9M15.300 9l-2.700 9M12 18v4"/>'}
const flight=k=>k==='wing'||k==='glide'
let sport=SPORTS.some(s=>s.id===save.sport)?save.sport:'board',ground=save.ground==='ski'?'ski':'board'
let gearRig={}
function skiTexture(n){
return printMap('ski'+n,192,1536,(c,w,h)=>{
let [a,b,d,label]=[['#11272c','#ff5c20','#f6ebcf','RIDGELINE'],['#102936','#35b3c0','#e6f7f8','DRIFT'],['#241318','#d23223','#f6cd92','REDLINE'],['#23262a','#cca557','#f3ead5','SUMMIT']][n]
c.fillStyle=a;c.fillRect(0,0,w,h);c.fillStyle=b
for(let y=-200;y<h;y+=430){c.beginPath();c.moveTo(0,y);c.lineTo(w,y+190);c.lineTo(w,y+330);c.lineTo(0,y+140);c.fill()}
c.fillStyle=d;for(let y=120;y<h;y+=430){c.beginPath();c.moveTo(0,y);c.lineTo(w,y+190);c.lineTo(w,y+206);c.lineTo(0,y+16);c.fill()}
c.save();c.translate(w*.5,h*.27);c.rotate(-pi/2);c.fillStyle='#fff';c.font='700 96px Barlow,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(label,0,0);c.restore()})}
// One ski: rockered tip and tail, side cut, brake and two-piece binding. The boot sits at the origin and faces -z.
function skiBlade(p,n,bare){
let shape=(u,v,dy)=>{let z=-.93+1.78*v,tip=smooth((-z-.55)/.38),tail=smooth((z-.6)/.25)
let w=(.052-.013*cos((z+.05)*1.9)+.004)*(1-tip**5*.92)*(1-tail**6*.5)
return [(u*2-1)*w,.012+dy+.115*max(0,(-z-.60)/.33)**2+.035*max(0,(z-.62)/.23)**2+.006*cos(z*1.7),z]}
let top=panelMesh(p,0xffffff,6,70,(u,v)=>shape(1-u,v,0),skiTexture(n));top.material.roughness=.3
panelMesh(p,0x10151b,6,70,(u,v)=>shape(u,v,-.014)).material.roughness=.4
for(let s of [0,1]){let e=[];for(let i=0;i<=24;i++)e.push(shape(s,i/24,-.008));cable(p,0xaab4bb,e,.0042)}
roundPart(p,0x1a222b,0,.032,-.168,.066,.034,.085,.01);roundPart(p,palettes[style][4],0,.055,-.172,.05,.022,.05,.008)
roundPart(p,0x1a222b,0,.036,.158,.07,.042,.10,.01);roundPart(p,palettes[style][4],0,.072,.165,.046,.05,.034,.008)
roundPart(p,0x59636c,0,.026,0,.05,.008,.30)}
function skiPole(p){
pipe(p,0x141b22,[0,0,-.04],[0,0,.10],.017,.015,12)
pipe(p,palettes[style][4],[0,0,.10],[0,0,.5],.0085,.008,10);pipe(p,0xdfe5ea,[0,0,.5],[0,0,1.02],.0078,.006,10)
let basket=mesh(p,new T.CylinderGeometry(.045,.05,.008,20),0x141b22,0,0,.96);basket.rotation.x=pi/2
pipe(p,0xaab4bb,[0,0,1.02],[0,0,1.07],.006,.002,8)
cable(p,0x141b22,[[0,.012,-.03],[.03,.05,.0],[.02,.06,.05],[0,.014,.06]],.005)}
// Ram-air canopy. Local origin is the pair of risers at the shoulders.
function buildCanopy(p){
let g=group(p),pal=palettes[style],R=4.3,span=1.02,cells=23,rows=12
let pt=(u,v,low)=>{let a=(u-.5)*2*span,q=abs(u-.5)*2,cell=abs(sin(pi*u*cells)),ch=2.15*(1-.42*q**2.4)
let bulge=(low?-.02:.10)*cell,h=low?-.03*sin(pi*v):.30*Math.sqrt(v)*(1-v)*1.7*(1-.35*q)
let r=R+h+bulge*(1-.55*v)*sin(pi*min(1,v*1.4+.12));return [r*sin(a),r*cos(a)-R+5.0,-.95+.32*q*q+ch*v]}
let pos=[],col=[],idx=[],U=cells*4,tone=new T.Color
for(let low of [0,1]){let base=pos.length/3
for(let j=0;j<=rows;j++)for(let i=0;i<=U;i++){pos.push(...pt(i/U,j/rows,low));let c=min(cells-1,floor(i/4)),k=abs(c-(cells-1)/2)
tone.set(k<2?pal[4]:k<6?pal[0]:k<9?pal[1]:pal[0]);if(!low&&j>rows-3)tone.set(pal[1]);tone.multiplyScalar((low?.62:1)*(.86+.14*abs(sin(pi*i/4))));col.push(tone.r,tone.g,tone.b)
if(i&&j){let n=base+j*(U+1)+i;idx.push(n-U-2,n-U-1,n,n,n-1,n-U-2)}}}
let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals()
let m=mesh(g,geo,0xffffff);m.material.vertexColors=true;m.material.side=T.DoubleSide;m.material.roughness=.7;m.material.emissive.set(0xffffff);m.material.emissiveIntensity=.0;m.material.userData.keep=true
m.material.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*vec3(1.,.93,.84)*.26;\n#include <opaque_fragment>')}
let lines=[]
for(let i=0;i<=10;i++)for(let v of [.08,.42,.78]){let u=.03+.94*i/10,[x,y,z]=pt(u,v,1),s=u<.5?-1:1
if(i===5)for(let k of [-1,1])lines.push(x,y,z,k*.21,0,0);else lines.push(x,y,z,s*.21,0,0)}
let lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(lines,3))
let cords=new T.LineSegments(lg,new T.LineBasicMaterial({color:0x26323f,transparent:true,opacity:.62}));g.add(cords)
return g}
// The wingsuit is cloth stretched between wrists, hips and ankles, so it is rebuilt from the pose each frame.
const suitCols=10,suitRows=8
function buildSuit(){
let n=3*(suitCols+1)*(suitRows+1),g=new T.BufferGeometry(),idx=[],uv=[],col=[],pal=palettes[style],a=color(pal[0]),b=color(pal[1]),c=color(pal[4])
for(let k=0;k<3;k++)for(let j=0;j<=suitRows;j++)for(let i=0;i<=suitCols;i++){
let q=k*(suitCols+1)*(suitRows+1)+j*(suitCols+1)+i,u=i/suitCols,v=j/suitRows
uv.push(u*2,v*2);let t=k===2?(v>.8?c:b):v>.86?c:u+v*.55>1.02?b:a;col.push(t.r,t.g,t.b)
if(i&&j)idx.push(q-suitCols-2,q-suitCols-1,q,q,q-1,q-suitCols-2)}
g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx)
let m=weave(mesh(rider,g,0xffffff),.04);m.material.vertexColors=true;m.material.side=T.DoubleSide;m.material.userData.keep=true;m.frustumCulled=false;return m}
function stretchSuit(t,flow){
let m=gearRig.suit;if(!m?.visible)return
let a=m.geometry.attributes.position,R=v=>v.applyQuaternion(torso.quaternion).add(torso.position),k=0
let put3=(p,bow)=>{a.setXYZ(k++,p.x,p.y,p.z+bow)}
let foot={}
for(let l of legs)foot[l.s]=new V(l.s*.045,.20,.03).applyQuaternion(l.boot.quaternion).add(l.boot.position)
let hip=pelvis.position
for(let arm of arms){let s=arm.s
let elbow=new V(0,-.301,0).applyQuaternion(arm.a.quaternion).add(arm.a.position)
let wrist=new V(0,-.27,0).applyQuaternion(arm.a.quaternion.clone().multiply(arm.fore.quaternion)).add(elbow)
let top=R(arm.a.position.clone().add(new V(-s*.03,-.03,.02)));elbow=R(elbow);wrist=R(wrist)
let side=hip.clone().add(new V(s*.15,.02,.02)),low=side.clone().lerp(foot[s],.55)
for(let j=0;j<=suitRows;j++){let v=j/suitRows
let inner=v<.5?top.clone().lerp(side,v*2):side.clone().lerp(low,v*2-1)
let outer=v<.5?top.clone().lerp(elbow,v*2):elbow.clone().lerp(wrist,v*2-1)
for(let i=0;i<=suitCols;i++){let u=i/suitCols,p=inner.clone().lerp(outer,u)
p.y+=.13*sin(pi*u)*v*v
put3(p,sin(pi*u)*sin(pi*min(1,.12+v*.8))*.10+.012*v*u*sin(t*46+u*7+v*5)*flow+.018*sin(pi*u)*v*sin(t*31+u*9)*flow)}}}
let crotch=hip.clone().add(new V(0,-.09,.03))
for(let j=0;j<=suitRows;j++){let v=j/suitRows,L=crotch.clone().lerp(foot[-1],v),Q=crotch.clone().lerp(foot[1],v)
for(let i=0;i<=suitCols;i++){let u=i/suitCols,p=L.clone().lerp(Q,u);p.y+=.12*sin(pi*u)*v*v
put3(p,sin(pi*u)*sin(pi*min(1,v*.85))*.07+.014*sin(pi*u)*v*sin(t*37+u*8)*flow)}}
a.needsUpdate=true;m.geometry.computeVertexNormals()}
function buildGear(){
gearRig={skis:[],poles:[]}
gearRig.pair=group(boardRig)
for(let s of [-1,1]){
let k=group(rider);skiBlade(k,deckStyle);gearRig.skis.push(k)
let c=group(gearRig.pair,0,.02+s*.012,0);c.rotation.set(0,pi/2,s>0?0:pi,'YXZ');skiBlade(c,deckStyle)
let pole=group(arms[s<0?0:1].fore,0,-.335,0);pole.rotation.x=-.34;skiPole(pole);gearRig.poles.push(pole)}
gearRig.loose=[0,1].map(()=>{let q=group(rider);skiPole(q);q.visible=false;return q})
gearRig.canopy=buildCanopy(rider);gearRig.suit=buildSuit()
gearRig.pack=torso.getObjectByName('bag')||null}
// Which kit is on the body right now.
function wearGear(k,onFoot){
let g=gearRig;if(!g.pair)return
let air=flight(k),ski=(air?ground:k)==='ski'
for(let c of boardRig.children)c.visible=(c===g.pair)===ski
boardRig.visible=onFoot||k==='board'
for(let s of g.skis)s.visible=k==='ski'&&!onFoot;for(let q of g.loose)q.visible=false
for(let p of g.poles)p.visible=k==='ski'&&!onFoot
g.suit.visible=k==='wing'&&!onFoot;g.canopy.visible=k==='glide'&&!onFoot
}
// ---- Flight ----
const FLY={
wing:{trim:-.335,dive:-1.0,climb:-.10,resp:2.6,bank:1.10,turn:1.20,drag:.0021,stall:24,top:78},
glide:{trim:-.11,dive:-.46,climb:.02,resp:2.6,bank:.80,turn:1.30,drag:0,stall:0,top:24}}
const aloft=p=>!!p?.soar
function launch(p,k){
let from=p.air||p.soar,way=p.yaw+(p.slip||0)
if(!p.soar)p.gam=from?clamp(Math.atan2(p.vy||0,max(8,p.v)),-.7,.6):.52
let kick={wing:27,glide:11.5}[k]
p.v=k==='glide'?clamp(p.v,9,18):max(p.v,kick)
if(!from)p.y=height(p.x,p.d)+.35
p.sport=sport=save.sport=k;blendFrom(.8);p.yaw=way;p.slip=0;p.lift=from?.12:k==='glide'?1.7:1.15;p.chute=false;p.stop=false;p.dodge=0;p.soar=.001;p.air=p.air||.001;p.bank=p.bank||0;p.open=k==='glide'?0:1
p.aerial=null;p.spin=p.flip=p.grab=p.edge=p.rail=0;p.attempt=null;p.rise=null
rig.spin=rig.flip=0;tail=null;keys.Space=false;ribbonReset()
tone(170,.5,360)
say(SPORTS.find(s=>s.id===k).name,1.1)}
function touchdown(p,ground0,dt){
let sink=(ground0-(p.floor??ground0))/dt-p.vy,k=p.sport,chute=p.chute
if(k==='wing'){crash('Hit the ground');p.y=ground0;return}
p.y=ground0;p.vy=0;p.floor=ground0;p.rise=null
if(sink>(chute?14:8.5)){crash('Landed too hard');return}
faceDown(p,3);blendFrom(.8);p.sport=ground;sport=save.sport=ground;p.soar=0;p.air=0;p.gam=0;p.bank=0;p.chute=false;keys.Space=false
stand(p);p.land=.001;p.impact=clamp(sink*.1,.3,.8);impactSound(p.impact*.7);say(sink<4?'Smooth landing':'Landed',1.1);bankLine(true)}
function soarTick(p,dt,I){
let steer=I.steer,k=p.sport,f=FLY[k],x=p.x,d=p.d
p.soar+=dt;p.air=p.soar;p.open=min(1,(p.open??1)+dt*1.35);p.lift=max(0,(p.lift||0)-dt)
let pitch=padState.y?-padState.y:(+!!(keys.ArrowDown||keys.KeyS))-(+!!(keys.ArrowUp||keys.KeyW)),dodge=padState.rx||(+!!keys.ArrowRight)-(+!!keys.ArrowLeft),steady=I.hold
let ground0=height(x,d),agl=p.y-ground0
let aim=pitch<0?f.trim+(f.dive-f.trim)*-pitch:f.trim+(f.climb-f.trim)*pitch
if(p.lift>0)aim=max(aim,k==='glide'?.42:.40)
if(steady&&k==='wing'){aim=min(aim,-.10);aim=max(aim,-.34)}
if(p.chute)aim=-1.05
else if(steady&&k==='glide')aim=-.62
if(f.stall&&p.v<f.stall)aim-=(f.stall-p.v)*.075
let lid=720;if(p.y>lid)aim=min(aim,f.trim-.12*min(3,(p.y-lid)/40))
p.gam+=(clamp(aim,-1.15,1)-p.gam)*(1-Math.exp(-dt*f.resp))
p.dodge=(p.dodge||0)+(dodge-(p.dodge||0))*(1-Math.exp(-dt*6))
p.bank+=(clamp(steer+dodge*.55,-1.35,1.35)*f.bank-p.bank)*(1-Math.exp(-dt*(k==='glide'?3.6:6.5)))
// The valley walls send the wind back toward the middle.
let rim=smooth(max((abs(x)-2230)/230,(-940-d)/230,(d-4790)/230)),home=wrapAngle(Math.atan2(-x,1900-d)-p.yaw)
p.yaw+=(sin(p.bank)*f.turn*(k==='glide'?1:clamp(36/max(16,p.v),.62,1.4))+rim*clamp(home*1.4,-1.1,1.1))*dt
if(k==='glide'){let want=p.chute?8:steady?7.5:pitch<0?14.5+7.5*-pitch:14.5-4*max(0,pitch);p.v+=(want-p.v)*(1-Math.exp(-dt*1.3))}
else{let thrust=steady?-.0021*p.v*p.v-1.2:0
p.v=clamp(p.v+dt*(-14.5*sin(p.gam)+thrust-f.drag*p.v*p.v-abs(p.bank)*.25),12,f.top)
if(p.v>f.top-.5)p.v=f.top}
let flat=p.v*cos(p.gam),ridge=k==='glide'&&!p.chute&&!steady&&agl<110&&pitch>=0?(1.7+1.5*max(0,pitch))*(1-agl/110):0
p.vy=p.v*sin(p.gam)+ridge
{let s_=k==='wing'?p.dodge*15:p.dodge*3;p.x+=(flat*sin(p.yaw)+s_*cos(p.yaw))*dt;p.d+=(flat*cos(p.yaw)-s_*sin(p.yaw))*dt}p.y+=p.vy*dt;p.distance+=p.v*dt
p.x=clamp(p.x,-2560,2560);p.d=clamp(p.d,-1400,5150)
if(rim>.4&&p.t>(p.rimSaid||0)){p.rimSaid=p.t+9;say('Edge of the range. The wind turns you back',2)}
if(keys.Space&&k==='wing'&&p.soar>.45){keys.Space=false;launch(p,'glide');p.chute=true;p.lift=0;say('Parachute',1);return}
let hut=huts.find(a=>abs(p.x-a.x)<4.8&&p.d-a.d> -4&&p.d-a.d<12)
if(hut&&p.y<hut.y+5){p.floor=ground0;crash();p.cool=2;p.x=hut.x+Math.sign(p.x-hut.x||1)*5.2;return}
strike(p,d);if(p.crash)return
let floorY=height(p.x,p.d);p.agl=p.y-floorY;p.floor=ground0
if(p.y<=floorY+.02){touchdown(p,floorY,dt);return}
skim(p,dt);ringCheck(p,d)}
// Flying close to the snow feeds the same line that tricks do.
function skim(p,dt){
let near=p.sport!=='glide'&&p.agl<10&&p.v>20&&p.soar>1
if(!near){if(p.near>1.2)say('Proximity  +'+p.nearSum.toLocaleString(),1.3);p.near=0;p.nearSum=0;return}
p.near=(p.near||0)+dt;let c=P.combo??={pts:0,mult:1,left:0},gain=dt*(30+(10-p.agl)*22)
p.nearSum=round((p.nearSum||0)+0)
p.skimmed=(p.skimmed||0)+gain;if(p.skimmed>=10){let n=10*floor(p.skimmed/10);p.skimmed-=n;c.pts+=n;p.nearSum+=n}
c.left=lineTime;let step=1+floor(p.near/1.6);if(step>(p.nearStep||0)){p.nearStep=step;if(step>1){c.mult=min(8,c.mult+1);chime(c.mult)}}
if(p.near<.1)p.nearStep=1
if(p.t>=until-.05||msg.startsWith('Proximity'))say('Proximity  +'+p.nearSum.toLocaleString(),.3)}
// ---- Ring runs ----
const runName=c=>typeof c.name==='string'?c.name:c.name()
// Rings hang off the terrain. Smoothing keeps every climb and dive inside what the wings can fly.
function easeRun(list,step,up,down){
for(let n=0;n<4;n++){for(let i=1;i<list.length;i++)list[i].y=max(list[i].y,list[i-1].y-step*down)
for(let i=list.length-2;i>=0;i--)list[i].y=max(list[i].y,list[i+1].y-step*up)}
return list}
function resortRun(c,bend,low,high){
let out=[]
for(let d=c.from,i=0;d<=c.to;d+=c.step,i++){let x=c.sway*sin(d/bend+index)*smooth((d-90)/160),y=height(x,d)+low+high*sin(i*1.35+index)
for(let k of [-24,-12,12,24])y=max(y,height(x,d+k)+c.r*.7)
out.push({x,y,d})}
return out}
const RINGS={
race:raceSpec(0,60,7,'Downhill'),slalom:raceSpec(1,46,9,'Slalom'),
wing:{name:'Eagle Line',sport:'wing',note:'Thread the rings in a wingsuit',color:'#ffffff',step:78,from:150,to:1130,r:9.5,sway:52,path(){return resortRun(this,148,15,9)},start:()=>[0,6,0],pin:()=>[112,64]},
drop:{name:()=>RANGE[index].peaks[1][0].replace('The ','')+' Drop',sport:'wing',far:true,note:'Off the summit and down the longest face',color:'#ffffff',step:92,r:12,
trace(from){let o=country.peaks[1],x=o.x,d=o.d,a=from,list=[],last=o.y+16
for(let i=0;i<20;i++){
let best=null;for(let k=-2;k<=2;k++){let q=a+k*.15,u=x+sin(q)*this.step,v=d+cos(q)*this.step,y=height(u,v),mid=height(x+sin(q)*46,d+cos(q)*46),cost=y+abs(k)*4+max(0,mid-(last+y)*.5)*2;if(!best||cost<best.cost)best={cost,q,u,v,y,mid}}
a=best.q;let y=max(best.y+17,2*(best.mid+13)-last,last-this.step*.70);if(y>last-this.step*.16||abs(best.u)>2150||best.v<-850||best.v>4650)break
x=best.u;d=best.v;last=y;list.push({x,y,d})}
return list},
best(){if(this.key===index)return this.got;let top=null;for(let k=0;k<24;k++){let a=k*pi/12,l=this.trace(a);if(!top||l.length>top.list.length)top={a,list:l}}this.key=index;return this.got=top},
path(){return this.best().list.slice(1).map(r=>({...r}))},start(){let o=country.peaks[1];return [o.x,o.d,this.best().a]},pin(){let o=country.peaks[1],a=this.best().a;return [o.x+sin(a)*230,o.d+cos(a)*230]}},
horn:{name:()=>RANGE[index].peaks[5][0].replace('The ','')+' Line',sport:'wing',far:true,note:'Off the summit and down the longest face',color:'#ffffff',step:92,r:12,
trace(from){let o=country.peaks[5],x=o.x,d=o.d,a=from,list=[],last=o.y+16
for(let i=0;i<20;i++){
let best=null;for(let k=-2;k<=2;k++){let q=a+k*.15,u=x+sin(q)*this.step,v=d+cos(q)*this.step,y=height(u,v),mid=height(x+sin(q)*46,d+cos(q)*46),cost=y+abs(k)*4+max(0,mid-(last+y)*.5)*2;if(!best||cost<best.cost)best={cost,q,u,v,y,mid}}
a=best.q;let y=max(best.y+17,2*(best.mid+13)-last,last-this.step*.70);if(y>last-this.step*.16||abs(best.u)>2150||best.v<-850||best.v>4650)break
x=best.u;d=best.v;last=y;list.push({x,y,d})}
return list},
best(){if(this.key===index)return this.got;let top=null;for(let k=0;k<24;k++){let a=k*pi/12,l=this.trace(a);if(!top||l.length>top.list.length)top={a,list:l}}this.key=index;return this.got=top},
path(){return this.best().list.slice(1).map(r=>({...r}))},start(){let o=country.peaks[5];return [o.x,o.d,this.best().a]},pin(){let o=country.peaks[5],a=this.best().a;return [o.x+sin(a)*230,o.d+cos(a)*230]}}}
let rings=null
const ringRoot=new T.Group;scene.add(ringRoot)
function clearRings(){if(!rings)return;rings=null;clear(ringRoot)}
function startRings(id){
let c=RINGS[id];free=true;chase=false;tour=null
sport=c.race?ground:c.sport;start();P.sport=sport;P.stop=false
let list=c.path()
rings={id,c,list,next:0,hits:0,time:null,done:false}
list.forEach((r,i)=>{let a=list[max(0,i-1)],b=list[min(list.length-1,i+1)],g=group(ringRoot,r.x,r.y,-r.d);r.n=new V(b.x-a.x,(b.y-a.y)*.6,a.d-b.d).normalize();g.quaternion.setFromUnitVectors(new V(0,0,1),r.n)
if(c.race){let m=new T.MeshBasicMaterial({color:0xffffff,transparent:true,fog:false}),turn=Math.atan2(b.x-a.x,b.d-a.d);g.quaternion.setFromAxisAngle(new V(0,1,0),-turn);r.mesh={parent:g,material:m}
for(let e of [-1,1]){let X=e*c.r,wx=r.x+cos(turn)*X,wd=r.d-sin(turn)*X,base=height(wx,wd)-r.y;pipe(g,0x1d2832,[X,base-.4,0],[X,base+3.4,0],.05,.045,8);let f=new T.Mesh(new T.PlaneGeometry(1.5,1.9),m);m.side=T.DoubleSide;f.position.set(X+e*.8,base+2.4,0);g.add(f)}
return}
let m=new T.Mesh(new T.TorusGeometry(c.r,.20,10,64),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,fog:false}));g.add(m);r.mesh=m
let n=new T.Mesh(new T.TorusGeometry(c.r-.75,.055,8,64),m.material);g.add(n)})
let a=c.start();P.x=a[0];P.d=a[1];settleAt(a[2],8);say(typeof c.name==='string'?c.name:c.name(),1.6)}
function ringCheck(p,old){
let R=rings;if(!R||R.done||p.crash)return
let r=R.list[R.next];if(!r)return
let dx=p.x-r.x,dy=p.y+.45-r.y,dz=r.d-p.d,ahead=dx*r.n.x+dy*r.n.y+dz*r.n.z,off=Math.sqrt(max(0,dx*dx+dy*dy+dz*dz-ahead*ahead))
if(ahead<0||off>420)return
if(R.time===null)R.time=p.t
let hit=R.c.race?Math.hypot(dx-ahead*r.n.x,dz-ahead*r.n.z)<R.c.r+1:off<R.c.r+.4
r.state=hit?1:-1;r.at=p.t;R.next++
if(hit){R.hits++;if(!R.c.race)p.v=min(FLY.wing.top,p.v+3.2);let c=P.combo??={pts:0,mult:0,left:0};c.pts+=100;c.mult=min(8,c.mult+1);c.left=lineTime;chime(c.mult)}
else soundHit(180,.07,.3,.6,'triangle')
if(R.next>=R.list.length)ringsOver(p)}
function ringsOver(p){
let R=rings,time=p.t-R.time,b=book(),all=b.rings??={},old=all[R.id],better=!old||R.hits>old.hits||R.hits===old.hits&&time<old.time
let medal=medalFor(R.c,R.list,R.hits,time);R.done=true;if(better)all[R.id]={hits:R.hits,time,medal:max(medal,old?.medal||0)};else if(old)old.medal=max(medal,old.medal||0)
bankLine(true);persist();milestone((medal?medalNames[medal]+' · ':'')+runName(R.c)+'  '+R.hits+' / '+R.list.length+'  '+time.toFixed(2)+' s');until=P.t+5}
function drawRings(t){
if(!rings)return
rings.list.forEach((r,i)=>{let next=i===rings.next,m=r.mesh,age=r.state?t-r.at:0
m.parent.visible=!r.state||age<.7
m.material.color.set(r.state===1?0x7dffb8:r.state===-1?0xff6178:next?0xff7a2e:0xffffff).multiplyScalar(next||r.state===1?2.1:1.05)
m.material.opacity=r.state?1-age/.7:next?1:.55
if(!rings.c.race)m.parent.scale.setScalar(r.state===1?1+age*.9:next?1+.025*sin(t*6):1)})}
// ---- Choosing a sport ----
function pickSport(k){
if(mode==='home'||mode==='map'){
sport=k;save.sport=k;if(!flight(k))ground=save.ground=k;persist();if(mode==='home'){P.sport=k;rig={transition:null};updateMenu()}return}
if(mode!=='ride'||liftTrip||!P||P.crash||P.sport===k&&!foot)return
if((!free||chase)&&flight(k)){say(chase?'Outrun this one on the snow':'The Cup is raced on snow',1.4);return}
if(foot){if(inside||action||pick<MOUNT){say('Step outside first',1.2);return}
let hut=huts.some(a=>abs(a.x-P.x)<4.6&&P.d-a.d> -3.72&&P.d-a.d<11.74);if(hut){say('Step clear of the walls',1.2);return}
changeBoots()}
if(flight(k)){
if(!flight(P.sport)){ground=save.ground=P.sport||ground}
if(P.stop){P.sport=sport=save.sport=k;persist();say('[Space] Jump off',2);return}
launch(P,k);persist();return}
if(P.soar){if((P.agl??99)>16){say('Too high. Get closer to the snow',1.4);return}
let v=P.vy;P.soar=0;P.air=0;P.chute=false;leaveSnow(P,v,true);P.v=min(P.v*cos(P.gam||0),36);P.gam=P.bank=0}
P.sport=sport=ground=save.sport=save.ground=k;persist();rig.swap=1;tone(260,.12,390);say(SPORTS.find(s=>s.id===k).name,.9)}
// ---- Helmet camera ----
let view=save.view||0;const viewNames=['Chase camera','Wide camera','Helmet camera']
function changeView(){view=(view+1)%3;wide=view===1;save.view=view;save.wide=wide;persist();say(viewNames[view],.8)}
const onHelmet=()=>mode==='ride'&&!foot&&!liftTrip&&!P.crash&&!rear&&!glass&&(view===2||!!padState.gopro||!!keys.KeyG)
const headEye=new V(),fpBase=new T.Quaternion(),fpAdd=new T.Quaternion()
function helmetCamera(p,dt){
let on=onHelmet();head.visible=!(on||glass);rig.helmet=on;if(!on)return
slope.updateMatrixWorld(true);head.getWorldPosition(headEye)
let way=p.yaw+(p.slip||0)*.5,tilt,roll
if(p.soar){tilt=p.sport==='glide'?-.22:clamp(p.gam-.05,-1.1,.5);roll=-(p.bank||0)*(p.sport==='glide'?.3:.72)}
else{let ahead=(height(p.x+sin(way)*5,p.d+cos(way)*5)-height(p.x,p.d))/5;tilt=p.air?-.24:Math.atan(ahead)*.7-.10;roll=-(p.edge||0)*.20}
rig.fpYaw=(rig.fpYaw??way)+wrapAngle(way-(rig.fpYaw??way))*(1-Math.exp(-dt*12));rig.fpTilt=(rig.fpTilt??tilt)+(tilt-(rig.fpTilt??tilt))*(1-Math.exp(-dt*7));rig.fpRoll=(rig.fpRoll??roll)+(roll-(rig.fpRoll??roll))*(1-Math.exp(-dt*9))
fpBase.setFromEuler(new T.Euler(rig.fpTilt,-rig.fpYaw,rig.fpRoll,'YXZ'))
if(p.air&&!p.soar){fpBase.setFromEuler(new T.Euler(rig.fpTilt-p.flip*pi/180,-rig.fpYaw-p.spin*pi/180*.92,rig.fpRoll,'YXZ'))}
cam.quaternion.copy(fpBase);cam.position.copy(headEye).add(new V(0,.06,-.10).applyQuaternion(fpBase))
if(!calm.matches&&!p.air&&p.v>3){let k=min(1,p.v/30)*.006;cam.position.y+=k*sin(p.t*37)+k*.6*sin(p.t*61)}
cam.fov=82+min(14,p.v*.24);cam.updateProjectionMatrix()}
// ---- Binoculars ----
let glass=null
function openGlass(){
if(glass){closeGlass();return}
if(mode!=='ride'||!exploring()||liftTrip||inside||P.air||P.crash)return
if(!foot&&!P.stop){if(P.v>1){say('Stop first. Hold [S]',1.1);return}stand(P)}
glass={yaw:P.yaw,tilt:-.04,fov:26,hold:0,on:null};keys={};$('glass').hidden=false;$('play').hidden=$('hud').hidden=true}
function closeGlass(){if(!glass)return;glass=null;$('glass').hidden=true;keys={};if(mode==='ride'){$('play').hidden=false;$('hud').hidden=immersive}}
function glassFrame(dt){
let g=glass,s=g.fov/40;g.yaw+=((+!!(keys.KeyD||keys.ArrowRight))-(+!!(keys.KeyA||keys.ArrowLeft))+padState.x)*dt*1.5*s;g.tilt=clamp(g.tilt+((+!!(keys.KeyW||keys.ArrowUp))-(+!!(keys.KeyS||keys.ArrowDown))+padState.y)*dt*1.1*s,-.9,.8)
g.fov=clamp(g.fov+((+!!keys.ShiftLeft)-(+!!keys.Space))*dt*30,7,42)
cam.position.set(P.x,P.y+1.72,-P.d);cam.rotation.set(g.tilt,-g.yaw,0,'YXZ');cam.fov=g.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();head.visible=false;slope.visible=false
let best=null,near=.10;for(let [o,up] of [...country.peaks.map(o=>[o,10]),...country.towns.map(o=>[o,12])]){pin.set(o.x,o.y+up,-o.d).project(cam);let r=Math.hypot(pin.x*cam.aspect,pin.y);if(pin.z<1&&r<near){near=r;best=o}}
if(best!==g.on){g.on=best;g.hold=0}
let log=places(),known=best&&log.includes(best.name)
if(best&&!known){g.hold+=dt;if(g.hold>.9){log.push(best.name);persist();chime(4);known=true}}
$('glassName').textContent=best?best.name:'';$('glassNote').textContent=best?(Math.hypot(best.x-P.x,best.d-P.d)/1000).toFixed(1)+' km  '+(known?'Drop zone unlocked':'Hold steady'):'Look for summits and villages'
$('glassRing').style.setProperty('--p',known?1:clamp(g.hold/.9,0,1))}
// ---- Challenges: gates down a face, medals, instant retry ----
const medalNames=['','Bronze','Silver','Gold']
function traceFace(o,from,gap,bend){
let x=o.x,d=o.d,a=from,list=[]
for(let i=0;i<18;i++){for(let n=0;n<gap/8;n++){let f=fallLine(x,d,a);a+=clamp(wrapAngle(f-a),-.22,.22);x+=sin(a)*8;d+=cos(a)*8}
let drop=height(x-sin(a)*gap*.6,d-cos(a)*gap*.6)-height(x,d)
if(drop<gap*.6*.05||abs(x)>2250||d<-950||d>4800||country.lakes.some(l=>Math.hypot((x-l.x)/l.rx,(d-l.d)/l.rd)<1.2))break
let s=(i%2?1:-1)*bend*(i?1:0),u=x+cos(a)*s,v=d-sin(a)*s;list.push({x:u,d:v,y:height(u,v)})}
return list}
// The two longest skiable faces on this map become its races.
let faces=null
function raceFaces(){
if(faces?.index===index)return faces
let all=country.peaks.map((o,k)=>{let top=null;for(let n=0;n<10;n++){let a=n*pi/5,l=traceFace(o,a,60,0);if(!top||l.length>top.n)top={k,a,n:l.length}}return top}).sort((a,b)=>b.n-a.n)
return faces={index,list:all}}
function raceSpec(k,gap,bend,label){return {race:true,sport:'ground',far:true,name:()=>country.peaks[raceFaces().list[k].k].name.replace('The ','')+' '+label,note:'Every gate, top to bottom. Medals on time',color:'#ff9a4a',r:7.5,
path(){let f=raceFaces().list[k];return traceFace(country.peaks[f.k],f.a,gap,bend)},start(){let f=raceFaces().list[k],o=country.peaks[f.k],a=f.a;return [o.x+sin(a)*6,o.d+cos(a)*6,a]},pin(){let l=this.path(),m=l[min(2,l.length-1)]||country.peaks[0];return [m.x,m.d]}}}
function medalFor(c,list,hits,time){
let len=0;for(let i=1;i<list.length;i++)len+=Math.hypot(list[i].x-list[i-1].x,list[i].d-list[i-1].d)
let par=len/(c.race?25:41),share=hits/list.length
if(share<.7)return 0
return share===1&&time<=par?3:share>=.9&&time<=par*1.22?2:1}
function challenges_(){
let b=book(),rows=Object.entries(RINGS).map(([id,c])=>{let r=b.rings?.[id];return '<button class="lineTask" data-run="'+id+'"><span><strong>'+runName(c)+'</strong><small>'+(c.race?'Race on snow':SPORTS.find(s=>s.id===c.sport).name)+'</small></span><b>'+(r?(medalNames[r.medal||0]?medalNames[r.medal]+'  ':'')+r.time.toFixed(2)+' s':'New')+'</b></button>'}).join('')
rows+=blackRuns.map((r,j)=>'<button class="lineTask" data-line="'+j+'"><span><strong>'+r.label+'</strong><small>Extreme line</small></span><b>'+(b.wins?.[j]?b.wins[j].toFixed(2)+' s':'New')+'</b></button>').join('')
dialog('Challenges','<div class="brief"><strong>'+C[0]+'</strong><span>Press R at any time to retry</span></div><div id="goals">'+rows+'</div>',[['Back',home],['Alpine Cup',cupDialog]])
$('box').querySelectorAll('[data-run]').forEach(e=>e.onclick=()=>startRings(e.dataset.run));$('box').querySelectorAll('[data-line]').forEach(e=>e.onclick=()=>{free=true;chase=false;tour=null;dropBlack(blackRuns[+e.dataset.line])})}
let wheelAt=-1
function openWheel(){
if(mode!=='ride'||liftTrip||inside||action||P.crash)return
wheelAt=max(0,SPORTS.findIndex(s=>s.id===(P.sport||'board')));$('wheel').hidden=false;$('wheel').querySelectorAll('button').forEach((b,i)=>b.disabled=(!free||chase)&&flight(SPORTS[i].id));aimWheel(wheelAt)}
function aimWheel(i){wheelAt=(i+SPORTS.length)%SPORTS.length
$('wheel').querySelectorAll('button').forEach((b,j)=>b.classList.toggle('on',j===wheelAt));$('wheelName').textContent=SPORTS[wheelAt].name;$('wheelNote').textContent=SPORTS[wheelAt].note}
function closeWheel(go){if($('wheel').hidden)return;$('wheel').hidden=true;if(go)pickSport(SPORTS[wheelAt].id)}
const wheelOpen=()=>!$('wheel').hidden
// ---- Body poses for skis and flight ----
const follow_=(key,target,speed,dt)=>rig[key]=(rig[key]??target)+(target-(rig[key]??target))*(1-Math.exp(-speed*dt))
function plantLeg(l,hip,ankle,pole,turn=0,pitch=0,roll=0){
let v=hip.clone().sub(ankle),len=min(v.length(),.872),n=v.normalize();ankle=hip.clone().addScaledVector(n,-len)
let dir=pole.clone();dir.addScaledVector(n,-dir.dot(n)).normalize()
let knee=ankle.clone().lerp(hip,.49).addScaledVector(dir,Math.sqrt(max(.0008,.437**2-len*len*.25)))
align(l.shin,ankle,knee,.44);align(l.thigh,knee,hip,.46);l.knee.position.copy(knee)
l.boot.rotation.set(pitch,turn,roll,'YXZ')
l.boot.position.copy(ankle).sub(new V(0,.187,.024).applyQuaternion(l.boot.quaternion))}
function tumbleRider(p){
if(!(p.crash>0&&p.crashSpan>.79&&free))return false
let f=clamp(1-p.crash/p.crashSpan,0,1),u=1-(1-min(1,f/.80))**1.7,a=2*pi*p.rolls*u,wild=1-smooth((f-.55)/.35)
let c=cos(p.yaw),s=sin(p.yaw),t=p.t
let roll=new T.Quaternion().setFromAxisAngle(new V(-c,0,-s),a).multiply(new T.Quaternion().setFromAxisAngle(upAxis,wild*(1.1*sin(a*.5)+p.twist*u)))
rider.quaternion.premultiply(roll)
let pivot=new V(0,.62,0)
rider.position.copy(pivot).sub(pivot.clone().applyQuaternion(rider.quaternion));rider.position.y+=wild*(-.22+.42*abs(sin(a*.5+.4)))+.02
for(let arm of arms){arm.a.rotation.x+=wild*1.5*sin(t*11+arm.s*2);arm.a.rotation.z+=wild*arm.s*(.5+.6*sin(t*9+arm.s));arm.fore.rotation.x+=wild*.7*sin(t*13+arm.s)}
torso.rotation.x-=wild*.34;head.rotation.x+=wild*.2*sin(t*12)
return true}
function animateSki(p,t,dt,menu){
let F=(k,v,s)=>follow_(k,v,s,dt)
let ph=p.push||0,row=menu||p.air||p.stop?0:F('row',+(ph>0),10),pull_=ph<.45?smooth(ph/.45):1-smooth((ph-.45)/.55)
let air=F('air',+!!p.air,12),g=F('grab',+(!!p.air&&grabbing()),10),edge=F('edge',menu?.03*sin(t*.8):p.rail?0:p.edge*(p.air?.3:1),9)
let tuck=F('tuck',+(!!(keys.KeyW||padState.y>.55)&&!menu&&!p.air&&!p.stop&&!p.push),7),brake=F('skid',p.air||menu||p.stop?0:max(+!!(keys.ArrowDown||keys.KeyS||padState.y<-.6),abs(p.drift||0)*.85),9)
let load=F('load',min(1,(p.load||0)/.5),14),bounce=p.land?sin(min(pi,p.land*8))*Math.exp(-p.land*3)*(p.impact||1):0
let dx=sin(p.yaw),dz=cos(p.yaw),comp=clamp(height(p.x+dx,p.d+dz)+height(p.x-dx,p.d-dz)-2*height(p.x,p.d),-.12,.12)
let ride=menu?0:(.012*sin(p.distance*1.1)+F('compress',comp*.9,13))*(1-air)
let bend=clamp((menu?.10:.26)+abs(edge)*.26+.40*tuck+.25*brake+air*(.38+.35*sin(p.flip*pi/360)**2)+.34*g+bounce*1.4+ride*4+.42*load+row*(.05+.42*pull_),0,1)
let balance=F('balance',edge,5.5),h=.952-.30*bend+(menu?.006*sin(t*1.7):0),lean=menu?0:edge*(.40+.26*smooth(p.v/22))*(1-air)
let hip=new V(-.10*balance*(1-air),h,.05+.13*bend);pelvis.position.copy(hip);torso.position.copy(hip)
let skate=menu||p.air||p.stop?0:max(smooth((4.2-p.v)/2),row*.35)*(brake?0:1)
let cross=g*.24,wedge=.0
for(let [i,l] of legs.entries()){
let s=l.s,stagger=-s*edge*.10*(1-air),kick=skate*.10*sin(t*6+(s>0?pi:0))
let a=new V(s*(.112+.03*tuck+.05*air*(1-g)+.02*brake)-cross*s*.4,.187+max(0,s*sin(lean)*.112*1.2)+air*.10,.024+stagger+kick+air*(.05+.10*s*sin(t*3)*.4))
let tip=air*(.10-.20*g)+wedge
plantLeg(l,hip.clone().add(new V(s*.10,-.03,0)),a,new V(s*.10-.22*edge,0,-1),-s*(menu?.10:.02+skate*.32)+s*cross,tip,g*s*.2)
let k=gearRig.skis[i];k.position.copy(l.boot.position);k.quaternion.copy(l.boot.quaternion)}
torso.rotation.order='YXZ'
torso.rotation.set((menu?-.06:-.30)-.34*bend-.36*tuck-.24*g+row*(.10-.46*pull_)+.02*sin(t*2),-.30*balance+(menu?.10*sin(t*.5):0)-.7*brake*(p.side||1),-.16*balance)
head.rotation.set((menu?.04:.30)+.26*bend+.36*tuck+.12*g+row*.30*pull_,.26*balance+(menu?-.22+.12*sin(t*.6):0)+.6*brake*(p.side||1),.12*balance)
let swing=sin(p.t*2.3)*.03
for(let arm of arms){let s=arm.s,inside=max(0,s*edge)
arm.a.rotation.set(-.3,0,s*.4,'ZXY')
let push=p.stop?0:skate*sin(t*6)*.24
let goal=menu?new V(s*.36,h+.02+.01*sin(t*1.6+s),-.20):new V(s*(.40-.24*tuck+.20*air+.05*abs(edge)),h+.12+.05*tuck-.10*inside+.16*air+swing*s-.1*load,-.40-.08*tuck+.18*air-.10*inside+push)
if(s*(p.grabSide||1)>0&&g>.02)goal.lerp(new V(.20*s,.30,p.aerial?.tweak==='nose'?-.5:p.aerial?.tweak==='tail'?.62:.18),g)
if(row>.01)goal.lerp(new V(s*.30,h+.30-.46*pull_,-.56+.84*pull_),row)
reachArm(arm,goal,1)}
for(let [i,pole] of gearRig.poles.entries()){let s=i?1:-1;pole.rotation.x=-.30+row*(.12+.62*pull_)+.62*tuck+.32*air+(menu?-.32:0)-.25*max(0,s*edge)}
let spin=F('yaw2',menu?-2.89+.046*sin(t*.64):brake*1.12*(p.side||1),9)
if(p.air){rig.spin=-p.spin*pi/180+(p.shift||0);rig.flip=p.flip*pi/180}
else for(let k of ['spin','flip'])rig[k]=((rig[k]||0)-round((rig[k]||0)/(2*pi))*2*pi)*Math.exp(-dt*17)
let heading=menu?0:free?p.yaw:Math.atan2(p.u,max(4,p.v))
rider.rotation.set(-rig.flip+air*clamp(p.vy*.016,-.2,.16),-heading+(menu?spin:-spin)+rig.spin+(p.reverse?pi:0),-lean,'YXZ')
let pivot=new V(0,.78*air,0)
rider.position.copy(pivot).sub(pivot.clone().applyQuaternion(rider.quaternion))
if(tumbleRider(p))return
if(!p.air&&!p.rail&&free&&!menu){let low=Infinity
for(let ex of [-.14,.14])for(let ez of [-.62,0,.55]){let v=new V(ex,.0,ez).applyQuaternion(rider.quaternion).applyQuaternion(slope.quaternion);low=min(low,v.y+p.y-height(p.x+v.x,p.d-v.z))}
rider.position.y=clamp(-low-.01,-.05,.16)}}
function animateFlight(p,t,dt,menu){
let F=(k,v,s)=>follow_(k,v,s,dt),k=p.sport||sport,seat=F('seat',k==='glide'&&!menu?1:0,3.4),jet=0
let up=menu?1:0,bank=menu?0:p.bank||0,gam=menu?0:p.gam||0,dive=F('dive',menu?0:smooth((-gam-.28)/.5),5),flare=F('flare',menu?0:smooth((gam+.02)/.34),5)
let prone=menu?0:F('prone',1-seat,k==='glide'?3:4.2),buzz=menu?0:.006*sin(t*37)+.004*sin(t*53)
let h=.955,hip=new V(0,h-.06*seat,.02);pelvis.position.copy(hip);torso.position.copy(hip)
F('balance',bank*.4,5);rig.skid=0
torso.rotation.order='YXZ';torso.rotation.set(menu?-.05+.012*sin(t*1.7):.10*prone*(1-dive)+.16*seat+buzz,menu?.08*sin(t*.5):0,-.10*bank*prone)
head.rotation.set(menu?.03:prone*(.92-.25*dive)-.10*seat+.05*sin(t*1.1),menu?-.22+.12*sin(t*.6):-.30*bank,0)
for(let l of legs){let s=l.s,wide=(menu?.13:.30*(1-dive*.55)*(1-jet*.62)+.03)
let a=new V(s*wide,.19,menu?.02:.05+.05*flare-.03*dive+.01*sin(t*24+s))
if(seat>.001)a.lerp(new V(s*(.12+.02*sin(t*1.3+s)),.50+.02*sin(t*1.7+s*2),-.58),seat)
plantLeg(l,hip.clone().add(new V(s*.10,-.03,0)),a,new V(s*.1,.15*seat,-1),-s*.12,menu?0:-.95*prone+.45*seat,0)}
for(let arm of arms){let s=arm.s
arm.a.rotation.set(0,0,s*.5,'ZXY')
let goal
if(menu)goal=k==='glide'?new V(s*.30,h+.74+.01*sin(t*1.3+s),-.10):new V(s*(.52+.01*sin(t*1.5)),h+.02,-.02)
else{let turn=s*bank
goal=new V(s*(.70-.34*dive-.30*jet*(1-flare*.5)),h+.16-.24*dive+.10*flare-.10*jet-.05*turn,.02+.10*turn-.05*flare+.012*sin(t*29+s))
if(seat>.001)goal.lerp(new V(s*.28,h+.70-.22*max(0,turn)*1.4-.30*flareOf(p),-.12),seat)}
reachArm(arm,goal,1)}
if(menu){rider.position.set(0,0,0);rider.rotation.set(0,-2.89+.046*sin(t*.64),0,'YXZ')}
else{
let q=new T.Quaternion().setFromEuler(new T.Euler((gam+.10)*(1-seat)+seat*.05,-p.yaw,-bank*(1-.35*seat),'YXZ'))
q.multiply(new T.Quaternion().setFromAxisAngle(new V(1,0,0),-pi/2*prone))
rider.quaternion.copy(q);let pivot=new V(0,h,0),at=new V(0,.42*prone+.62*seat,0)
rider.position.copy(at).sub(pivot.applyQuaternion(q))}
let c=gearRig.canopy
if(c.visible){let o=smooth(p.open??1),sway=.03*sin(t*1.4)
c.position.set(0,h+.40,.02);c.scale.set(max(.06,o**1.6),max(.25,.45+.55*o),max(.2,o));c.rotation.set(-.05+sway*.5+.10*(1-o),0,-.10*bank+sway*.6)}
stretchSuit(t,menu?.12:clamp(p.v/40,.3,1.2))}
const flareOf=p=>+!!(keys.ArrowDown||keys.KeyS||padState.y<-.4)
// Wingtip vapour.
const ribbonN=70,ribbons=[-1,1].map(()=>{let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(ribbonN*6),3));let f=new Float32Array(ribbonN*2),idx=[]
for(let i=0;i<ribbonN;i++){f[i*2]=1-i/(ribbonN-1);f[i*2+1]=-f[i*2];if(i)idx.push(i*2-2,i*2-1,i*2+1,i*2-2,i*2+1,i*2)}
g.setAttribute('fade',new T.BufferAttribute(f,1));g.setIndex(idx)
let m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{power:{value:0}},vertexShader:'attribute float fade;varying float f,e;void main(){f=abs(fade);e=sign(fade);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float f,e;uniform float power;void main(){float soft=1.-e*e;gl_FragColor=vec4(vec3(1.04),f*soft*soft*power*smoothstep(1.,.93,f));}'}))
m.frustumCulled=false;m.visible=false;scene.add(m);return {m,g,pts:[]}})
const side_=new V(),eye_=new V()
function ribbonReset(){for(let r of ribbons){r.pts.length=0;r.m.visible=false}}
function drawRibbons(p){
let on=aloft(p)&&p.sport!=='glide'&&mode==='ride'
for(let [i,r] of ribbons.entries()){
r.m.visible=on;if(!on){r.pts.length=0;continue}
let s=i?1:-1,arm=arms[i],pt=new V(0,-.29,0).applyMatrix4(arm.fore.matrixWorld)
r.pts.unshift(pt);if(r.pts.length>ribbonN)r.pts.pop()
let a=r.g.attributes.position;for(let k=0;k<ribbonN;k++){let q=r.pts[min(k,r.pts.length-1)],w=.02+.30*(k/ribbonN)**.8,n=r.pts[min(k+1,r.pts.length-1)];side_.subVectors(q,n).cross(eye_.subVectors(cam.position,q)).normalize().multiplyScalar(w);a.setXYZ(k*2,q.x-side_.x,q.y-side_.y,q.z-side_.z);a.setXYZ(k*2+1,q.x+side_.x,q.y+side_.y,q.z+side_.z)}
a.needsUpdate=true;r.m.material.uniforms.power.value=.05+.30*smooth((p.v-30)/30)+.16*abs(p.bank||0)}}
// Snow lifted off the slope by a low pass.
function wakeSnow(p,dt){
if(!aloft(p)||p.agl>5||p.v<18||p.sport==='glide')return
let {position,flight:vel,life}=sprayGeo.attributes,f=(1-p.agl/5)*p.v/40,n=min(60,floor(dt*2600*f))
for(let i=0;i<n;i++){let k=sprayCursor++%sprayN,a=(Math.random()-.5)*2.6,b=-Math.random()*p.v*dt-1.2,x=p.x+cos(p.yaw)*a+sin(p.yaw)*b,d=p.d-sin(p.yaw)*a+cos(p.yaw)*b
position.setXYZ(k,x,height(x,d)+.05,-d);vel.setXYZ(k,cos(p.yaw)*a*1.6+sin(p.yaw)*p.v*.16,.8+Math.random()*2.6*f,sin(p.yaw)*a*1.6-cos(p.yaw)*p.v*.16);life.setXYZ(k,p.t,.5+.7*Math.random(),.5+.5*Math.random())}
if(n)for(let q of [position,vel,life]){q.clearUpdateRanges?.();q.needsUpdate=true}}
function flightCamera(p,dt,t,x,d,y){
let k=p.sport,yaw=rig.camera=(rig.camera??p.yaw)+(p.yaw-(rig.camera??p.yaw))*(1-Math.exp(-dt*(k==='glide'?2.6:5.2)))
let pitch=rig.look=(rig.look??p.gam)+((k==='glide'?-.16:p.gam)-(rig.look??p.gam))*(1-Math.exp(-dt*3.4))
rig.view=(rig.view??+wide)+(+wide-(rig.view??+wide))*(1-Math.exp(-dt*6))
let far=(k==='glide'?8.2:4.5)+rig.view*3;rig.reach=(rig.reach??far)+(far-(rig.reach??far))*(1-Math.exp(-dt*3))
let lens=(k==='glide'?58:60)+clamp((p.v-20)*.55,0,24);rig.lens=(rig.lens??lens)+(lens-(rig.lens??lens))*(1-Math.exp(-dt*4));cam.fov=rig.lens
let fx=sin(yaw)*cos(pitch),fd=cos(yaw)*cos(pitch),fy=sin(pitch),r=rig.reach,ctr=y+(k==='glide'?1.7:.45)
let ex=x-fx*r,ed=d-fd*r,ey=ctr-fy*r*.8+(k==='glide'?1.0:1.15)
cam.position.set(ex,max(ey,height(ex,ed)+.7),-ed)
cam.lookAt(x+fx*14,ctr+fy*14+(k==='glide'?1.0:.55),-d-fd*14)
cam.rotateZ(-(p.bank||0)*(k==='glide'?.10:.26))
if(!calm.matches){let s=max(0,p.v-42)*.0006+(p.agl<8?.006:0);cam.position.x+=s*sin(t*57);cam.position.y+=s*(sin(t*49)+.6*sin(t*83))}}

$('sports').innerHTML=SPORTS.map(s=>'<button aria-label="'+s.name+'"><svg viewBox="0 0 24 24">'+sportIcon[s.id]+'</svg></button>').join('')+'<span id=sportName></span>'
$('sports').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>pickSport(SPORTS[i].id))
$('wheel').querySelector('nav').innerHTML=SPORTS.map((s,i)=>'<button style="--a:'+i*90+'deg" aria-label="'+s.name+'"><svg viewBox="0 0 24 24">'+sportIcon[s.id]+'</svg></button>').join('')
$('wheel').querySelectorAll('button').forEach((b,i)=>{b.onpointerenter=()=>{if(!b.disabled)aimWheel(i)};b.onclick=()=>{aimWheel(i);closeWheel(true)}})
$('wheel').onclick=e=>{if(e.target===$('wheel'))closeWheel(false)}
$('kitCall').innerHTML=cap('Tab')+'<span>Sport</span>';$('kitCall').onclick=openWheel
let ready=false
course();dress();home()
let last=performance.now()
// The frame is drawn in linear HDR, then lit by its own highlights: bloom, sun shafts, haze with distance, a soft film curve.
let portraitPass=null,gradeMix=1
const fullVertex='varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
function buildFrame(w,h){
let gl=renderer.getContext(),hdr=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))
let type=hdr?T.HalfFloatType:T.UnsignedByteType
let target=new T.WebGLRenderTarget(w,h,{type,colorSpace:hdr?T.NoColorSpace:T.SRGBColorSpace,samples:min(4,renderer.capabilities.maxSamples),depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)})
let small=()=>new T.WebGLRenderTarget(4,4,{type,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
let glow=[small(),small(),small(),small()]
let pass=(uniforms,fragmentShader)=>{let m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,fragmentShader,vertexShader:fullVertex,depthTest:false,depthWrite:false}));m.frustumCulled=false;return m}
let bright=pass({image:{value:target.texture},px:{value:new T.Vector2()}},`uniform sampler2D image;uniform vec2 px;varying vec2 coord;
void main(){vec3 c=vec3(0.);
for(int i=0;i<4;i++){vec2 o=vec2(mod(float(i),2.)*2.-1.,floor(float(i)*.5)*2.-1.);c+=min(texture2D(image,coord+o*px).rgb,vec3(4.));}
c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.92,1.7,l),1.);}`)
let blur=pass({image:{value:null},dir:{value:new T.Vector2()}},`uniform sampler2D image;uniform vec2 dir;varying vec2 coord;
void main(){vec3 c=texture2D(image,coord).rgb*.1964;
c+=(texture2D(image,coord+dir*1.411).rgb+texture2D(image,coord-dir*1.411).rgb)*.2969;
c+=(texture2D(image,coord+dir*3.294).rgb+texture2D(image,coord-dir*3.294).rgb)*.0945;
c+=(texture2D(image,coord+dir*5.176).rgb+texture2D(image,coord-dir*5.176).rgb)*.0104;
gl_FragColor=vec4(c,1.);}`)
let uniforms={image:{value:target.texture},depth:{value:target.depthTexture},glowA:{value:glow[1].texture},glowB:{value:glow[3].texture},px:{value:new T.Vector2()},lens:{value:new T.Vector3()},amount:{value:1},solar:{value:new V()},motion:{value:0},haze:{value:new T.Color()},warm:{value:new T.Color()},hazeRate:{value:0},grade:{value:1},night:{value:0},corner:{value:new T.Matrix4()},sunDir:{value:new V()}}
let quad=pass(uniforms,`uniform sampler2D image,depth,glowA,glowB;
uniform vec2 px;uniform vec3 lens,haze,warm,sunDir,solar;uniform float amount,motion,hazeRate,grade,night;uniform mat4 corner;
varying vec2 coord;
float skyAt(vec2 q){return step(.9999985,texture2D(depth,q).x);}
void main(){
vec2 p=coord,frame=p*2.-1.;
float z=texture2D(depth,p).x;
float dist=lens.x*lens.y/(lens.y-z*(lens.y-lens.x));
vec3 c=texture2D(image,p).rgb;
float blur=max(amount,0.)*smoothstep(lens.z+1.05,lens.z+13.,dist);
if(blur>.016){
vec2 r=px*blur,dir=vec2(1.,0.);float total=1.;
for(int i=0;i<16;i++){
vec2 q=p+dir*r*sqrt(float(i+1)*.0625);
float accept=step(1.-lens.x/(lens.z+1.),texture2D(depth,q).x);
c+=min(texture2D(image,q).rgb,vec3(3.))*accept;total+=accept;
dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;}
c/=total;}
float edge=dot(frame,frame);
if(amount<0.&&dist<48.){
// Paired depth samples cancel the slope of a flat surface.
float shade=0.;vec2 axis=vec2(.966,.259);
for(int j=0;j<6;j++){
float scale=(.023+.056*float(j))*min(1.,dist*.36);
vec2 stepUV=axis*px*(304.*scale/dist);
vec2 taps=vec2(texture2D(depth,p-stepUV).x,texture2D(depth,p+stepUV).x);
vec2 delta=(dist-lens.x*lens.y/(lens.y-taps*(lens.y-lens.x)))/scale;
vec2 occlusion=clamp(delta*.91,-1.,1.)*(1.-smoothstep(1.88,5.8,abs(delta)));
shade+=max(0.,occlusion.x+occlusion.y-.07);
axis=mat2(.363,-.932,.932,.363)*axis;}
c*=1.-clamp(shade*.10,0.,.42)*(1.-smoothstep(20.,48.,dist))*vec3(1.,.93,.74);}
float stretch=motion*smoothstep(.12,1.,edge)*smoothstep(3.6,7.,dist);
if(stretch>.001){
vec2 delta=(p-vec2(.5,.56))*stretch*.0052;
for(int i=1;i<7;i++)c+=min(texture2D(image,p-delta*float(i)).rgb,vec3(4.));
c/=7.;}
// Air between here and there. It glows toward the sun.
vec4 far4=corner*vec4(frame,1.,1.);vec3 ray=normalize(far4.xyz/far4.w);
float toSun=max(0.,dot(ray,sunDir));
if(z<.9999985){
float air=(1.-exp(-max(0.,dist-18.)*hazeRate))*.80;
if(z>.99995)air=.16+.22*pow(toSun,5.);
c=mix(c,mix(haze,warm,.62*pow(toSun,9.)),air*grade);}
vec3 bloom=texture2D(glowA,p).rgb*.26+texture2D(glowB,p).rgb*.30;
c+=bloom*grade;
if(solar.z>0.){
vec2 gap=(p-solar.xy)*vec2(px.y/px.x,1.);float r=length(gap)*max(1.,px.x/px.y);
float phase=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))),shaft=0.,seen=0.;
for(int i=0;i<12;i++){float t=(float(i)+phase)/12.;shaft+=skyAt(p+(solar.xy-p)*t*.96);}
for(int i=0;i<7;i++){float a=float(i)*2.4;seen+=skyAt(solar.xy+vec2(cos(a),sin(a))*px*3.4);}
seen=solar.z*seen/7.;shaft=solar.z*shaft/12.;
c+=warm*(shaft*.085*(1.-smoothstep(.0,.95,r))+seen*(.10*exp(-2.6*r)+.55*exp(-9.*r)));
// Lens: a few faint ghosts on the line through the middle of the frame.
vec2 mid=(vec2(.5)-solar.xy)*vec2(px.y/px.x,1.),q=(p-solar.xy)*vec2(px.y/px.x,1.);
float g1=length(q-mid*.62),g2=length(q-mid*1.32),g3=length(q-mid*1.72);
c+=seen*(vec3(.10,.17,.16)*smoothstep(.034,.026,g1)*.55+vec3(.20,.11,.07)*smoothstep(.020,.013,g2)*.6+vec3(.07,.10,.20)*smoothstep(.066,.05,g3)*.34);}
vec3 plain=c;
c*=1.-.10*edge;
// Shoulder keeps snow from clipping; the toe lifts into blue.
c=max(c,0.)*.70;
c=mix(c,c*c*(3.-2.*min(c,1.)),.22);
vec3 low=c,high=1.-.42*exp(-(c-.58)*2.38);
c=mix(low,high,step(.58,c));
float lum=dot(c,vec3(.2126,.7152,.0722));
c=mix(vec3(lum),c,night>.5?.80:1.10);
c=mix(c,c*vec3(.95,.985,1.09)+vec3(.006,.010,.022),1.-smoothstep(.0,.55,lum));
c=mix(c,c*vec3(1.03,1.005,.965),smoothstep(.55,.95,lum)*(1.-night));
c=mix(min(plain,vec3(1.)),c,grade);
c+=.006*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5);
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`)
return {target,quad,bright,blur,glow,u:uniforms,ortho:new T.OrthographicCamera(-1,1,1,-1,0,1),hdr}}
function drawMountain(){
if(!renderer.setRenderTarget){renderer.render(scene,cam);return}
let w=renderer.domElement.width,h=renderer.domElement.height
portraitPass??=buildFrame(w,h)
let {target,quad,bright,blur,glow,u,ortho}=portraitPass
if(target.width!==w||target.height!==h){target.setSize(w,h);glow.forEach((g,i)=>g.setSize(max(2,w>>(i<2?2:w<1000?3:4)),max(2,h>>(i<2?2:w<1000?3:4))))}
let near=mode==='map'?4:inside||fitting||rig.helmet?.06:mode==='home'?.14:.3;if(cam.near!==near){cam.near=near;cam.updateProjectionMatrix()}
u.px.value.set(h/w,1).multiplyScalar(.0026)
u.lens.value.set(cam.near,cam.far,cam.position.z)
cam.updateMatrixWorld()
let menu=mode==='home',map=mode==='map'
u.amount.value=menu?(fitting?[1.28,2.63,1.86,1.35][fitting.part]:.5):-1
u.motion.value=menu||map||liftTrip||foot?0:smooth((P.v-6)/21)
gradeMix+=((inside?0:1)-gradeMix)*.12;u.grade.value=gradeMix;u.night.value=index===2?1:0
u.haze.value.set([0xb3c8ee,0xdcb0be,0x38527c][index]);u.warm.value.set([0xfff1de,0xffc492,0x7ea0cc][index])
u.hazeRate.value=(map?.00009:index===2?.00062:.00036)*(exploring()?1:3.4)
u.corner.value.copy(cam.projectionMatrixInverse);let rot=new T.Matrix4().extractRotation(cam.matrixWorld);u.corner.value.premultiply(rot)
let sunward=new V(-.36,[.137,.105,.178][index],-1).normalize();u.sunDir.value.copy(sunward)
let dir=sunward.clone().applyQuaternion(cam.quaternion.clone().invert()),front=dir.z<-.01
dir.applyMatrix4(cam.projectionMatrix)
u.solar.value.set(.5+.5*dir.x,.5+.5*dir.y,index===2||!front||inside?0:smooth((1.35-max(abs(dir.x),abs(dir.y)))/.35))
renderer.setRenderTarget(target);renderer.render(scene,cam)
let step=(mesh,to)=>{renderer.setRenderTarget(to);renderer.render(mesh,ortho)}
bright.material.uniforms.px.value.set(1.2/w,1.2/h);step(bright,glow[0])
let b=blur.material.uniforms,run=(from,to,x,y)=>{b.image.value=from.texture;b.dir.value.set(x,y);step(blur,to)}
let qw=glow[0].width,qh=glow[0].height,ew=glow[2].width,eh=glow[2].height
run(glow[0],glow[1],1.6/qw,0);run(glow[1],glow[0],0,1.6/qh);run(glow[0],glow[2],1.2/ew,0);run(glow[2],glow[3],0,1.2/eh);run(glow[3],glow[2],3.2/ew,0);run(glow[2],glow[3],0,3.2/eh)
u.glowA.value=glow[0].texture
renderer.setRenderTarget(null);renderer.render(quad,ortho)}


let texturesReady=false,drawn=0
T.DefaultLoadingManager.onProgress=(url,done,all)=>boot.step(.45+.5*done/all)
T.DefaultLoadingManager.onLoad=()=>texturesReady=true
function settle(){
if(++drawn===2){// Paint lodge signs, prints and fir needles now, not mid-run.
let bench=new T.Group;for(let a of huts)buildHut(bench,{...a});clear(bench);firCrown??=growFir()}
if(drawn<3||!texturesReady||tileQueue.length)return
ready=true;boot.done();spruce()}
function frame(now){
if(!ready)settle()
fitDetail(now-last);pump(ready?aloft(P)?3+clamp((P.v-22)*.13,0,4):3:60)
let dt=clamp((now-last)/1000,0,foot?.15:.08);last=now;readPad(dt)
if(mode==='ride'){if(wheelOpen())dt*=.12;let n=Math.ceil(dt*120);if(P.hold>0)P.hold-=dt;else for(let i=0;i<n&&mode==='ride';i++)tick(dt/n);if(mode==='ride')hud()}
rideAudio()
if(lens){renderReplay(dt);requestAnimationFrame(frame);return}
if(mode==='home'||mode==='ride'){pose(now/1000,dt);if(mode==='ride')walkUI();drawMountain()}
else if(mode==='map'){atlasFrame(dt,now/1000);drawMountain()}
requestAnimationFrame(frame)}
requestAnimationFrame(frame)
