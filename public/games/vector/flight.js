
(async()=>{
const T=exports,$=s=>document.getElementById(s),V=(...a)=>new T.Vector3(...a),scene=new T.Scene, camera=new T.PerspectiveCamera(55,1,.12,85000),renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,logarithmicDepthBuffer:true}),ctx=$('hud').getContext('2d'),{sin,cos,abs,PI,floor,round,max,min,sqrt}=Math,clamp=(a,b,c)=>max(b,min(a,c)),mix=(a,b,t)=>a+(b-a)*t
let w,h,preset=0
onresize=()=>{w=innerWidth;h=innerHeight;renderer.setPixelRatio(min([1.4,.75,1,1.35,1.65,2][preset],devicePixelRatio));renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();$('hud').width=w*2;$('hud').height=h*2;$('hud').style.width=w+'px';$('hud').style.height=h+'px';ctx.scale(2,2)};onresize()
scene.fog=new T.FogExp2(0xb8d1df,.000074)
const sun=new T.DirectionalLight(0xffe1bd,2.65);sun.position.set(-.85,.48,-.54);scene.add(sun,new T.HemisphereLight(0xe4efff,0x817b72,1.64))
let seed=526,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),grid=Float32Array.from({length:65536},rand)
function noise(x,y){let i=floor(x),j=floor(y),a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);let k=(i+256*j)&65535;return mix(mix(grid[k],grid[k+1&65535],a),mix(grid[k+256&65535],grid[k+257&65535],a),b)}
T.ShaderChunk.common=T.ShaderChunk.common.replace('float average(', 'float vectorAverage(')
for(let name of ['fog_pars_vertex','fog_pars_fragment'])T.ShaderChunk[name]=T.ShaderChunk[name].replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 fogRay;')
T.ShaderChunk.fog_vertex=T.ShaderChunk.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; fogRay = mvPosition.xyz * mat3(viewMatrix);')
T.ShaderChunk.fog_fragment=T.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',`
float amber=smoothstep(.045,.202,fogColor.r-fogColor.b);
vec3 mistLight=fogColor;
if(amber>0.){
float meters=length(fogRay);
vec3 sight=fogRay/max(.001,meters);
float endHeight=max(0.,cameraPosition.y+fogRay.y-16.);
float lower=max(0.,cameraPosition.y-16.);
float layer=exp(-min(endHeight,lower)*.008)/(1.+abs(endHeight-lower)*.006);
float mu=max(0.,dot(sight,normalize(vec3(-.328,.134,-1.))));
float scatter=pow(mu,8.);
float aerosol=1.-exp(-meters*layer*(.000092+.000206*scatter));
float elevation=exp(-max(.0,sight.y)*7.8);
vec3 distant=mix(vec3(.243,.356,.449),vec3(.851,.73,.593),elevation);
distant+=vec3(.294,.213,.123)*pow(mu,6.)*(.3+.7*exp(-max(0.,sight.y)*2.))+.13*vec3(1.,.9,.76)*pow(mu,9.);
vec3 hazy=mix(vec3(.76,.652,.552)+scatter*vec3(.258,.212,.146),distant,smoothstep(2600.,12500.,meters));
mistLight=mix(fogColor,sRGBTransferEOTF(vec4(hazy,1.)).rgb,amber);
fogFactor=mix(fogFactor,1.-(1.-fogFactor)*(1.-aerosol),amber);
}
gl_FragColor.rgb=mix(gl_FragColor.rgb,mistLight,fogFactor);`)
const resources = {}
const paths = {
  "FLIGHTDECK_PCM": "assets/flightdeck_pcm.pcm",
  "WIDE_MAP": "assets/wide_map.bin",
  "FINE_MAP": "assets/fine_map.bin",
  "OUTLINE_DATA": "assets/outline_data.bin",
  "TOWN_DATA": "assets/town_data.json",
  "ROAD_DATA": "assets/road_data.json",
  "ZONES_JSON": "assets/zones_json.json",
  "DEM_DATA": "assets/dem_data.bin",
  "HIGH_DATA": "assets/high_data.bin",
  "HDR_DATA": "assets/hdr_data.bin"
}
let completed = 0
await Promise.all(Object.entries(paths).map(async ([key,path]) => {
 const response = await fetch(path)
 if (!response.ok) throw new Error(path+' '+response.status)
 resources[key] = path.endsWith('.json') ? await response.json() : new Uint8Array(await response.arrayBuffer())
 $('loading').textContent = 'Loading flight data  '+(++completed)+' / '+Object.keys(paths).length
}))
$('loading').textContent = 'Preparing the Caucasus…'
function decodeAsset(key){return resources[key]}
const demStream=new Blob([decodeAsset('DEM_DATA')]).stream().pipeThrough(new DecompressionStream('deflate'))
const dem=new Int16Array(await new Response(demStream).arrayBuffer())
const towns=resources.TOWN_DATA,roads=resources.ROAD_DATA
const inWorld=(x,z)=>x>=-422000&&x<774000&&z>=-462000&&z<434000
const zones=resources.ZONES_JSON
const hires=new Int16Array(await new Response(new Blob([decodeAsset('HIGH_DATA')]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
for(let i=0;i<hires.length;i+=1025)for(let j=i+1;j<i+1025;j++)hires[j]+=hires[j-1]
const drone=new Image();drone.src='assets/aerial_data.jpg'
const hdMap=new T.Texture(drone);hdMap.anisotropy=6
drone.onload=()=>{hdMap.needsUpdate=true}
let hdAvailable={value:0}
async function tidalMap(data,w,h){
let bytes=new Uint8Array(await new Response(new Blob([decodeAsset(data)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
let map=new T.DataTexture(bytes,w,h,T.RedFormat)
map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
return map}
const wideSea=await tidalMap('WIDE_MAP',4801,3601),fineSea=await tidalMap('FINE_MAP',2048,2048)
const ports=[5,8,9,10].map(i=>new T.Vector2(...zones[i]))
const tides={continental:{value:wideSea},inlets:{value:fineSea},ports:{value:ports}}
function sampleSea(map,x,z){
let {width:w,data:a}=map.image,i=floor(x)+floor(z)*w
x-=floor(x);z-=floor(z)
return (mix(mix(a[i],a[i+1],x),mix(a[i+w],a[i+w+1],x),z)-128)/127}
function coastDistance(x,z){
let d=sampleSea(wideSea,clamp((x+424000)/250,0,4799.99),clamp((z+464000)/250,0,3599.99))*1500
for(let i=0;i<4;i++){
let a=x-ports[i].x,b=z-ports[i].y,r=max(abs(a),abs(b))
if(r>15900)continue
let f=clamp((15900-r)/2900,0,1)
d=mix(d,1000*sampleSea(fineSea,512+1024*(i%2)+a/31.25,512+1024*floor(i/2)+b/31.25),f*f*(3-2*f))}
return d+clamp(1-abs(d)/120,0,1)*(3.3*sin(x*.024+sin(z*.031)*2.3)+2.4*sin(z*.059-x*.016)+1.1*sin(x*.193+z*.079))}
const tidalShader=`
uniform sampler2D continental,inlets;
uniform vec2 ports[4];
float tide(vec2 p){
float dist=(texture2D(continental,((p+vec2(424000.,464000.))/250.+.5)/vec2(4801.,3601.)).r*255.-128.)*(1500./127.);
for(int i=0;i<4;i++){
vec2 o=p-ports[i];float r=max(abs(o.x),abs(o.y));
if(r<15900.){
vec2 uv=(o/31.25+512.5+1024.*vec2(mod(float(i),2.),floor(float(i)*.5)))/2048.;
float bay=(texture2D(inlets,uv).r*255.-128.)*(1000./127.);
dist=mix(bay,dist,smoothstep(13000.,15900.,r));}}
return dist+clamp(1.-abs(dist)/120.,0.,1.)*(3.3*sin(p.x*.024+sin(p.y*.031)*2.3)+2.4*sin(p.y*.059-p.x*.016)+1.1*sin(p.x*.193+p.y*.079));}
`
function highDEM(x,z,y){
for(let j=0;j<zones.length;j++){
let a=x-zones[j][0],b=z-zones[j][1],d=max(abs(a),abs(b))
if(d>=16000)continue
a=a/31.25+512;b=b/31.25+512
let i=j*1050625+floor(a)+1025*floor(b);a-=floor(a);b-=floor(b)
let sample=mix(mix(hires[i],hires[i+1],a),mix(hires[i+1025],hires[i+1026],a),b)
if(y<0&&sample<=1)sample=-11
else if(y>=0)sample=max(1,sample)
let f=clamp((16000-d)/3000,0,1)
y=mix(y,sample,f*f*(3-2*f))}
return y}
// Relief stays clear of the approach corridor. The same function feeds collision and mesh sampling.
let realRelief=false
function escarpment(x,z){if(realRelief)return 0
if(x<1050||x>13800||z>950||z< -16400)return 0
let taper=clamp(min((x-1050)/590,(13800-x)/2900,(950-z)/2500,(z+16400)/3200),0,1)
let u=x+56*(noise(x/110,z/190)-.5)+315*(noise(x/790,z/1130)-.5)+91*(noise(x/235,z/345)-.5)
let v=z+121*(noise(x/190,z/310)-.5)+360*(noise(x/1750,z/1020)-.5)
let a=u+.15*v-2430,b=u+.32*v-890,c=u-.11*v-2360
let wall=0
for(let [dx,dz,h,w,r] of [[a,v+2180,815,880,970],[a-260,v+3550,1240,1310,1430],[a+355,v+4080,870,620,650],[c,v+5870,1020,940,1560],[c+395,v+7570,1180,1360,1320],[c,v+8860,870,1180,1730],[c+330,v+10210,1030,1140,1190],[b-3100,v+6500,1660,2890,3450],[b-650,v+11700,1520,2570,2280]]){
let q=(dx/w)**2+(dz/r)**2
wall=max(wall,h/(1+q*2.44))}
let rubble=0,f=.00168,g=.39
for(let i=0;i<6;i++){rubble+=g*(.48-abs(noise(u*f,v*f*.79)*2-1));f*=2.1;g*=.54}
let crags=0
for(let [X,Z,H,R] of [[1540,-2300,485,195],[1690,-2270,582,185],[1830,-2420,425,294],[1770,-3900,432,265],[1400,-5460,540,215],[1660,-6250,599,327],[2210,-2260,535,324]]){
let q=((u-X)/R)**2+((v-Z)/(R*1.3))**2
crags=max(crags,H/(1+q*q*.69+q*.42))}
wall=wall*.78+crags*.79
return taper*taper*(3-2*taper)*max(0,wall*(.91+rubble)+min(170,wall*.31)*noise(u/450,v/710))}
function surface(x,z){
let a=clamp((x+424000)/250,0,4799.99),b=clamp((z+464000)/250,0,3599.99),i=floor(a)+floor(b)*4801
a-=floor(a);b-=floor(b)
let y=a+b<=1?dem[i]*(1-a-b)+dem[i+1]*a+dem[i+4801]*b:dem[i+4802]*(a+b-1)+dem[i+1]*(1-b)+dem[i+4801]*(1-a)
y=highDEM(x,z,y)
if(y<=35||y<380&&abs(x+75600)<4000&&abs(z-71800)<5300){
let d=coastDistance(x,z)
if(d<=0)return max(-20,d*.18)
if(y>35){
 let cut=clamp((y-35)/45,0,1),f=clamp(d/89,0,1)
 let shelf=mix(min(max(.15,y),d*.135),max(1,y),clamp(d/240,0,1))
 y=mix(shelf,min(y,d*1.88)*(1.+.29*(noise(x/37,z/51)-.45)*(1.-f)),cut)
}else y=mix(min(max(.15,y),d*.135),max(1,y),clamp(d/240,0,1))}
if(abs(x)<1800&&abs(z)<3400){
let f=clamp(min((1520-abs(x+100))/860,(3350-abs(z))/950),0,1)
y=mix(y,16,f*f*(3-2*f))}
return y+escarpment(x,z)}
const chart=new Image();chart.src='assets/chart_data.jpg'
const atlas=new T.TextureLoader().load('assets/atlas_data.jpg')
atlas.anisotropy=4
const fields=new T.TextureLoader().load('assets/field_url.png')
fields.wrapS=fields.wrapT=T.MirroredRepeatWrapping;fields.anisotropy=6
const maskCanvas=document.createElement('canvas');maskCanvas.width=maskCanvas.height=2048
const groundMasks=new T.CanvasTexture(maskCanvas);groundMasks.generateMipmaps=true
const maskOrigin=new T.Vector2()
let lightingKey=''
function bakeOcclusion(){
let a=round(pos.x/2500)*2500,b=round(pos.z/2500)*2500
let key=a+','+b+','+evening+','+morning
if(key===lightingKey)return;lightingKey=key
maskOrigin.set(a,b)
let c=maskCanvas.getContext('2d')
c.setTransform(1,0,0,1,0,0);c.fillStyle='#ffffff';c.fillRect(0,0,2048,2048)
c.setTransform(.25,0,0,.25,1024-a*.25,1024-b*.25)
let shX=morning?2.54:evening?1.45:1.14,shZ=morning?5.35:evening?3.75:.74
function stamps(o,isTree=false,base=false){
let m=o.instanceMatrix.array
c.fillStyle=isTree?'#878c89':'#70757a'
for(let i=0;i<o.count*16;i+=16){
let x=m[i+12],z=m[i+14]
if(abs(x-a)>4300||abs(z-b)>4300)continue
let w=abs(m[i])+abs(m[i+8]),d=abs(m[i+2])+abs(m[i+10]),h=m[i+5]
if(base&&h<2)continue
if(isTree){
let k=h*.58
c.beginPath();c.moveTo(x-w,z+d);c.lineTo(x+w,z-d);c.lineTo(x+shX*k,z+shZ*k);c.fill()
}else{
let x0=x-w*.5,z0=z-d*.5,L=h*.88
c.beginPath();c.moveTo(x0,z0);c.lineTo(x0+w,z0);c.lineTo(x0+w+L*shX,z0+L*shZ);c.lineTo(x0+w+L*shX,z0+d+L*shZ);c.lineTo(x0+L*shX,z0+d+L*shZ);c.lineTo(x0,z0+d);c.fill()}}}
stamps(grove,true)
for(let wall of blocksLoaded.values())if(wall.userData.near)stamps(wall)
for(let m of cityCache.values())stamps(m)
stamps(station,false,true);groundMasks.needsUpdate=true}
function crowns(){
let n=768,data=new Uint8Array(n*n),rnd=lcg(786),id=(x,y)=>((y+n)%n)*n+(x+n)%n
data.fill(42)
for(let i=0;i<8600;i++){
let a=floor(rnd()*n),b=floor(rnd()*n),r=3+rnd()*6,c=.54+rnd()*.56
for(let y=-9;y<=9;y++)for(let x=-9;x<=9;x++){
let q=1-(x*x+y*y)/(r*r)
if(q<0)continue
let k=id(a+x,b+y)
data[k]=clamp(c*(48+124*sqrt(q)+66*(y-x)/r+46*(rnd()-.5)),24,255)}}
let t=new T.DataTexture(data,n,n,T.RedFormat)
t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t}
let tops=crowns()

const shadowWind={value:new T.Vector3()}
let land=new T.MeshLambertMaterial({side:T.DoubleSide})
const panelPic=new Image;panelPic.src='assets/panel_url.png'
const rock=new T.TextureLoader().load('assets/rock_url.png')
rock.wrapS=rock.wrapT=T.MirroredRepeatWrapping;rock.anisotropy=4
land.onBeforeCompile=s=>{Object.assign(s.uniforms,tides);
s.uniforms.shadowWind=shadowWind;s.uniforms.treetops={value:tops};s.uniforms.fields={value:fields};s.uniforms.groundMasks={value:groundMasks};s.uniforms.maskOrigin={value:maskOrigin};s.uniforms.regional={value:hdMap};s.uniforms.loaded=hdAvailable;s.uniforms.district={value:zones.map(v=>new T.Vector2(...v))};s.uniforms.stone={value:rock};s.uniforms.coverMap={value:atlas}
s.vertexShader='varying vec3 wp; varying vec3 wn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwp=position;wn=normal;')
s.fragmentShader=tidalShader+'uniform vec3 shadowWind;uniform sampler2D treetops;uniform sampler2D fields;uniform sampler2D groundMasks;uniform vec2 maskOrigin;uniform vec2 district[12];uniform sampler2D regional;uniform float loaded;uniform sampler2D stone;uniform sampler2D coverMap; varying vec3 wp; varying vec3 wn;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
vec2 uvGeo=(wp.xz+vec2(424000.,464000.))/vec2(1200000.,900000.);
vec3 biome=texture2D(coverMap,vec2(uvGeo.x,1.-uvGeo.y)).rgb;
float inZone=0.;
vec2 localUv=vec2(0.);
for(int tileIndex=0;tileIndex<12;tileIndex++){
vec2 offset=wp.xz-district[tileIndex];
float dist=max(abs(offset.x),abs(offset.y));
float damp=1.-smoothstep(13000.,16000.,dist);
if(damp>inZone){
float k=float(tileIndex);
localUv=(clamp(offset/32000.+.5,vec2(.001),vec2(.999))+vec2(mod(k,4.),floor(k/4.)))/vec2(4.,3.);
inZone=damp;}}
vec3 aerial=texture2D(regional,vec2(localUv.x,1.-localUv.y)).rgb;
inZone*=loaded;
biome=mix(biome,aerial*.96,inZone);
vec3 weights=pow(abs(normalize(wn)),vec3(4.));weights/=max(.001,dot(weights,vec3(1.)));
vec3 detail=texture2D(stone,wp.xz/450.).rgb*weights.y+texture2D(stone,wp.xy/450.).rgb*weights.z+texture2D(stone,wp.zy/450.).rgb*weights.x;
float grit=texture2D(stone,wp.xz/79.+wp.y*.006).g;
float ridge=texture2D(stone,wp.xz/1450.+wp.y*.0003).g;
float snow=smoothstep(3140.,3660.,wp.y+wn.y*445.+(detail.g+ridge-1.)*885.);
vec3 ground=pow(biome*1.28+vec3(.025),vec3(2.05));
ground=mix(ground,vec3(.16,.145,.128),smoothstep(.06,.43,1.-wn.y)*.87);
ground*=mix(pow(max(detail*2.17,vec3(.1)),vec3(1.25))*(.54+grit)*(.54+ridge),vec3(.72+.62*grit),inZone*wn.y);
ground=mix(ground,vec3(.79,.84,.89)*(.71+grit*.43),snow);
vec3 fieldTexture=texture2D(fields,wp.xz/1630.+.217).rgb;
vec3 offsetField=texture2D(fields,mat2(.85,.52,-.52,.85)*wp.xz/2480.).rgb;
fieldTexture=mix(fieldTexture,offsetField,smoothstep(.29,.61,ridge)*.55);
float farm=(1.-smoothstep(650.,1760.,wp.y))*smoothstep(.82,.99,wn.y)*(1.-smoothstep(.02,.075,biome.b-biome.g));
float nearRunway=1.-smoothstep(170.,350.,abs(wp.x+20.));
nearRunway*=1.-smoothstep(1650.,1750.,abs(wp.z));
farm*=1.-nearRunway;
vec3 grassTone=pow(fieldTexture,vec3(2.1))*vec3(.89,.83,.81);
ground=mix(ground,grassTone*(.51+biome.g*1.64),farm*(.76-.62*inZone));
ground=mix(ground,mix(vec3(.113,.129,.053),vec3(.258,.192,.102),.78)*(.24+1.58*texture2D(stone,wp.xz/12.).g)*(.39+1.27*grit)*(.59+ridge),nearRunway);
ground*=mix(1.,.8+.4*texture2D(stone,wp.xz/4.).r,nearRunway);
float woods=smoothstep(.019,.093,biome.g-biome.r+.045*(ridge-.5)+.07*(.96-wn.y));
woods*=smoothstep(.52,.82,wn.y)*(1.-smoothstep(1930.,2420.,wp.y))*(1.-nearRunway)*smoothstep(12.,90.,wp.y);
float canopy=texture2D(treetops,wp.xz/595.).r;
vec3 wooded=vec3(.024,.059,.051)*(.21+1.55*canopy)*(.18+ridge*1.53)*(.36+1.25*grit);
float forestPatch=smoothstep(.022,.105,biome.g-biome.r+.06*(ridge-.52))*(1.-nearRunway)*(1.-smoothstep(1800.,2450.,wp.y));
float branch=texture2D(treetops,wp.xz/372.+vec2(.42,.73)).r;
wooded*=.69+.72*branch;
ground=mix(ground,wooded,max(woods*.84,forestPatch*.68));
ground*=mix(vec3(1.),vec3(.75,.79,.85),forestPatch*.84);
float cliff=1.-smoothstep(.51,.94,wn.y);
float exposed=smoothstep(.41,.68,(1.-wn.y)*1.35+ridge*.54+(detail.r-.49)*.91);
ground=mix(ground,vec3(.174,.175,.181)*pow(detail*2.07,vec3(2.1))*(.54+grit),max(cliff*.73,snow*exposed));
ground*=clamp(.58+.91*texture2D(stone,wp.xz/295.+wp.y*.0014).g,.63,1.4);
vec2 ocUV=(wp.xz-maskOrigin)/8192.+.5;
vec2 borderOc=abs(ocUV-.5);
float oc=texture2D(groundMasks,vec2(ocUV.x,1.-ocUV.y)).r;
ground*=mix(oc,1.,smoothstep(.395,.49,max(borderOc.x,borderOc.y)));
vec2 sweepUV=(wp.xz-shadowWind.xy)/12500.;
float cloudShade=texture2D(stone,sweepUV).r*.73+texture2D(stone,sweepUV*2.12).g*.27;
ground*=mix(1.,.52+.56*smoothstep(.32,.56,cloudShade),shadowWind.z);
if(wp.y<95.){
float beachDist=tide(wp.xz);
if(beachDist<0.)discard;
float widthBeach=19.+ridge*57.+(grit-.5)*18.;
float beach=(1.-smoothstep(4.,widthBeach,beachDist))*smoothstep(.74,.982,wn.y);
vec3 sand=mix(vec3(.13,.123,.108),vec3(.33,.283,.202),smoothstep(0.,15.,beachDist+grit*4.));
float stones=texture2D(stone,wp.xz/14.).r;
ground=mix(ground,sand*(.16+.81*grit+.46*detail.r+.49*stones),beach*.92);
float brush=smoothstep(35.,135.,beachDist)*forestPatch;
ground*=mix(1.,.42+.72*canopy+.45*branch,brush);}
float massif=smoothstep(1050.,2200.,wp.x)*(1.-smoothstep(9100.,13800.,wp.x))*smoothstep(-16400.,-12000.,wp.z)*(1.-smoothstep(-1300.,950.,wp.z));
if(massif>.001){
float escarpment=massif*smoothstep(120.,580.,wp.y+(1.-wn.y)*650.+(ridge-.53)*211.);
float seam=texture2D(stone,vec2((wp.x*.0037+wp.z*.005)+ridge*.15,wp.y*.0013)).r;
float bed=texture2D(stone,vec2(wp.x*.0016+wp.z*.00121,wp.y*.0057+ridge*.22)).g;
vec3 mineral=mix(vec3(.104,.084,.071),vec3(.355,.303,.235),smoothstep(.24,.75,bed));
mineral*=clamp(.46+1.06*seam,.41,1.42);mineral*=pow(detail*1.96,vec3(1.44))*(.54+.94*grit)*(.58+ridge);
ground=mix(ground,mineral,escarpment);}
float scree=smoothstep(1550.,2620.,wp.y)*(1.-snow)*smoothstep(.08,.46,1.-wn.y);
ground=mix(ground,vec3(.176,.163,.149)*(.33+grit)*(.17+detail.g*1.52),scree*.8);
float rockface=(1.-smoothstep(.58,.94,wn.y))*(1.-snow);
vec3 chips=texture2D(stone,wp.xz/23.).rgb*weights.y+texture2D(stone,wp.xy/28.).rgb*weights.z+texture2D(stone,wp.zy/28.).rgb*weights.x;
float ribs=texture2D(stone,vec2(.023*wp.y+.005*wp.z,wp.x*.009+wp.z*.011)).r;
float cracks=smoothstep(.21,.68,ribs*1.62+chips.r*.42-.57);
ground=mix(ground,vec3(.183,.154,.118)*(.44+cracks*.85)*pow(1.93*chips,vec3(1.85))*(.13+1.54*ribs)*(.52+detail.r),rockface*.91);
ground*=mix(1.,.63+chips.r*.81,1.-smoothstep(100.,930.,length(wp-cameraPosition)));
diffuseColor.rgb=ground;

`)}
let tileCache=new Map,centerKey='',foliage=new T.Group;scene.add(foliage)
function tile(x,z,n){
let coords=[],ids=[],d=8000/n
for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
let X=x+i*d,Z=z+j*d;coords.push(X,max(.065,surface(X,Z)),Z)
if(i<n&&j<n){let k=j*(n+1)+i;ids.push(k,k+n+1,k+1,k+n+1,k+n+2,k+1)}}
for(let axis=0;axis<4;axis++){
let first=coords.length/3
for(let i=0;i<=n;i++){
let a=[i,n*(n+1)+i,i*(n+1),i*(n+1)+n][axis]*3
coords.push(coords[a],coords[a+1],coords[a+2],coords[a],coords[a+1]-900,coords[a+2])
let k=first+i*2;if(i)ids.push(k-2,k-1,k,k,k-1,k+1)}}
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setIndex(ids);g.computeVertexNormals()
let m=new T.Mesh(g,land);scene.add(m);return m}
function woodland(){
let image=document.createElement('canvas');image.width=image.height=384
let c=image.getContext('2d'),random=lcg(96213)
c.fillStyle='#544231';c.fillRect(186,53,12,331)
function cluster(x,y,size,tone){
let base=round(clamp(tone,60,250))
c.fillStyle='rgb('+base+','+base+','+base+')'
c.beginPath();c.arc(x,y,size,0,2*PI);c.fill()
for(let i=0;i<24;i++){
let a=random()*PI*2,d=random()*size*1.65,q=round(clamp(base*(.94+.24*random()-.23*sin(a)),44,255))
c.fillStyle='rgb('+q+','+q+','+q+')';c.beginPath();c.arc(x+d*cos(a),y+d*sin(a),size*(.13+.33*random()),0,PI*2);c.fill()}}
for(let j=0;j<95;j++){
let t=random()*6.283,d=sqrt(random()),x=192+cos(t)*119*d,y=170+sin(t)*121*d
c.strokeStyle='#544232';c.lineWidth=5;c.beginPath();c.moveTo(192,282);c.lineTo(x,y);c.stroke()}
for(let j=0;j<185;j++){
let t=random()*6.283,d=sqrt(random()),x=192+cos(t)*126*d,y=166+sin(t)*119*d
cluster(x,y,11+random()*15,115+(300-y)*.44+random()*39)}
let tex=new T.CanvasTexture(image);tex.anisotropy=2
let points=[],uv=[],indices=[]
for(let j=0;j<3;j++){
let a=j*PI/3,k=j*4
for(let v of [0,1])for(let u of [-1,1]){
points.push(1.21*u*cos(a),v-.35,1.21*u*sin(a));uv.push(.5+.5*u,v)}
indices.push(k,k+1,k+2,k+2,k+1,k+3)}
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals()
return new T.InstancedMesh(g,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,alphaTest:.37}),44000)}
let grove=woodland(),roadCells=new Set()

scene.add(grove)
function forest(x,z){
let j=0,M=new T.Matrix4,colour=new T.Color
let around=urban.filter(t=>abs(x-t[1])<16000&&abs(z-t[2])<16000)
for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
let a=x+u*3000,b=z+v*3000,rnd=lcg((a*314159)^(b*19113))
for(let i=0;i<([2850,1200,1900,2850,3700,4700][preset])&&j<44000;i++){
let X=a+(rnd()-.5)*3000,Z=b+(rnd()-.5)*3000,y=surface(X,Z),h=8+rnd()*15,c=.52+rnd()*.88
if(roadCells.has(gridKey(X,Z,18))||y<=3||y>2480||abs(X+100)<540&&abs(Z)<2140||noise(X/530,Z/530)<.45||noise(X/131,Z/131)<.34||abs(surface(X+14,Z)-y)>12)continue
if(around.some(t=>abs(X-t[1])<t[4]&&abs(Z-t[2])<t[4]))continue
grove.setMatrixAt(j,M.makeScale(h*.31,h*.79,h*.31).setPosition(X,y+h*.265,Z));grove.setColorAt(j++,colour.setHex(y>1500?0x475b4a:noise(X/160,Z/160)>.57?0x414e38:0x374b39).multiplyScalar(c))}}
grove.count=j;grove.instanceMatrix.needsUpdate=true;if(grove.instanceColor)grove.instanceColor.needsUpdate=true;grove.boundingSphere=null}
const urban=towns.map(([name,x,z,pop])=>[name,x,z,pop,clamp(sqrt(pop)*4.4,980,6600)])
let cityGroup=new T.Group;scene.add(cityGroup)
let facade=new T.MeshLambertMaterial(),cube=new T.BoxGeometry()
facade.onBeforeCompile=s=>{
s.uniforms.night={value:evening?1:0}
facade.userData.program=s
s.vertexShader='varying vec3 pointCity; varying vec3 nCity;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npointCity=(instanceMatrix*vec4(position,1.)).xyz;nCity=normal;')
s.fragmentShader='varying vec3 pointCity;varying vec3 nCity; uniform float night;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
vec2 street=vec2(abs(nCity.x)>.5?pointCity.z:pointCity.x,pointCity.y)/vec2(3.1,3.45);
vec2 panes=fract(street);
float lit=fract(sin(dot(floor(street),vec2(15.7,86.1)))*4375.33);
if(abs(nCity.y)<.2&&panes.x>.21&&panes.y>.32){diffuseColor.rgb=mix(vec3(.045,.077,.096),vec3(1.9,1.1,.43),night*step(.66,lit));}
if(nCity.y>.5){
vec2 roof=fract(pointCity.xz/6.2);
float ridgeLine=step(.025,min(roof.x,roof.y));
float vent=step(.78,roof.x)*step(.72,roof.y);
diffuseColor.rgb*=.61+.16*ridgeLine-.26*vent;
}else if(abs(nCity.y)<.2)diffuseColor.rgb*=.88+.12*step(.06,panes.y);
float distFade=smoothstep(620.,3000.,distance(cameraPosition,pointCity));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.298,.269,.225),distFade*.31);
if(abs(nCity.y)<.2)diffuseColor.rgb*=.85+.15*smoothstep(.02,.19,panes.y);`)}
let cityCache=new Map,streets=null,traffic=null,lanes=[]
function lcg(n){let state=n|0;return ()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)}
let cityHits=new Map()
const catalog={"Kutaisi": 607, "Poti": 0, "Batumi": 10553, "Sukhumi": 3154, "Tbilisi": 102215}
const outlines=new DataView(await new Response(new Blob([decodeAsset('OUTLINE_DATA')]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
const districtInfo=new Map(),clusterMap=new Map(),blocksLoaded=new Map(),nearStructures=new Map()
let record=0
function gridKey(x,z,unit){return floor(x/unit)*100000+floor(z/unit)}
for(let [name,total] of Object.entries(catalog)){
let town=towns.find(t=>t[0]===name),group=new Set()
for(let j=0;j<total;j++,record+=8){
let x=town[1]+outlines.getInt16(record,true),z=town[2]+outlines.getInt16(record+2,true)
let k=gridKey(x,z,1800)
if(!clusterMap.has(k))clusterMap.set(k,{x:floor(x/1800)*1800+900,z:floor(z/1800)*1800+900,rows:[]})
clusterMap.get(k).rows.push([record,x,z])
group.add(gridKey(x,z,210))}
if(total)districtInfo.set(name,group)}
function surveyed(x,z,name){return districtInfo.get(name)?.has(gridKey(x,z,210))}
const roofGeo=new T.BufferGeometry(),roofPoints=[]
for(let j=0;j<4;j++){
let e=[[-.53,-.53],[-.53,.53],[.53,.53],[.53,-.53]],a=e[j],b=e[(j+1)%4]
roofPoints.push(a[0],0,a[1],b[0],0,b[1],b[0]*.53,1,0,a[0],0,a[1],b[0]*.53,1,0,a[0]*.53,1,0)}
roofGeo.setAttribute('position',new T.Float32BufferAttribute(roofPoints,3));roofGeo.computeVertexNormals()
let roofs=new T.MeshLambertMaterial({side:T.DoubleSide})
function buildCluster(cell,near){
let wall=new T.InstancedMesh(cube,facade,cell.rows.length),roof=near?new T.InstancedMesh(roofGeo,roofs,cell.rows.length):null
let m=new T.Matrix4,c=new T.Color,j=0,r=0
let bins=new Map()
for(let [i,x,z] of cell.rows){
let w=outlines.getUint8(i+4),d=outlines.getUint8(i+5),angle=outlines.getUint8(i+6)*PI/255
if(!near&&w*d<360)continue
let y=surface(x,z);if(y<.3)continue
let rand=lcg(i*743+18),size=w*d
let floors=size<180?1+floor(rand()*2):size<350?2+floor(rand()*3):size>2300?3:3+floor(rand()**1.6*11)
let h=3.06*floors+1.3,depth=max(4,min(14,w*.35))
m.makeRotationY(-angle).scale(V(w,h+depth,d)).setPosition(x,y+(h-depth)/2,z)
wall.setMatrixAt(j,m);wall.setColorAt(j++,c.setHex([0xdfd8c4,0xbfb6a5,0xb1b5b6,0x988674,0xc6b19f,0x959b9c][floor(rand()*6)]))
if(near&&floors<=4&&size<750){
m.makeRotationY(-angle).scale(V(w,min(w,d)*.25,d)).setPosition(x,y+h-.05,z)
roof.setMatrixAt(r,m);roof.setColorAt(r++,c.setHex([0x924d38,0x6c6e70,0x895549,0x828581,0x733f35][floor(rand()*5)]))}
if(near){
let b=gridKey(x,z,128)
if(!bins.has(b))bins.set(b,[])
bins.get(b).push([x,z,w*.5+4,d*.5+4,y+h+3,cos(angle),sin(angle)])}}
wall.count=j;wall.userData.near=near;wall.userData.bins=bins
if(roof){roof.count=r;wall.add(roof)}
cityGroup.add(wall);return wall}
let blockKey=null
function streamBuildings(){
let center=gridKey(pos.x,pos.z,1200);if(center===blockKey)return
blockKey=center;nearStructures.clear()
for(let [k,cell] of clusterMap){
let d=Math.hypot(cell.x-pos.x,cell.z-pos.z),near=d<5650
let wall=blocksLoaded.get(k)
if(wall&&(d>14500||near!==wall.userData.near)){
cityGroup.remove(wall);for(let child of wall.children)child.dispose();wall.dispose();blocksLoaded.delete(k);wall=null}
if(!wall&&d<14500){wall=buildCluster(cell,near);blocksLoaded.set(k,wall)}
if(wall&&near)for(let [b,entries] of wall.userData.bins){
if(nearStructures.has(b))nearStructures.set(b,nearStructures.get(b).concat(entries))
else nearStructures.set(b,entries)}}}
function mappedImpact(){
for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
let entries=nearStructures.get(gridKey(pos.x+i*128,pos.z+j*128,128));if(!entries)continue
for(let [x,z,w,d,y,c,s] of entries){
let X=pos.x-x,Z=pos.z-z
if(pos.y<y&&abs(X*c+Z*s)<w&&abs(Z*c-X*s)<d)return true}}
return false}
function addStreets(t){
let [name,x,z,pop,r]=t,points=[],colors=[],cars=[],rnd=lcg(x^z)
function add(x,z,c){points.push(x,surface(x,z)+.76,z);colors.push(...c)}
for(let dir of [0,1])for(let lane=-floor(r/104);lane<=r/104;lane++){
let h=lane*104+26,extent=sqrt(max(0,r*r-h*h)),width=lane%5?4.4:8.2
for(let j=-extent;j<extent;j+=52){
let X=dir?x+h:x+j,Z=dir?z+j:z+h
if(surface(X,Z)<3||surveyed(X,Z,name)||districtInfo.has(name)&&name!=='Kutaisi')continue
let end=dir?[X,Z+52]:[X+52,Z]
if(surface(...end)<3)continue
let c=lane%5?[.104,.107,.106]:[.13,.13,.12]
for(let [a,b] of [[0,-width],[52,-width],[52,width],[52,width],[0,width],[0,-width]])add(X+(dir?b:a),Z+(dir?a:b),c)
if(rnd()<.055)cars.push([X,Z,dir?0:52,dir?52:0,52])}}
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
let streets=new T.Mesh(g,streetMat);streets.userData.cars=cars;return streets}
const streetMat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
function city(t){
let [name,x,z,pop,r]=t,M=new T.Matrix4,col=new T.Color,rnd=lcg(x^z),hits=new Map(),bld=[]
function slab(X,Y,Z,w,h,d,c){bld.push([X,Y,Z,w,h,d,c])}
for(let u=-floor(r/52);u<=r/52;u++)for(let v=-floor(r/52);v<=r/52;v++){
let X=x+u*52,Z=z+v*52,d=Math.hypot(u*52,v*52)/r,y=surface(X,Z)
if(surveyed(X,Z,name)||d>1||y<2||abs(surface(X+25,Z)-y)>7||rnd()<.12+.53*d*d)continue
let h=6+rnd()**2*(1-d)*min(104,15+pop*.000085),w=14+rnd()*20,l=15+rnd()*19
if(d<.22&&rnd()<.046)h*=1.77
slab(X,y+h/2-4,Z,w,h+8,l,[0xccc7b8,0x9d9182,0x7c8a91,0xc3ad97,0x8e8078,0xc4ada2][floor(rnd()*6)])
if(h>35)slab(X,y+h+1.4,Z,w*.47,3,l*.56,0xa8a7a2)
hits.set(u*10000+v,[X,Z,w/2,l/2,y+h+3])}
let m=new T.InstancedMesh(cube,facade,bld.length)
bld.forEach(([X,Y,Z,w,h,d,c],k)=>{
m.setMatrixAt(k,M.makeScale(w,h,d).setPosition(X,Y,Z));m.setColorAt(k,col.setHex(c))})
cityHits.set(t,hits);m.add(addStreets(t));cityGroup.add(m);return m}
function urbanImpact(){if(mappedImpact())return true
for(let [t,hits] of cityHits){
let u=round((pos.x-t[1])/52),v=round((pos.z-t[2])/52)
if(abs(u)>140||abs(v)>140)continue
let b=hits.get(u*10000+v)
if(b&&pos.y<b[4]+1&&abs(pos.x-b[0])<b[2]+5&&abs(pos.z-b[1])<b[3]+5)return true}
return false}
function localRoads(x,z){
if(streets){scene.remove(streets);streets.geometry.dispose()}
let pts=[],idx=[];lanes=[];roadCells.clear()
for(let seg of roads)for(let i=2;i<seg.length;i+=2){
let a=seg[i-2],b=seg[i-1],dx=seg[i]-a,dz=seg[i+1]-b,len=Math.hypot(dx,dz)
if(len<5||abs(a-x)>17000||abs(b-z)>17000)continue
if(escarpment(a,b)>85||escarpment(a+dx,b+dz)>85||escarpment(a+dx*.5,b+dz*.5)>85)continue
for(let k=0;k<=len;k+=10){
let X=a+dx*k/len,Z=b+dz*k/len
for(let sx of [-8,8])for(let sz of [-8,8])roadCells.add(gridKey(X+sx,Z+sz,18))}
let n=Math.ceil(len/32),first=pts.length/3
for(let j=0;j<=n;j++){
let X=a+dx*j/n,Z=b+dz*j/n,Y=surface(X,Z)+.78
if(abs(X)<530&&abs(Z)<2040)Y=10
for(let side of [-6,6])pts.push(X+side*dz/len,Y,Z-side*dx/len)
if(j){let k=first+j*2;idx.push(k-2,k-1,k,k,k-1,k+1)}}
if(len>140&&abs(a-x)<6700&&abs(b-z)<6700)lanes.push([a,b,dx,dz,len])}
for(let [t,m] of cityCache)if(Math.hypot(t[1]-x,t[2]-z)<11000)lanes.push(...m.children[0].userData.cars)
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);streets=new T.Mesh(g,asphalt);scene.add(streets)}
const asphalt=new T.MeshBasicMaterial({color:0x515353,side:T.DoubleSide})
traffic=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),380);traffic.frustumCulled=false;scene.add(traffic)
for(let i=0;i<380;i++)traffic.setColorAt(i,new T.Color([0xfcf7eb,0x36465a,0xab3e24,0xddddcc][i%4]))
let localKey=''
// A single instance buffer covers the local foreshore. Group fragments along bedding planes.
const fragmentShape=new T.IcosahedronGeometry(1,1)
{
 let attr=fragmentShape.attributes.position
 for(let i=0;i<attr.count;i++){
 let x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i)
 let r=.53+.89*noise(24+x*2.35+y*.7,42+z*2.6-y)
 attr.setXYZ(i,x*r+y*.25,y*(r*.87+.13),z*r)}
 fragmentShape.computeVertexNormals()
}
const shale=new T.InstancedMesh(fragmentShape,new T.MeshLambertMaterial({color:0xffffff,map:rock}),8000)
shale.material.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 bedPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbedPoint=(instanceMatrix*vec4(position,1.)).xyz;')
 s.fragmentShader='varying vec3 bedPoint;\n'+s.fragmentShader.replace('#include <map_fragment>',`
 vec2 bedUV=vec2(bedPoint.x*.66+bedPoint.z,bedPoint.y+.21*bedPoint.x-.42*bedPoint.z);
 vec3 grit=texture2D(map,bedUV*.094).rgb;
 vec3 seams=texture2D(map,bedUV*vec2(.025,.22)).rgb;
 diffuseColor.rgb*=clamp(pow(grit*1.97,vec3(1.7))*(.12+1.73*seams),vec3(.31),vec3(1.8))*smoothstep(-2.,5.,bedPoint.y);`)
}
shale.count=0;scene.add(shale)
function shoreline(X,Z){
 shale.count=0
 if(!lake.userData.coast||detailMode===1)return
 let rnd=lcg(919128),dummy=new T.Object3D,col=new T.Color
 for(let k=0;k<7400&&shale.count<[3200,0,1904,4080,6000,7992][preset];k++){
 let x=X+(rnd()-.5)*6500,z=Z+(rnd()-.5)*6500
 if(k<2100){
 x=round(pos.x/1000)*1000+(rnd()-.5)*2200;z=round(pos.z/1000)*1000+(rnd()-.5)*3000
 let dist=coastDistance(x,z)
 if(abs(dist)>890)continue
 let a=coastDistance(x+16,z)-dist,b=coastDistance(x,z+16)-dist
 let offset=(dist+6-rnd()*24)/max(.01,Math.hypot(a,b))
 x-=offset*a;z-=offset*b}
 let d=coastDistance(x,z)
 if(d< -9||d>178)continue
 let y=surface(x,z),grad=Math.hypot(surface(x+16,z)-y,surface(x,z+16)-y)/16
 if(y>530||grad<.22&&d>9)continue
 let r=min(11,1+grad*7)*(.45+rnd()),angle=.34+.51*noise(x*.006,z*.006)
 if(grad<.28)r=1+3.5*rnd()
 for(let j=0;j<8;j++){
 let px=x+(rnd()-.5)*r*2,pz=z+(rnd()-.5)*r*4,py=surface(px,pz)
 let a=r*(.23+.77*rnd())*(1-j*.082)
 dummy.position.set(px,py-.29*a,pz)
 dummy.rotation.set(angle*.35+rnd()*.75,angle+rnd()*2,.36+rnd()*.54)
 dummy.scale.set(a*.75,a*(.66+rnd()*.78),a*1.22);dummy.updateMatrix()
 shale.setMatrixAt(shale.count,dummy.matrix)
 col.setHex(py<2?0x413f3b:noise(px/90,pz/70)>.51?0x80715d:0x695f50).multiplyScalar(.54+rnd()*.68)
 shale.setColorAt(shale.count++,col)
 }}
 shale.instanceMatrix.needsUpdate=true;if(shale.instanceColor)shale.instanceColor.needsUpdate=true
 shale.boundingSphere=null
}

function streamTerrain(){streamBuildings()
let x=round(pos.x/8000),z=round(pos.z/8000),key=x+','+z+','+detailMode
if(key!==centerKey){
centerKey=key;let keep=new Set
let wet=false
for(let m=-6;m<=6&&!wet;m++)for(let n=-6;n<=6;n++)if(surface(x*8000+m*3700,z*8000+n*3700)<0){wet=true;break}
lake.userData.coast=wet
for(let i=-7;i<7;i++)for(let j=-7;j<7;j++){
let dist=Math.hypot(i+.5,j+.5);if(dist>7.5)continue
let hd=zones.some(t=>abs((x+i+.5)*8000-t[0])<20000&&abs((z+j+.5)*8000-t[1])<20000);let ridgeTile=(x+i===0&&z+j<1&&z+j>=-2);let n=ridgeTile&&dist<2.6?(detailMode===1?128:256):dist<1&&hd?([256,128,192,256,320,384][preset]):dist<1.8?(detailMode===1?64:128):dist<3.6?(hd&&detailMode!==1?64:32):16,k=[x+i,z+j,n].join()
keep.add(k);if(!tileCache.has(k))tileCache.set(k,tile((x+i)*8000,(z+j)*8000,n))}
for(let [k,m] of tileCache)if(!keep.has(k)){scene.remove(m);m.geometry.dispose();tileCache.delete(k)}
for(let t of urban){
let close=Math.hypot(t[1]-pos.x,t[2]-pos.z)<24000
if(close&&!cityCache.has(t))cityCache.set(t,city(t))
if(!close&&cityCache.has(t)){let m=cityCache.get(t);cityHits.delete(t);cityGroup.remove(m);m.children[0].geometry.dispose();m.dispose();cityCache.delete(t)}}
}
let X=round(pos.x/3000)*3000,Z=round(pos.z/3000)*3000,K=X+','+Z+','+detailMode
if(localKey!==K){localKey=K;localRoads(X,Z);forest(X,Z);shoreline(X,Z)}
let M=new T.Matrix4;traffic.count=min(380,lanes.length*2)
for(let i=0;i<traffic.count;i++){
let [a,b,dx,dz,len]=lanes[i>>1],s=i%2?1:-1,t=(simTime*(14+i%13)/len+i*.618)%1
if(s<0)t=1-t
let x=a+dx*t+s*dz/len*2,z=b+dz*t-s*dx/len*2
traffic.setMatrixAt(i,M.makeRotationY(Math.atan2(dx,dz)).scale(V(2,1.9,5)).setPosition(x,surface(x,z)+1.84,z))}
traffic.instanceMatrix.needsUpdate=true
if(facade.userData.program)facade.userData.program.uniforms.night.value=nightMix
lake.position.set(pos.x,0,pos.z)
}
function shader(g,body){let m=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,vertexShader:`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 world;
void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
#include <logdepthbuf_vertex>
}`,fragmentShader:`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 world;
float hash(vec2 a){vec3 p=fract(a.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float N(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
#include <logdepthbuf_fragment>
vec3 d=normalize(world-cameraPosition),s=normalize(vec3(-.85,.48,-.54));float l=max(0.,dot(s,d));vec3 c;
${body}
gl_FragColor=vec4(c,1.);
gl_FragColor.rgb=sRGBTransferEOTF(gl_FragColor).rgb;
#include <colorspace_fragment>
}` }));scene.add(m);return m}
const {
	DataTextureLoader,
	DataUtils,
	FloatType,
	HalfFloatType,
	LinearFilter,
	LinearSRGBColorSpace
} =T;

/**
 * A loader for the RGBE HDR texture format.
 *
 * ```js
 * const loader = new HDRLoader();
 * const envMap = await loader.loadAsync( 'textures/equirectangular/blouberg_sunrise_2_1k.hdr' );
 * envMap.mapping = THREE.EquirectangularReflectionMapping;
 *
 * scene.environment = envMap;
 * ```
 *
 * @augments DataTextureLoader
 * @three_import import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
 */
class HDRLoader extends DataTextureLoader {

	/**
     * Constructs a new RGBE/HDR loader.
     *
     * @param {LoadingManager} [manager] - The loading manager.
     */
	constructor( manager ) {

		super( manager );

		/**
         * The texture type.
         *
         * @type {(HalfFloatType|FloatType)}
         * @default HalfFloatType
         */
		this.type = HalfFloatType;

	}

	/**
     * Parses the given RGBE texture data.
     *
     * @param {ArrayBuffer} buffer - The raw texture data.
     * @return {DataTextureLoader~TexData} An object representing the parsed texture data.
     */
	parse( buffer ) {

		// adapted from http://www.graphics.cornell.edu/~bjw/rgbe.html

		const
			/* default error routine.  change this to change error handling */
			rgbe_read_error = 1,
			rgbe_write_error = 2,
			rgbe_format_error = 3,
			rgbe_memory_error = 4,
			rgbe_error = function ( rgbe_error_code, msg ) {

				switch ( rgbe_error_code ) {

					case rgbe_read_error: throw new Error( 'THREE.HDRLoader: Read Error: ' + ( msg || '' ) );
					case rgbe_write_error: throw new Error( 'THREE.HDRLoader: Write Error: ' + ( msg || '' ) );
					case rgbe_format_error: throw new Error( 'THREE.HDRLoader: Bad File Format: ' + ( msg || '' ) );
					default:
					case rgbe_memory_error: throw new Error( 'THREE.HDRLoader: Memory Error: ' + ( msg || '' ) );

				}

			},

			/* offsets to red, green, and blue components in a data (float) pixel */
			//RGBE_DATA_RED = 0,
			//RGBE_DATA_GREEN = 1,
			//RGBE_DATA_BLUE = 2,

			/* number of floats per pixel, use 4 since stored in rgba image format */
			//RGBE_DATA_SIZE = 4,

			/* flags indicating which fields in an rgbe_header_info are valid */
			RGBE_VALID_PROGRAMTYPE = 1,
			RGBE_VALID_FORMAT = 2,
			RGBE_VALID_DIMENSIONS = 4,

			NEWLINE = '\n',

			fgets = function ( buffer, lineLimit, consume ) {

				const chunkSize = 128;

				lineLimit = ! lineLimit ? 1024 : lineLimit;
				let p = buffer.pos,
					i = - 1, len = 0, s = '',
					chunk = String.fromCharCode.apply( null, new Uint16Array( buffer.subarray( p, p + chunkSize ) ) );

				while ( ( 0 > ( i = chunk.indexOf( NEWLINE ) ) ) && ( len < lineLimit ) && ( p < buffer.byteLength ) ) {

					s += chunk; len += chunk.length;
					p += chunkSize;
					chunk += String.fromCharCode.apply( null, new Uint16Array( buffer.subarray( p, p + chunkSize ) ) );

				}

				if ( - 1 < i ) {

					/*for (i=l-1; i>=0; i--) {
                        byteCode = m.charCodeAt(i);
                        if (byteCode > 0x7f && byteCode <= 0x7ff) byteLen++;
                        else if (byteCode > 0x7ff && byteCode <= 0xffff) byteLen += 2;
                        if (byteCode >= 0xDC00 && byteCode <= 0xDFFF) i--; //trail surrogate
                    }*/
					if ( false !== consume ) buffer.pos += len + i + 1;
					return s + chunk.slice( 0, i );

				}

				return false;

			},

			/* minimal header reading.  modify if you want to parse more information */
			RGBE_ReadHeader = function ( buffer ) {


				// regexes to parse header info fields
				const magic_token_re = /^#\?(\S+)/,
					gamma_re = /^\s*GAMMA\s*=\s*(\d+(\.\d+)?)\s*$/,
					exposure_re = /^\s*EXPOSURE\s*=\s*(\d+(\.\d+)?)\s*$/,
					format_re = /^\s*FORMAT=(\S+)\s*$/,
					dimensions_re = /^\s*\-Y\s+(\d+)\s+\+X\s+(\d+)\s*$/,

					// RGBE format header struct
					header = {

						valid: 0, /* indicate which fields are valid */

						string: '', /* the actual header string */

						comments: '', /* comments found in header */

						programtype: 'RGBE', /* listed at beginning of file to identify it after "#?". defaults to "RGBE" */

						format: '', /* RGBE format, default 32-bit_rle_rgbe */

						gamma: 1.0, /* image has already been gamma corrected with given gamma. defaults to 1.0 (no correction) */

						exposure: 1.0, /* a value of 1.0 in an image corresponds to <exposure> watts/steradian/m^2. defaults to 1.0 */

						width: 0, height: 0 /* image dimensions, width/height */

					};

				let line, match;

				if ( buffer.pos >= buffer.byteLength || ! ( line = fgets( buffer ) ) ) {

					rgbe_error( rgbe_read_error, 'no header found' );

				}

				/* if you want to require the magic token then uncomment the next line */
				if ( ! ( match = line.match( magic_token_re ) ) ) {

					rgbe_error( rgbe_format_error, 'bad initial token' );

				}

				header.valid |= RGBE_VALID_PROGRAMTYPE;
				header.programtype = match[ 1 ];
				header.string += line + '\n';

				while ( true ) {

					line = fgets( buffer );
					if ( false === line ) break;
					header.string += line + '\n';

					if ( '#' === line.charAt( 0 ) ) {

						header.comments += line + '\n';
						continue; // comment line

					}

					if ( match = line.match( gamma_re ) ) {

						header.gamma = parseFloat( match[ 1 ] );

					}

					if ( match = line.match( exposure_re ) ) {

						header.exposure = parseFloat( match[ 1 ] );

					}

					if ( match = line.match( format_re ) ) {

						header.valid |= RGBE_VALID_FORMAT;
						header.format = match[ 1 ];//'32-bit_rle_rgbe';

					}

					if ( match = line.match( dimensions_re ) ) {

						header.valid |= RGBE_VALID_DIMENSIONS;
						header.height = parseInt( match[ 1 ], 10 );
						header.width = parseInt( match[ 2 ], 10 );

					}

					if ( ( header.valid & RGBE_VALID_FORMAT ) && ( header.valid & RGBE_VALID_DIMENSIONS ) ) break;

				}

				if ( ! ( header.valid & RGBE_VALID_FORMAT ) ) {

					rgbe_error( rgbe_format_error, 'missing format specifier' );

				}

				if ( ! ( header.valid & RGBE_VALID_DIMENSIONS ) ) {

					rgbe_error( rgbe_format_error, 'missing image size specifier' );

				}

				return header;

			},

			RGBE_ReadPixels_RLE = function ( buffer, w, h ) {

				const scanline_width = w;

				if (
				// run length encoding is not allowed so read flat
					( ( scanline_width < 8 ) || ( scanline_width > 0x7fff ) ) ||
                    // this file is not run length encoded
                    ( ( 2 !== buffer[ 0 ] ) || ( 2 !== buffer[ 1 ] ) || ( buffer[ 2 ] & 0x80 ) )
				) {

					// return the flat buffer
					return new Uint8Array( buffer );

				}

				if ( scanline_width !== ( ( buffer[ 2 ] << 8 ) | buffer[ 3 ] ) ) {

					rgbe_error( rgbe_format_error, 'wrong scanline width' );

				}

				const data_rgba = new Uint8Array( 4 * w * h );

				if ( ! data_rgba.length ) {

					rgbe_error( rgbe_memory_error, 'unable to allocate buffer space' );

				}

				let offset = 0, pos = 0;

				const ptr_end = 4 * scanline_width;
				const rgbeStart = new Uint8Array( 4 );
				const scanline_buffer = new Uint8Array( ptr_end );
				let num_scanlines = h;

				// read in each successive scanline
				while ( ( num_scanlines > 0 ) && ( pos < buffer.byteLength ) ) {

					if ( pos + 4 > buffer.byteLength ) {

						rgbe_error( rgbe_read_error );

					}

					rgbeStart[ 0 ] = buffer[ pos ++ ];
					rgbeStart[ 1 ] = buffer[ pos ++ ];
					rgbeStart[ 2 ] = buffer[ pos ++ ];
					rgbeStart[ 3 ] = buffer[ pos ++ ];

					if ( ( 2 != rgbeStart[ 0 ] ) || ( 2 != rgbeStart[ 1 ] ) || ( ( ( rgbeStart[ 2 ] << 8 ) | rgbeStart[ 3 ] ) != scanline_width ) ) {

						rgbe_error( rgbe_format_error, 'bad rgbe scanline format' );

					}

					// read each of the four channels for the scanline into the buffer
					// first red, then green, then blue, then exponent
					let ptr = 0, count;

					while ( ( ptr < ptr_end ) && ( pos < buffer.byteLength ) ) {

						count = buffer[ pos ++ ];
						const isEncodedRun = count > 128;
						if ( isEncodedRun ) count -= 128;

						if ( ( 0 === count ) || ( ptr + count > ptr_end ) ) {

							rgbe_error( rgbe_format_error, 'bad scanline data' );

						}

						if ( isEncodedRun ) {

							// a (encoded) run of the same value
							const byteValue = buffer[ pos ++ ];
							for ( let i = 0; i < count; i ++ ) {

								scanline_buffer[ ptr ++ ] = byteValue;

							}
							//ptr += count;

						} else {

							// a literal-run
							scanline_buffer.set( buffer.subarray( pos, pos + count ), ptr );
							ptr += count; pos += count;

						}

					}


					// now convert data from buffer into rgba
					// first red, then green, then blue, then exponent (alpha)
					const l = scanline_width; //scanline_buffer.byteLength;
					for ( let i = 0; i < l; i ++ ) {

						let off = 0;
						data_rgba[ offset ] = scanline_buffer[ i + off ];
						off += scanline_width; //1;
						data_rgba[ offset + 1 ] = scanline_buffer[ i + off ];
						off += scanline_width; //1;
						data_rgba[ offset + 2 ] = scanline_buffer[ i + off ];
						off += scanline_width; //1;
						data_rgba[ offset + 3 ] = scanline_buffer[ i + off ];
						offset += 4;

					}

					num_scanlines --;

				}

				return data_rgba;

			};

		const RGBEByteToRGBFloat = function ( sourceArray, sourceOffset, destArray, destOffset ) {

			const e = sourceArray[ sourceOffset + 3 ];
			const scale = Math.pow( 2.0, e - 128.0 ) / 255.0;

			destArray[ destOffset + 0 ] = sourceArray[ sourceOffset + 0 ] * scale;
			destArray[ destOffset + 1 ] = sourceArray[ sourceOffset + 1 ] * scale;
			destArray[ destOffset + 2 ] = sourceArray[ sourceOffset + 2 ] * scale;
			destArray[ destOffset + 3 ] = 1;

		};

		const RGBEByteToRGBHalf = function ( sourceArray, sourceOffset, destArray, destOffset ) {

			const e = sourceArray[ sourceOffset + 3 ];
			const scale = Math.pow( 2.0, e - 128.0 ) / 255.0;

			// clamping to 65504, the maximum representable value in float16
			destArray[ destOffset + 0 ] = DataUtils.toHalfFloat( Math.min( sourceArray[ sourceOffset + 0 ] * scale, 65504 ) );
			destArray[ destOffset + 1 ] = DataUtils.toHalfFloat( Math.min( sourceArray[ sourceOffset + 1 ] * scale, 65504 ) );
			destArray[ destOffset + 2 ] = DataUtils.toHalfFloat( Math.min( sourceArray[ sourceOffset + 2 ] * scale, 65504 ) );
			destArray[ destOffset + 3 ] = DataUtils.toHalfFloat( 1 );

		};

		const byteArray = new Uint8Array( buffer );
		byteArray.pos = 0;
		const rgbe_header_info = RGBE_ReadHeader( byteArray );

		const w = rgbe_header_info.width,
			h = rgbe_header_info.height,
			image_rgba_data = RGBE_ReadPixels_RLE( byteArray.subarray( byteArray.pos ), w, h );


		let data, type;
		let numElements;

		switch ( this.type ) {

			case FloatType:

				numElements = image_rgba_data.length / 4;
				const floatArray = new Float32Array( numElements * 4 );

				for ( let j = 0; j < numElements; j ++ ) {

					RGBEByteToRGBFloat( image_rgba_data, j * 4, floatArray, j * 4 );

				}

				data = floatArray;
				type = FloatType;
				break;

			case HalfFloatType:

				numElements = image_rgba_data.length / 4;
				const halfArray = new Uint16Array( numElements * 4 );

				for ( let j = 0; j < numElements; j ++ ) {

					RGBEByteToRGBHalf( image_rgba_data, j * 4, halfArray, j * 4 );

				}

				data = halfArray;
				type = HalfFloatType;
				break;

			default:

				throw new Error( 'THREE.HDRLoader: Unsupported type: ' + this.type );
				break;

		}

		return {
			width: w, height: h,
			data: data,
			header: rgbe_header_info.string,
			gamma: rgbe_header_info.gamma,
			exposure: rgbe_header_info.exposure,
			type: type
		};

	}

	/**
     * Sets the texture type.
     *
     * @param {(HalfFloatType|FloatType)} value - The texture type to set.
     * @return {HDRLoader} A reference to this loader.
     */
	setDataType( value ) {

		this.type = value;
		return this;

	}

	load( url, onLoad, onProgress, onError ) {

		function onLoadCallback( texture, texData ) {

			switch ( texture.type ) {

				case FloatType:
				case HalfFloatType:

					texture.colorSpace = LinearSRGBColorSpace;
					texture.minFilter = LinearFilter;
					texture.magFilter = LinearFilter;
					texture.generateMipmaps = false;
					texture.flipY = true;

					break;

			}

			if ( onLoad ) onLoad( texture, texData );

		}

		return super.load( url, onLoadCallback, onProgress, onError );

	}

}




const radiance=new HDRLoader().parse(decodeAsset('HDR_DATA').buffer)
for(let i=0;i<radiance.data.length;i+=4){
for(let j=0;j<3;j++)if(radiance.data[i+j]>0x4c00)radiance.data[i+j]=0x4c00}
const panorama=new T.DataTexture(radiance.data,radiance.width,radiance.height,T.RGBAFormat,T.HalfFloatType)
panorama.minFilter=panorama.magFilter=T.LinearFilter;panorama.flipY=true
panorama.mapping=T.EquirectangularReflectionMapping;panorama.colorSpace=T.LinearSRGBColorSpace;panorama.needsUpdate=true
panorama.wrapS=T.RepeatWrapping
scene.environment=panorama;scene.environmentIntensity=.48
scene.environmentRotation.y=2.32
const lighting=sun.position.clone()
let blackSky=0,midnight=false,rainStrength=0,mistiness=0,bolt=0
const airLight={blackSky:{value:0},storm:{value:0},flash:{value:0},golden:{value:1},cloudPhoto:{value:panorama},lightDir:{value:lighting},dusk:{value:0},elapsed:{value:0},cloudCover:{value:1},hazeDensity:{value:.000068}}
const airCode=`
uniform sampler2D cloudPhoto;
uniform float blackSky,storm,flash,golden,dusk,elapsed,cloudCover,hazeDensity;
uniform vec3 lightDir;
vec3 skyline(float mu){
return mix(vec3(.72,.82,.877)+vec3(.17,.115,.061)*pow(mu,5.),vec3(.708,.624,.615)+vec3(.29,.15,.043)*pow(mu,7.),dusk);}
`
function litShader(m){
m.material.uniforms={...airLight}
m.material.fragmentShader=airCode+m.material.fragmentShader.replace('normalize(vec3(-.85,.48,-.54))','normalize(lightDir)')}
let sky=shader(new T.SphereGeometry(79000,64,40),`
float elev=max(.0,d.y);
float thin=exp(-max(0.,cameraPosition.y)/13500.);
float air=exp(-elev*(5.3-.65*cloudCover)/max(.28,thin));
vec3 blue=mix(vec3(.075,.205,.385),vec3(.165,.393,.64),thin);
blue+=vec3(.05,.075,.077)*cloudCover;
blue=mix(blue,vec3(.075,.135,.258),dusk);
c=mix(blue,skyline(l),air);
vec3 ray=normalize(vec3(d.x,max(.025,elev),d.z));
vec2 uv=vec2(fract(atan(ray.z,ray.x)/6.2831853+.198+elapsed*.00011),.5+asin(clamp(ray.y,0.,1.))/3.141593);
vec3 photo=texture2D(cloudPhoto,uv).rgb;
vec3 film=pow(max(vec3(0.),1.-exp(-photo*1.16)),vec3(.48));
float amount=smoothstep(.012,.165,elev)*min(1.,cloudCover)*smoothstep(12000.,14000.,14000.-min(2000.,max(0.,cameraPosition.y-3300.)));
float white=smoothstep(.46,.94,film.r);
vec3 cumulus=mix(film*vec3(.81,.917,1.),film,white);
c=mix(c,cumulus*mix(vec3(1.),vec3(.93,.697,.568),dusk),amount*(.57+.42*white));
float hazeBand=exp(-elev*9.7);
vec3 glow=mix(vec3(.086,.215,.356),vec3(.851,.73,.593),hazeBand);
glow+=vec3(.171,.147,.118)*pow(l,14.)*(.3+.7*exp(-elev*2.));
glow+=vec3(.086,.1,.109)*smoothstep(.18,.55,elev);
glow=mix(glow,film*vec3(1.,.91,.817),amount*white*.86);
c=mix(c,glow,golden);
c+=mix(vec3(1.,.9,.76),vec3(1.,.54,.18),dusk)*(.13*pow(l,9.)+.146*pow(l,96.)+.193*pow(l,1650.)+1.7*smoothstep(.9999,.99999,l))*smoothstep(-.025,.072,d.y);
vec2 field=d.xz/max(.14,d.y+.12)*4.5+elapsed*.002;
float cloudMass=.48*N(field)+.28*N(field*2.25)+.16*N(field*5.32)+.08*N(field*13.);
float clouds=smoothstep(.42,.72,cloudMass)*smoothstep(.015,.19,d.y)*min(cloudCover,1.);
c=mix(c,vec3(.95,.875,.792)*(.76+.24*cloudMass),clouds*.34*golden);
c=mix(c,vec3(.49,.56,.625)*(.84+.25*cloudMass-.49*elev),storm);
vec2 starP=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*301.;
float stars=step(.996,hash(floor(starP)))*(1.-smoothstep(.04,.39,length(fract(starP)-.5)));
float moon=max(0.,dot(d,normalize(vec3(-.26,.158,-1.))));
vec3 midnight=mix(vec3(.104,.165,.263),vec3(.012,.024,.059),smoothstep(.0,.36,elev));
midnight+=vec3(.76,.84,1.)*(stars*smoothstep(.025,.14,elev)+.19*pow(moon,290.)+.93*smoothstep(.99982,.99986,moon))*(1.-storm);
c=mix(c,midnight,blackSky)+flash*vec3(.71,.81,1.);
`)
litShader(sky)
const mirror=new T.WebGLRenderTarget(768,448),reflection=new T.PerspectiveCamera,project=new T.Matrix4
let lake=shader(new T.PlaneGeometry(136000,136000).rotateX(-PI/2),`
vec2 p=world.xz;
float dist=length(world-cameraPosition);
float depth=max(0.,-tide(p));
vec2 swell=vec2(dot(p,vec2(.56,.83)),dot(p,vec2(-.83,.56)));
float t=elapsed;
float chop=N(swell*vec2(.49,1.26)+vec2(.15,-.49)*t);
float wave=N(swell*vec2(.072,.253)+vec2(.03,.19)*t);
float openSea=N(p*.0027)*.58+N(p*.011)*.29+wave*.13;
float fine=1.-smoothstep(650.,4800.,dist);
float slope=(1.+storm)*((chop-.5)*(.13*fine+.033)+(wave-.5)*(.067+fine*.086));
vec3 normal=normalize(vec3(slope,1.,(N(p*.27-t*.23)-.5)*.15*fine+slope*.58));
float fresnel=.027+.79*pow(1.-clamp(mix(-d.y,dot(normal,-d),.28+.43*fine),0.,1.),5.);
vec4 tc=project*vec4(world,1.);
vec2 uv=tc.xy/max(.01,tc.w)*.5+.5+normal.xz*vec2(.047,.187);
vec3 specRay=reflect(d,normalize(mix(vec3(0.,1.,0.),normal,.18+.25*fine)));
vec2 photoUV=vec2(fract(atan(specRay.z,specRay.x)/6.2831853+.198+elapsed*.00011),.5+asin(clamp(specRay.y,.0,1.))/3.141593);
vec3 mirrorLight=pow(max(vec3(0.),1.-exp(-texture2D(cloudPhoto,photoUV).rgb)),vec3(.48));
vec3 refl=mix(skyline(l),mirrorLight,.64*min(1.,cloudCover)*(1.-dusk)*smoothstep(.04,.32,specRay.y));
float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));if(tc.w>0.&&border>0.)
refl=mix(refl,pow(max(texture2D(reflected,uv).rgb,vec3(.001)),vec3(.455)),.71*smoothstep(.0,.24,border)*(1.-smoothstep(200.,820.,cameraPosition.y)));
float shelf=exp(-depth/(90.+240.*openSea));
vec3 deep=mix(vec3(.024,.112,.184),vec3(.037,.23,.299),openSea);
vec3 water=mix(deep,vec3(.088,.376,.398)*(.72+.48*openSea),shelf);
water=mix(water,vec3(.337,.481,.426),exp(-depth/34.));
c=mix(water*(1.-.53*dusk),refl,fresnel);
float crest=sin(depth*.41+t*1.34+3.2*wave+1.7*chop);
float foam=exp(-depth/6.)*(.4+.52*wave+.28*chop)+smoothstep(.41,.98,crest)*exp(-depth/41.)*(.23+.52*chop);
c=mix(c,mix(vec3(.91,.964,.95),vec3(.79,.67,.57),dusk),clamp(foam,0.,.92));
float shine=max(0.,dot(reflect(d,normal),s));
c+=mix(vec3(1.,.89,.66),vec3(1.,.59,.23),dusk)*(.225*pow(shine,75.)+1.95*pow(shine,1450.));
c+=slope*.27;
float fog=dist*hazeDensity*.64;
c+=vec3(.99,.862,.665)*golden*pow(shine,47.)*(.28+.89*wave);
c+=storm*vec3(.42)*smoothstep(.77,.99,wave+chop*.17);
c=mix(c,skyline(l),1.-exp(-fog*fog));
c=mix(c,vec3(.28,.366,.421)+.12*wave,storm*.67);
c=mix(c,c*vec3(.1,.156,.267)+.155*pow(shine,88.),blackSky)+flash*.31;`)
litShader(lake)
Object.assign(lake.material.uniforms,tides,{reflected:{value:mirror.texture},project:{value:project}})
lake.material.fragmentShader=tidalShader+'uniform sampler2D reflected;uniform mat4 project;\n'+lake.material.fragmentShader

let rate=1;let count=0,frameAvg=.022,orbit=0
function reflectLake(){
if(!lake.userData.coast||camera.position.y>820)return
reflection.copy(camera,false);reflection.position.y*=-1
let aim=camera.getWorldDirection(V());aim.y*=-1
reflection.up.copy(V(0,1,0).applyQuaternion(camera.quaternion));reflection.up.y*=-1
reflection.lookAt(aim.add(reflection.position));reflection.updateMatrixWorld()
project.multiplyMatrices(reflection.projectionMatrix,reflection.matrixWorldInverse)
lake.visible=jet.visible=false;sky.position.copy(reflection.position);renderer.setRenderTarget(mirror);renderer.render(scene,reflection);renderer.setRenderTarget(null);lake.visible=true;jet.visible=!cam;sky.position.copy(camera.position)
}
let terrainWarning=false,simTime=0,weather=1,morning=true,dawnMix=1,evening=false,buffet=0,stalled=false,wind=V(),fuel=1
const hornet=new Image();hornet.src='assets/hornet_url.png'
const airNoise=new T.Data3DTexture(Uint8Array.from({length:64**3},()=>255*rand()),64,64,64)
airNoise.format=T.RedFormat;airNoise.wrapS=airNoise.wrapT=airNoise.wrapR=T.RepeatWrapping;airNoise.magFilter=airNoise.minFilter=T.LinearFilter;airNoise.needsUpdate=true
const bank=new T.Group;scene.add(bank)
let cloudUniforms={skyGain:{value:1},samplesCloud:{value:24},cloudFade:{value:1},volume:{value:airNoise},clockTime:{value:0},dusk:{value:0},lightDir:{value:lighting}}
const cloudMaterial=new T.ShaderMaterial({uniforms:cloudUniforms,transparent:true,depthWrite:false,side:T.FrontSide,vertexShader:`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 localPos;
varying vec3 eye;
void main(){
localPos=position;
eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`,fragmentShader:`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform highp sampler3D volume;
uniform float skyGain,clockTime,dusk,samplesCloud,cloudFade;
uniform vec3 lightDir;
varying vec3 localPos;
varying vec3 eye;
float density(vec3 p){
vec3 uv=p*vec3(.085,.051,.077)+.006*sin(p.yzx*5.7)+vec3(clockTime*.00021,0.,0.);
float v=texture(volume,uv).r*.54+texture(volume,uv*2.24).r*.27+texture(volume,uv*5.02).r*.13+texture(volume,uv*11.2).r*.06;
float edge=dot(p,p);
float billow=texture(volume,uv*.52).r;
float erode=texture(volume,uv*18.).r;
return smoothstep(.356,.59,v*.81+billow*.19+.06*(erode-.5)-.30*edge-.19*smoothstep(.21,.67,-p.y))*(1.-smoothstep(.67,.99,edge));}
void main(){
#include <logdepthbuf_fragment>
vec3 dir=normalize(localPos-eye);
float b=dot(eye,dir),r=sqrt(max(0.,b*b-dot(eye,eye)+1.));
float start=max(0.,-b-r),stride=(-b+r-start)/samplesCloud;
vec3 p=eye+dir*(start+stride*(.35+.29*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))));
vec4 sum=vec4(0.);
vec3 light=normalize(lightDir*vec3(1.,2.,1.));
for(int i=0;i<36;i++){
if(float(i)>=samplesCloud)break;float v=density(p);
if(v>.01){
float optical=density(p+light*.118)*.88+density(p+light*.32)*.63+density(p+light*.57)*.29;
float shade=clamp(.115+.31*p.y+.8*exp(-1.54*optical)+.17*pow(max(0.,dot(dir,light)),6.),0.,1.);
vec3 col=mix(mix(vec3(.485,.557,.652),vec3(.32,.33,.47),dusk),mix(vec3(1.,.985,.948),vec3(1.,.72,.48),dusk),shade);
float alpha=1.-exp(-stride*5.4*v);
col=mix(col,mix(vec3(.731,.815,.88),vec3(.708,.624,.615),dusk),.42*smoothstep(2.,14.,length(eye)));
sum+=vec4(col,1.)*alpha*(1.-sum.a);
if(sum.a>.985)break;}
p+=dir*stride;}
gl_FragColor=vec4(sum.rgb/max(.001,sum.a),sum.a*cloudFade*(1.-smoothstep(10.,29.,length(eye*vec3(1.,.4,1.)))));
gl_FragColor.rgb=sRGBTransferEOTF(gl_FragColor).rgb*skyGain;
#include <colorspace_fragment>
}`})
let ball=new T.SphereGeometry(1,20,14)
for(let i=0;i<32;i++){
let o=new T.Mesh(ball,cloudMaterial),a=rand()*PI*2,d=3200+rand()*15500
o.position.set(cos(a)*d,2350+rand()*1350,sin(a)*d)
o.scale.set(900+rand()*1850,420+rand()*610,900+rand()*1420)
bank.add(o)
if(i%3===0){
let puff=new T.Mesh(ball,cloudMaterial)
puff.position.copy(o.position).add(V(o.scale.x*.54,o.scale.y*.29,-o.scale.z*.235))
puff.scale.copy(o.scale).multiply(V(.71,1.06,.65));bank.add(puff)}}
let insideMat=cloudMaterial.clone();insideMat.uniforms=cloudUniforms;insideMat.side=T.BackSide
const duskColor=new T.Color(0xffaa63),duskFog=new T.Color(0xb3a1a0)
const daylight=scene.children.find(o=>o.isHemisphereLight)
function atmosphere(dt){
let dusk=nightMix=mix(nightMix,+evening,1-Math.exp(-dt*1.3))
let early=airLight.golden.value=dawnMix=mix(dawnMix,+morning,1-Math.exp(-dt*1.3))
cloudUniforms.samplesCloud.value=[frameAvg>.035?12:24,12,18,26,32,36][preset]
cloudUniforms.cloudFade.value=min(1,weatherMix)*(1-.61*early)
shadowWind.value.set(simTime*9,simTime*2,min(1,weatherMix))
sun.position.set(mix(-.63,-.34,dusk),mix(.57,.145,dusk),mix(-.47,-.95,dusk)).normalize()
sun.position.lerp(V(-.328,.134,-1).normalize(),early).normalize();lighting.copy(sun.position);sun.color.set(0xffe1bd).lerp(duskColor,dusk);sun.intensity=mix(2.87,2.71,dusk)*(1-.1*max(0,weatherMix-1))
daylight.intensity=mix(1.44,1.05,dusk);scene.environmentIntensity=mix(.68,.28,dusk);hdAvailable.value=drone.naturalWidth?1:0;skinTime.value=variant
scene.fog.color.set(0xb8d1df).lerp(duskFog,dusk)
scene.fog.density=.000039+.000025*weatherMix+.000023*max(0,weatherMix-1)
sun.color.lerp(new T.Color(0xffcf94),early)
sun.intensity*=1+.49*early;daylight.intensity*=1-.29*early;scene.environmentIntensity*=1-.34*early
scene.fog.color.lerp(new T.Color(0xefd1af),early)
scene.fog.density+=early*.000029
airLight.cloudCover.value=min(2,weatherMix);airLight.hazeDensity.value=scene.fog.density;bank.visible=weatherMix>.005
bank.position.set(simTime*9,-1100*max(0,min(1,weatherMix-1)),simTime*2)
for(let o of bank.children){
o.position.x+=36000*round((pos.x-bank.position.x-o.position.x)/36000)
o.position.z+=36000*round((pos.z-bank.position.z-o.position.z)/36000)}
cloudUniforms.clockTime.value=simTime;cloudUniforms.dusk.value=dusk
let mist=0
for(let o of bank.children){
let local=pos.clone().sub(bank.position).sub(o.position).divide(o.scale).length()
o.material=local<1?insideMat:cloudMaterial
mist=max(mist,min(1,weatherMix)*clamp((.88-local)*2,0,1))}
scene.fog.density+=mist*.002
let overcast=0
for(let o of bank.children){
let gap=o.position.y+bank.position.y-pos.y
if(gap<=0)continue
let dx=(pos.x+lighting.x*gap/lighting.y-o.position.x-bank.position.x)/o.scale.x
let dz=(pos.z+lighting.z*gap/lighting.y-o.position.z-bank.position.z)/o.scale.z
overcast=max(overcast,clamp(1.12-1.46*(dx*dx+dz*dz),0,1))}
sun.intensity*=(1-.64*mist)*(1-.48*min(1,weatherMix)*overcast)
mistiness=mist
blackSky=mix(blackSky,+midnight,1-Math.exp(-dt*1.9))
rainStrength=clamp(weatherMix-2,0,1)*clamp((3400-pos.y)/950,0,1)
let pulse=simTime%17
bolt=rainStrength*(Math.exp(-abs(pulse-8.7)*24)+.42*Math.exp(-abs(pulse-9.01)*50))
cloudUniforms.skyGain.value=(1-.945*blackSky)*(1-.49*rainStrength)+bolt;airLight.blackSky.value=blackSky;airLight.storm.value=rainStrength;airLight.flash.value=bolt
scene.fog.color.lerp(new T.Color(0x8896a4),rainStrength).lerp(new T.Color(0x1a2a44),blackSky).addScalar(bolt*.36)
scene.fog.density+=.00016*rainStrength
sun.intensity*= (1-.91*rainStrength)*(1-.947*blackSky)
sun.color.lerp(new T.Color(0xb7d1ff),blackSky)
daylight.intensity=daylight.intensity*(1-.43*rainStrength)*(1-.94*blackSky)+bolt*3.8
scene.environmentIntensity*=(1-.68*rainStrength)*(1-.975*blackSky)
grove.material.color.setScalar(1-.954*blackSky-.35*rainStrength*(1-blackSky))
sky.material.uniforms.dusk.value=dusk;lake.material.uniforms.elapsed.value=simTime
}
let jet=new T.Group,variant=0,flames=[],gear=[],cockpit=new T.Group;scene.add(jet);camera.add(cockpit);scene.add(camera)
const mat=(color,metalness=.23,roughness=.58)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide}),paint=mat(0x939ca4),dark=mat(0x485568),edge=mat(0xa9b4bf),black=mat(0x151e28),steel=mat(0x474342,.72),glass=mat(0x253c51,.6,.13)
function mesh(g,m,x=0,y=0,z=0,parent=jet){let o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o}
function box(m,x,y,z,a,b,c,parent){return mesh(new T.BoxGeometry(a,b,c),m,x,y,z,parent)}
function body(m,x,y,rings){let pts=[],idx=[],n=rings.length>4?64:32
if(rings.length>4&&rings.every((a,i)=>!i||a[0]>rings[i-1][0])){
let smooth=[]
for(let j=0;j<rings.length-1;j++){
let a=rings[j],b=rings[j+1],p=rings[max(0,j-1)],q=rings[min(rings.length-1,j+2)]
smooth.push(a)
for(let t of [.25,.5,.75]){
let v=[mix(a[0],b[0],t)]
for(let k=1;k<=3;k++){
let u=a[k]||0,w=b[k]||0,delta=b[0]-a[0]
let ma=(w-(p[k]||0))*delta/(b[0]-p[0]),mb=((q[k]||0)-u)*delta/(q[0]-a[0])
v.push(clamp(mix(u,w,t*t*(3-2*t))+t*(1-t)*((1-t)*ma-t*mb),min(u,w),max(u,w)))}
smooth.push(v)}}
smooth.push(rings[rings.length-1]);rings=smooth}
rings.forEach(([z,w,h,dy=0],j)=>{for(let i=0;i<n;i++){let t=i*2*PI/n;pts.push(w*cos(t),dy+h*sin(t),z);let k=j*n+i,q=j*n+(i+1)%n;if(j)idx.push(k-n,q-n,k,q-n,q,k)}})
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();return mesh(g,m,x,y,0)}
function foil(m,pts,t){let a=new T.Shape;pts.forEach(([x,z],i)=>i?a.lineTo(x,-z):a.moveTo(x,-z));let g=new T.ExtrudeGeometry(a,{depth:t,bevelThickness:.035,bevelSize:.025,bevelSegments:1});g.rotateX(-PI/2);return mesh(g,m)}
function line(pts,color=0x384553,parent=jet){let o=new T.Line(new T.BufferGeometry().setFromPoints(pts.map(a=>V(...a))),new T.LineBasicMaterial({color,transparent:true,opacity:.31,depthWrite:false}));parent.add(o);return o}
const base=new T.Group;scene.add(base);base.position.y=16
let concrete=[],lightList=[]
function block(x,y,z,a,b,d,color){concrete.push([x,y,z,a,b,d,color])}
function bulb(x,y,z,color){lightList.push([x,y,z,.46,.32,.46,color])}
function batch(items,material){
let m=new T.InstancedMesh(new T.BoxGeometry(),material,items.length)
items.forEach(([x,y,z,a,b,d,color],i)=>{m.setMatrixAt(i,new T.Matrix4().makeScale(a,b,d).setPosition(x,y,z));m.setColorAt(i,new T.Color(color))});base.add(m);return m}
let apron=0x646362,yellow=0xffbb39
block(-158,.012,0,29,.03,3210,apron)
block(-158,.042,0,.32,.012,3210,yellow)
for(let s of [-1,1]){
for(let j=0;j<4;j++){
let x=-58-j*1.25
if(j<2)block(x,.09,s*1580,.41,.025,27,yellow)
else for(let z=-12;z<14;z+=3)block(x,.09,s*1580+z,.41,.025,1.5,yellow)}
for(let z=0;z<1600;z+=36)for(let a of [-1,1])bulb(-158+a*14,.23,z*s,0x438fff)}
for(let i=0;i<34;i++){let z=-1570+i*95
if(abs(z)>40)for(let side of [-1,1])block(-158+side*13.3,.044,z,.14,.006,94,0xafa48b)}

for(let z of [-1580,-780,0,780,1580]){
block(-92,.014,z,132,.036,29,apron)
block(-90,.04,z,124,.014,.32,yellow)
for(let s of [-1,1])for(let x=45;x<150;x+=15)bulb(-x,.28,z+s*14,0x357cff)}
block(-273,.01,155,200,.05,2700,0x888582)
for(let i=-7;i<=9;i++){
let z=i*142
block(-260,.05,z,169,.01,.43,yellow)
for(let s of [-1,1])block(-238,.05,z+38*s,.3,.01,76,yellow)
if(i===5)continue
block(-331,8,z,74,16,86,0x858885)
block(-330,16,z,79,1.2,90,0x494e53)
block(-293,6.9,z,.4,13,73,0x212834)
for(let k=-3;k<=3;k++)block(-292.6,7,z+k*10,.5,13,9.8,k===0?0x3d4347:0x535b61)
block(-292,13.9,z,.5,1.4,76,0xc9c5ab)
block(-287,.07,z,22,.04,85,0x474948)
bulb(-292,17,z,0xff2600)}
for(let i=0;i<5;i++)block(-247,4,725+i*24,28,8,18,0x898987)
block(-211,18,700,13,36,13,0xb3ada3)
block(-211,35,700,23,2,23,0x47494b)
block(-211,39,700,20,6,20,0x233948)
block(-211,42,700,24,1,24,0xe6e0d6)
for(let i=-2;i<3;i++)block(-200.8,39,700+i*4,.4,6,.4,0xa9aca9)
for(let i=0;i<9;i++)block(-211,43+i*2,700,.8,2,.8,i%2?0xffffff:0xcb3223)
bulb(-211,61,700,0xff2400)
for(let z=-1640;z<1641;z+=40)for(let s of [-1,1])bulb(s*30.6,.24,z,abs(z)>1200?0xffb122:0xfff4da)
for(let s of [-1,1]){
for(let x=-28;x<=28;x+=3.5)bulb(x,.24,s*1648,0x3cff77)
for(let j=1;j<15;j++)for(let x=-2;x<=2;x+=2)bulb(x,.35,s*(1650+j*12),0xffedbc)
for(let i=0;i<4;i++){block(-54-i*6,.6,s*1330,2,1.2,1,0x322d29);bulb(-54-i*6,1.3,s*1330,i<2?0xff2511:0xffffff)}}
for(let i=-7;i<=9;i++){
if(i===5)continue
let z=i*142
for(let s of [-1,1]){
block(-271,1.48,z+41*s,16,2.96,3.4,0x776f5a)
block(-258,1.17,z+41*s,8,2.34,3,0xd9c8a1)
block(-255,1.3,z+29*s,6,2.6,2.6,0x555d46)
block(-289,6.3,z+38*s,4,12.6,2.6,0xbbb6aa)
block(-292,8,z+22*s,.4,.6,26,.0+0x252c30)
block(-202,.09,z+26*s,34,.025,.19,0xe5c863)}
for(let j=0;j<7;j++)block(-327,16.75,z+(j-3)*11,64,.5,1.6,0x97999b)
if(i%2===0){
block(-185,8.1,z,.35,16.2,.35,0x5e6867)
block(-185,16.23,z,1,.55,4.1,0x212729)
for(let j=-1;j<=1;j++)bulb(-184.4,16.16,z+j*1.28,0xffe0aa)}}
for(let s of [-1,1]){
for(let z=-1570;z<=1600;z+=345){
block(43*s,.74,z,.34,1.27,3.6,0x151a1e)
block(43*s,.87,z,.41,.66,3,0xffca38)}
for(let z=-1660;z<=1660;z+=15)block(109,.97,z,.07,1.94,.07,0x414a4b)
for(let i=0;i<9;i++)block(95,1.1+i*2,s*1250,.47,2,.47,i%2?0xb8412e:0xe7e3d5)
bulb(95,18.2,s*1250,0xff2626)}
{
let random=lcg(70177)
for(let i=0;i<8;i++){
let z=708-i*2.25
block(-204.37,17.3,z,.64,33,.45,0x797672)
block(-219+i*2.25,17.3,706.68,.49,33,.66,0x837c74)
block(-222+i*3,39,710.18,.33,6,.38,0x97938a)}
for(let j=0;j<9;j++){
block(-209,4+j*3.45,706.7,4.6,1.42,.29,0x354048)
block(-204.3,4+j*3.45,702,.35,1.35,4.8,0x354048)}
for(let y of [31,34,36,42.6,44]){
let a=y<33?16:24
block(-211,y,700,a,.53,a,0x353637)
for(let j=-5;j<=5;j++)block(-211+j*2,43.5,711,.14,1.7,.16,0xafaba0)}
block(-215,45,699,8,4,6,0x736e66)
for(let i of [-7,-4,5,9])block(-211+i,46,701,.21,6+random()*6,.21,0x393d41)
for(let z of [610,880,1020,1165]){
block(-238,4.8,z,36,9.6,51,0x958d7b)
block(-238,9.75,z,38,.7,53,0x4b4d4c)
for(let k=-3;k<=3;k++){
block(-219.8,6.8,z+k*6.4,.51,2.25,5.6,0x30373b)
block(-219.8,2.2,z+k*6.4,.51,3.8,5.6,0x59554d)}
for(let k=-2;k<=2;k++)block(-238+k*6,6.5,z+25.7,5.3,2.4,.45,0x383e42)}
for(let z=-980;z<1400;z+=142){
for(let k=0;k<8;k++){
block(-335+k*5,9,z+44,.48,14.4,1.85,0x656662)
block(-292,8,z-36+k*10,.38,13,.68,0xa4a6a4)}
for(let k=0;k<3;k++)block(-326+15*k,10,z+44.6,13,3,.66,0x383b3c)}
for(let j=0;j<42;j++){
let x=-180-random()*28,z=1390-j*31-random()*14
if(abs(z-780)<35||abs(z)<34)continue
let shade=[0xd69f39,0xb0a897,0x717266,0x5c5f52][j%4]
block(x,1.4,z,3.1,1.87,7.5,shade)
block(x,2.56,z+2.46,3.02,1.53,2.4,shade)
block(x,2.68,z+3.69,2.81,.86,.1,0x1c242b)
for(let d of [-1,1]){
block(x+d*1.52,2.7,z+2.56,.12,.82,1.77,0x243340)
for(let u of [-2.7,-1.3,2.43])block(x+1.46*d,.67,z+u,.46,1.28,1.17,0x242426)}}
for(let side of [-1,1])for(let i=0;i<6;i++){
let x=side*36.5,z=1460-245*i
block(x,.74,z,3.6,1.24,.48,0x222327)
block(x,.74,z+.27,3.39,1.03,.11,0xdfa32e)
for(let dx of [-1.17,1.17])block(x+dx,.22,z,.14,.44,.17,0x24211c)
let cv=document.createElement('canvas');cv.width=256;cv.height=80
let c=cv.getContext('2d');c.fillStyle='#efb73a';c.fillRect(0,0,256,80)
c.fillStyle='#181816';c.font='bold 70px Arial';c.textAlign='center';c.fillText('← A'+(i+1),128,66)
let map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
mesh(new T.PlaneGeometry(3.36,1.02),new T.MeshLambertMaterial({map}),x,.74,z+.332,base)}
let clumps=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({flatShading:true}),5100)
let n=0
for(let j=0;j<5100;j++){
let side=random()<.5?-1:1,x=side*(32+random()*142),z=1610-random()*2710
if(side<0&&(x< -140||abs(z-780)<20||abs(z-1580)<20||abs(z)<20||abs(z+780)<20))continue
let r=.048+random()**4*.76
clumps.setMatrixAt(n,new T.Matrix4().makeScale(r,r*(.22+.58*random()),r*.81).setPosition(x,.035,z))
clumps.setColorAt(n++,new T.Color([0x54502e,0x827450,0x625537,0x484531,0x766146][j%5]))}
clumps.count=n;base.add(clumps)
}
let stripLights=[],guideLights=[]
for(let s of [-1,1])for(let j=0;j<4;j++){
let lamp=mesh(new T.BoxGeometry(2.4,.62,.46),new T.MeshBasicMaterial({color:0xffffff}),-54-j*6,1.29,s*1330,base)
guideLights.push({s,j,lamp})}
function updatePAPI(){
let dist=Math.hypot(pos.x,pos.z)
base.visible=dist<48000
apronJets.visible=dist<5900
lightDots.material.opacity=clamp(1-dist/14000,0,1)*(evening?1:morning?.28:.56)
lightDots.material.size=midnight?11:evening?9:morning?2.5:4
for(let {s,j,lamp} of guideLights){
let angle=finalPath(ends[+(s<0)]).vertical+3
lamp.material.color.set(angle>3+[-.5,-.2,.2,.5][j]?0xfff7de:0xff1703)
let b=lamp.children[0];b.material.color.copy(lamp.material.color)
b.scale.setScalar(clamp((abs(pos.z)-1330)*.008,1.2,15));b.visible=s*pos.z>1330&&abs(pos.x)<1400}}
const station=batch(concrete,new T.MeshLambertMaterial());
station.material.onBeforeCompile=s=>{
s.uniforms.gravel={value:rock}
s.vertexShader='varying vec3 fieldPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfieldPoint=(instanceMatrix*vec4(position,1.)).xyz;')
s.fragmentShader='varying vec3 fieldPoint;uniform sampler2D gravel;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float wear=texture2D(gravel,fieldPoint.xz*.021+fieldPoint.y*.041).g;
float fluting=abs(fract((fieldPoint.x+fieldPoint.z)*1.8)-.5);
float ridgeShade=1.-.26*(1.-smoothstep(.015,.092,fluting))*(1.-smoothstep(.08,.66,fwidth(fieldPoint.x+fieldPoint.z)));
diffuseColor.rgb*=(.55+.8*wear)*mix(1.,ridgeShade,step(1.,fieldPoint.y));`)}
batch(lightList,new T.MeshBasicMaterial())
function pavement(end){
let cv=document.createElement('canvas');cv.width=512;cv.height=4096
let c=cv.getContext('2d')
c.fillStyle='#585653';c.fillRect(0,0,512,4096)
for(let i=0;i<65000;i++){c.fillStyle=rand()<.5?'#ffffff0a':'#00000014';c.fillRect(rand()*512,rand()*4096,rand()*6,rand()*3)}
for(let i=0;i<512;i+=64){c.fillStyle='#11161c77';c.fillRect(i,0,2,4096)}
for(let i=0;i<4096;i+=54){c.fillStyle='#110c0a47';c.fillRect(0,i,512,1)}
for(let s of [-1,1]){
c.fillStyle='#bbb9b2';c.fillRect(253+s*240,0,6,4096)
if(end){for(let i=0;i<6;i++)c.fillRect(242+s*(46+i*34),447,25,227)
c.fillRect(228+s*118,1940,56,301)
for(let j of [1260,2990])for(let i=0;i<3;i++)c.fillRect(247+s*(83+i*26),j,16,150)}
}
c.fillStyle='#ccc8be'
if(end){c.save();c.translate(256,743);c.rotate(PI);c.scale(1,2.7);c.font='900 92px Arial';c.textAlign='center';c.fillText(end===1?'36':'18',0,0);c.restore()}
for(let i=end?1070:0;i<4096;i+=372)c.fillRect(251,i,10,202)
for(let i=0;i<(end?400:80);i++){let x=256+(rand()<.5?-1:1)*(9+rand()*41);c.fillStyle='#1112161a';c.fillRect(x,rand()*3600,1+rand()*4,rand()*600)}
for(let i=0;i<1400;i++){
c.strokeStyle=i%2?'#ece1ca0c':'#00000010';c.beginPath()
let x=rand()*512,z=rand()*4096;c.moveTo(x,z);c.lineTo(x+rand()*9-5,z+rand()*140);c.stroke()}
let map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=12
let asphaltMat=new T.MeshStandardMaterial({map,roughness:.59,bumpMap:rock,bumpScale:.016})
asphaltMat.onBeforeCompile=s=>{
s.uniforms.aggregate={value:rock};s.uniforms.wetRoad=airLight.storm
s.vertexShader='varying vec3 runwayPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrunwayPoint=(modelMatrix*vec4(position,1.)).xyz;')
s.fragmentShader='uniform float wetRoad;varying vec3 runwayPoint;uniform sampler2D aggregate;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec2 at=runwayPoint.xz;
float grit=texture2D(aggregate,at/8.).g,wear=texture2D(aggregate,at/35.).g;
diffuseColor.rgb*=1.-.49*wetRoad;float rubberLine=texture2D(aggregate,at*vec2(.57,.014)).r;
float tread=(1.-smoothstep(.7,4.3,abs(abs(at.x)-2.1)))*smoothstep(640.,1190.,abs(at.y));
diffuseColor.rgb*=(.53+.67*grit+.35*wear)*(1.-tread*clamp(.84-rubberLine,.0,.78));`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(.54+.24*wear+.11*grit-.065*tread-wetRoad*(.31+.19*wear),.115,.75);`)}
return asphaltMat}
let mid=pavement(0)
for(let i=-2;i<=2;i++){
let m=mesh(new T.PlaneGeometry(60,660),abs(i)===2?pavement(Math.sign(i)):mid,0,.08,i*660,base)
m.rotation.x=-PI/2;if(i>0)m.rotation.z=PI;m.receiveShadow=true}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
sun.castShadow=true;scene.add(sun.target);sun.shadow.mapSize.set(1536,1536)
Object.assign(sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:1,far:180})
sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.019;sun.shadow.bias=-.000085
function shadow(){
sun.target.position.copy(pos);sun.position.normalize().multiplyScalar(75).add(pos)
sun.target.updateMatrixWorld()
}
function wing(s,stations,m){
let pts=[],idx=[],n=64
stations.forEach(([x,front,rear,y,thick],j)=>{
for(let i=0;i<n;i++){
let t=i*2*PI/n,f=(1-cos(t))*.5
pts.push(s*x,y+sin(t)*thick*(1.3-f)+.04*sin(f*PI),mix(front,rear,f))
let k=j*n+i,q=j*n+(i+1)%n
if(j){if(s>0)idx.push(k-n,q-n,k,q-n,q,k);else idx.push(k-n,k,q-n,q-n,k,q)}} })
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();return mesh(g,m)}
function strut(parent,a,b,r,m){
let origin=V(...a),end=V(...b),axis=end.clone().sub(origin)
let o=mesh(new T.CylinderGeometry(r,r,axis.length(),12),m,...origin.add(end).multiplyScalar(.5).toArray(),parent)
o.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());return o}
let wheels=new T.Group,cores=[],wheelSet=[],gearPanels=[],petals=[],outerWings=[]
const rubber=mat(0x121315,.05,.85),alloy=mat(0xcbcbbe,.55),accent=mat(0x646f78)
let legs=[]
function undercarriage(){
wheels=new T.Group;jet.add(wheels);wheelSet=[];gearPanels=[];petals=[];outerWings=[];legs=[]
for(let s of [0,-1,1]){
let main=!!s,r=main?.405:.302,x=s*(variant?1.57:1.65),z=main?(variant?1.49:1.36):variant?-4.72:-5.1
let mount=V(s*(variant?.94:1.16),-.62,z-(main?.35:.14))
let pivot=new T.Group;wheels.add(pivot);pivot.position.copy(mount)
let axle=new T.Group;pivot.add(axle)
let length=2.32-r+mount.y
axle.position.set(x-mount.x,-length,z-mount.z)
let b=axle.position.clone(),a=V()
let upper=strut(pivot,a.toArray(),b.clone().multiplyScalar(.69).toArray(),main?.089:.066,alloy)
let piston=strut(pivot,b.clone().multiplyScalar(.54).toArray(),b.toArray(),.052,titanium)
let brace=strut(pivot,[main?-.29*s:.02,.04,.82],b.clone().multiplyScalar(.76).toArray(),.043,accent)
let hinge=new T.Group;pivot.add(hinge);hinge.position.set((s||1)*.27,.02,.06)
let door=box(paint,0,-.286,0,.032,.57,main?.87:.52,hinge)
for(let j of [-1,1])box(steel,-(s||1)*.022,-.25,j*.18,.025,.44,.021,hinge)
let pair=!main&&variant
for(let dx of pair?[-.114,.114]:[0]){
let hub=new T.Group;axle.add(hub);hub.position.x=dx
let tire=mesh(new T.TorusGeometry(r*.74,r*.26,16,48),rubber,0,0,0,hub)
tire.rotation.y=PI/2
let width=main?.214:.157
for(let [rad,len,matl] of [[.526,width,steel],[.456,width+.018,alloy],[.31,width+.023,graphite],[.174,width+.045,accent]])
mesh(new T.CylinderGeometry(r*rad,r*rad,len,32),matl,0,0,0,hub).rotation.z=PI/2
for(let j=0;j<8;j++)for(let a of [-1,1]){
let t=j*PI/4
mesh(new T.CylinderGeometry(.019,.019,.012,6),dark,a*(width*.5+.012),cos(t)*r*.39,sin(t)*r*.39,hub).rotation.z=PI/2}
wheelSet.push([hub,r,s])}
let top=[0,0,0],mid=[s*.14,-.36,.26],end=b.clone().multiplyScalar(.64).toArray()
strut(pivot,top,mid,.03,steel);strut(pivot,mid,end,.03,steel)
legs.push({s,x,z,r,pivot,hinge,axle,length,piston,brace,upper,b})}}
function reach(leg,bodyPitch,bank){
let {x,r,z}=leg
return r+((2.32-r)*cos(bank)-x*sin(bank))*cos(bodyPitch)+z*jet.scale.z*sin(bodyPitch)}
function groundPose(){
let deepest=max(...legs.map(l=>reach(l,alpha,roll)))
pos.y=18.4+deepest-2.32-compression
agl=pos.y-16
attitude.setFromEuler(new T.Euler(0,yaw,roll,'YXZ'))}
function gearFrame(dt){
let fold=1-extension*extension*(3-2*extension)
wheels.visible=extension>.012;wheels.position.set(0,0,0);wheels.scale.setScalar(1)
for(let leg of legs){
let {pivot,axle,s,r,hinge,length,piston,upper,brace,b}=leg
let travel=grounded?clamp((16.08+reach(leg,alpha,roll)-pos.y)/max(.7,cos(alpha)*cos(roll)),0,.34):0
axle.position.y=-length+travel
let k=1-travel/length
for(let strut of [upper,piston,brace]){
if(!strut.userData.y)strut.userData.y=strut.position.y
strut.position.y=strut.userData.y*k;strut.scale.y=k}
pivot.rotation.x=fold*(s?-1.54:1.57)
pivot.position.y=-.62+.36*fold
hinge.rotation.z=(s||1)*(-.18-fold*1.36)
if(!s)axle.rotation.y=grounded?pedal*.39*clamp(1-speed/48,0,1):0}
for(let [hub,r,s] of wheelSet)if(grounded&&!paused&&(s||alpha<.018))hub.rotation.x-=speed*dt*rate/r}

function intake(s,f){
let rings=f?[
[-3.72,1.345,-.294,.536,.483,.73],[-3.58,1.345,-.294,.55,.49,.71],[-2.7,1.3,-.231,.627,.604,.73],[-1.68,1.27,-.204,.68,.687,.80],[.7,1.18,-.103,.63,.69,.93]]:
[[-4.24,1.457,.057,.651,.655,.22],[-4.05,1.458,.048,.67,.668,.23],[-2.43,1.448,.01,.726,.77,.36],[-1.06,1.442,-.034,.735,.83,.5],[1.42,1.375,-.10,.655,.711,.73]]
function layer([z,x,y,w,h,e],k,d){
return Array.from({length:48},(_,j)=>{
let t=j*PI/24,a=Math.sign(cos(t))*abs(cos(t))**e,b=Math.sign(sin(t))*abs(sin(t))**e
return [s*(x+w*a*k),y+h*b*k,z+d+(1-b)*(f?.134:.312)+a*.067]})}
function band(a,b,m){
let points=[],idx=[]
for(let j=0;j<48;j++){
points.push(...a[j],...b[j])
let i=j*2,l=(i+2)%96;idx.push(i,l,i+1,i+1,l,l+1)}
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(idx);g.computeVertexNormals();mesh(g,m)}
for(let i=1;i<rings.length;i++)band(layer(rings[i-1],1,0),layer(rings[i],1,0),i===1?accent:paint)
band(layer(rings[0],1,0),layer(rings[0],.93,.014),edge)
band(layer(rings[0],.93,.014),layer(rings[1],.903,.57),dark)
band(layer(rings[1],.903,.57),layer(rings[1],0,.89),mat(0x070b10,0,.94))
if(!f){
for(let j=0;j<7;j++)box(graphite,s*1.48,.73,-3.9+j*.089,.81,.012,.036)
for(let z of [-3.15,-2.72])line([[s*.969,.746,z],[s*2.05,.727,z+.095],[s*2.16,.46,z+.16],[s*2.155,-.31,z+.45]],0x414e58)
}else{
wing(s,[[.57,-7.24,-1,.276,.052],[.96,-5.49,-1.36,.31,.051],[1.6,-3.71,-1.17,.316,.049],[2.37,-1.89,-.92,.247,.016]],paint)}}
function airframeFinish(f,s,X){
let tx=f?.902:1,ty=f?.896:1
let aft=body(mat(f?0x686e76:0x817f7a,.64,.39),X,0,[[f?4.87:3.93,f?.884:.929,.869],[5.19,.879,.867],[5.27,.86,.861]])
aft.scale.set(tx,ty,1)
for(let [z,r] of f?[[4.9,.892],[5.16,.885]]:[[3.97,.938],[4.1,.93],[4.76,.908],[5.19,.885]]){
let seal=body(steel,X,0,[[z,r,.874],[z+.023,r,.874]]);seal.scale.set(tx,ty,1)}
let paintDecal=document.createElement('canvas');paintDecal.width=768;paintDecal.height=180
let d=paintDecal.getContext('2d')
d.fillStyle='#29343c';d.font='bold 51px Arial';d.fillText(f?'164203':'86-015',32,100)
d.fillStyle='#d1ac48';d.beginPath();d.moveTo(310,70);d.lineTo(381,28);d.lineTo(381,54);d.lineTo(590,54);d.lineTo(590,90);d.lineTo(381,90);d.lineTo(381,115);d.fill()
d.fillStyle='#2b3036';d.font='bold 31px Arial';d.fillText('RESCUE',407,82)
d.fillStyle='#813a36';d.beginPath();d.moveTo(655,32);d.lineTo(744,32);d.lineTo(700,119);d.closePath();d.fill()
let txr=new T.CanvasTexture(paintDecal);txr.colorSpace=T.SRGBColorSpace;txr.anisotropy=8
let decal=mesh(new T.PlaneGeometry(1.72,.367),new T.MeshBasicMaterial({map:txr,transparent:true,depthWrite:false,side:T.DoubleSide}),s*.885,.061,-5.74)
decal.rotation.y=s*1.477
let rail=[[-7.61,.324,.598],[-6.98,.527,.639],[-6.2,.621,.642],[-5.3,.65,.671],[-4.46,.649,.678],[-3.32,.583,.719]]
mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rail.map(([z,x,y])=>V(x*s,y,z))),32,.03,8,false),accent)
for(let i=0;i<5;i++)strut(jet,[s*.84,.08,-7.19+i*.077],[s*.833,-.055,-7.11+i*.077],.013,dark)
let spine=body(accent,s*.765,.3,[[-7.57,.002,.006],[-7.41,.054,.032],[-7.18,.066,.043],[-6.91,.005,.006]])
spine.rotation.y=-s*.009
if(f){
let fence=foil(accent,[[s*1.43,-2.07],[s*1.49,-1.93],[s*1.5,-1.31],[s*1.42,-1.44]],.212);fence.position.y=.32}
}

function wingTrim(s,f,span,tip,end){
let profiles=[[1.99,f?-2.02:-2.91,3.54,.08,.21],[3.6,f?-1.11:-1.24,3.26,.079,.15],[span,tip,end,.02,.068]]
function point(x,u){
let i=x>3.6?1:0,a=profiles[i],b=profiles[i+1],q=(x-a[0])/(b[0]-a[0])
let [,front,rear,y,t]=a.map((n,j)=>mix(n,b[j],q))
return [s*x,y+2*sqrt(u*(1-u))*t*(1.3-u)+.04*sin(PI*u)+.007,mix(front,rear,u)]}
function split(x,a,b,color){
line(Array.from({length:19},(_,k)=>point(x,mix(a,b,k/18))),color)}
function spanline(u,a,b,color){line([a,...(a<3.6&&b>3.6?[3.6]:[]),b].map(x=>point(x,u)),color)}
for(let u of [.059,.78,.944])spanline(u,2,span-.04,0x3d454c)
spanline(.064,2,span-.04,0xd5d5c9)
for(let x of [2.26,2.32,3.21,4.38,5.71,span-.19])split(x,.06,.94,0x444a52)
for(let [x,u,l] of [[2.48,.21,.42],[3.39,.68,.31],[4.53,.29,.38],[5.2,.61,.31]]){
for(let a of [x,x+l])split(a,u,u+.086,0x474c55)
for(let a of [u,u+.086])spanline(a,x,x+l,0x474c55)}
for(let j=0;j<6;j++)spanline(.4+j*.016,2.48,2.78,0x232733)
}

function insignia(s){
let cv=document.createElement('canvas');cv.width=512;cv.height=256
let c=cv.getContext('2d');c.fillStyle='#34434f';c.fillRect(12,82,488,92);c.beginPath();c.arc(256,128,117,0,2*PI);c.fill()
c.fillStyle='#c4cbd0';c.fillRect(22,94,112,68);c.fillRect(378,94,112,68)
c.beginPath();for(let i=0;i<10;i++){let t=i*PI/5,r=i%2?42:105;c.lineTo(256+r*sin(t),128-r*cos(t))}c.closePath();c.fill()
let o=mesh(new T.PlaneGeometry(1.26,.65),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,side:T.DoubleSide}),s*3.99,.263,1.59)
o.material.map.anisotropy=8;o.material.map.colorSpace=T.SRGBColorSpace;o.rotation.x=-PI/2}
paint.metalness=.16;paint.roughness=.548;paint.color.setHex(0x92999c)
glass.metalness=.76;glass.roughness=.065;glass.envMapIntensity=1.15
steel.roughness=.36
glass.onBeforeCompile=s=>{
s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
float rimGlass=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
diffuseColor.a=clamp(.35+.6*rimGlass+.28*length(outgoingLight),.35,.95);
outgoingLight+=vec3(.19,.22,.235)*rimGlass;
#include <opaque_fragment>`)}
const jetLocal={value:new T.Matrix4()}
let skinTime={value:0}
paint.onBeforeCompile=s=>{
s.uniforms.roughStone={value:rock}
s.uniforms.skinPhase=skinTime;s.uniforms.jetLocal=jetLocal
s.vertexShader='uniform mat4 jetLocal;varying vec3 airPoint;varying vec3 skinPos; varying vec3 skinNorm;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nskinPos=position;skinNorm=normal;airPoint=(jetLocal*modelMatrix*vec4(position,1.)).xyz;')
s.fragmentShader='varying vec3 airPoint;uniform float skinPhase;uniform sampler2D roughStone; varying vec3 skinPos; varying vec3 skinNorm;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
vec3 ax=abs(skinNorm);
vec2 skinUV=vec2(ax.x>ax.y?skinPos.y:skinPos.x,skinPos.z);
float sweep=clamp(abs(skinPos.x)-2.,0.,5.);
vec2 bands=vec2(skinUV.x*.76,skinUV.y*.49-.236*sweep);
bands.y+=floor(bands.x+.5)*.113;
vec2 gridGap=abs(fract(bands+.5)-.5);
float widthSkin=clamp(fwidth(bands.x)+fwidth(bands.y),.001,.12);
float joint=(1.-smoothstep(.0004,.0029+widthSkin*.17,min(gridGap.x,gridGap.y)))*.47;
float cap=1.-smoothstep(.002,.006+widthSkin*.23,length(vec2(abs(gridGap.x-.022),mod(skinUV.y+.036,.072)-.036)));
float patchTone=fract(sin(dot(floor(bands+.5),vec2(43.1,72.2)))*455.77);
float grime=texture2D(roughStone,skinUV*.32).g;
float stain=smoothstep(3.,5.7,skinPos.z)*.15;
vec2 camoUV=skinUV*vec2(.0018,.0023);
float camo=texture2D(roughStone,camoUV+vec2(.22,.72)).g;
vec3 paintTone=mix(vec3(1.,1.,1.01),vec3(.61,.66,.72),smoothstep(.4,.49,camo)*(.81-.72*skinPhase));
diffuseColor.rgb*=paintTone*(.935+.10*patchTone)*(.935+.135*grime)*(1.-stain);
float scuff=texture2D(roughStone,skinUV*.062).r;
float grain=texture2D(roughStone,skinUV*1.37).g;
float soot=texture2D(roughStone,skinUV*vec2(.39,.041)).g;
float worn=1.-smoothstep(.002,.033+widthSkin*.2,min(gridGap.x,gridGap.y));
diffuseColor.rgb*=mix(vec3(.91,.915,.93),vec3(1.085,1.075,1.05),smoothstep(.22,.74,scuff));
diffuseColor.rgb*=(.94+.12*grain)*(.969+.062*patchTone)*(1.-joint*.29-cap*.17+worn*.061);
diffuseColor.rgb*=1.-smoothstep(1.6,5.25,skinPos.z)*(.13+.41*(.5-soot));
vec3 air=vec3(abs(airPoint.x),airPoint.yz);
float root=exp(-abs(air.x-mix(2.07,1.84,skinPhase))*2.75)*smoothstep(-3.,-.8,air.z)*(1.-smoothstep(.12,.74,air.y));
float spine=exp(-abs(air.x-.68)*4.)*smoothstep(-7.,-4.,air.z)*(1.-smoothstep(-2.,2.,air.z))*smoothstep(.2,.8,air.y);
float finBase=exp(-abs(air.x-1.76)*3.)*smoothstep(2.,4.6,air.z);
float trails=texture2D(roughStone,air.xz*vec2(.66,.059)).g;
float runoff=smoothstep(.7,3.4,air.z)*(.55-trails);
float grimeStrip=texture2D(roughStone,vec2(air.x*.51+air.y*.064,air.z*.082)).r;
float bleach=texture2D(roughStone,air.xz*.026+air.y*.016).r;
diffuseColor.rgb*=.84+.27*bleach+.13*(grimeStrip-.41);
diffuseColor.rgb*=1.-.38*root-.19*spine-.26*finBase-.31*runoff;
diffuseColor.rgb*=mix(vec3(.79,.805,.82),vec3(1.),smoothstep(-.64,.44,air.y));
vec2 plate=abs(fract(bands+vec2(.25,.29))-.5)-vec2(.071,.048);
float rim=abs(length(max(plate,0.))+min(max(plate.x,plate.y),0.)-.011);
diffuseColor.rgb*=1.-.35*(1.-smoothstep(.0005,.005+widthSkin*.12,rim))*step(.61,patchTone);

`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor+grime*.25-.18+joint*.145+(patchTone-.5)*.16-worn*.058,.2,.88);`)}
const titanium=mat(0x827b71,.55,.34),graphite=mat(0x28282b,.42,.4),navy=mat(0x29374b),gold=mat(0xe8a736),boots=mat(0x323739)
navy.onBeforeCompile=paint.onBeforeCompile
navy.metalness=.21;navy.roughness=.485
function turbine(X,f){
let u=f?.88:1
let assembly=new T.Group;assembly.position.set(X,0,5.23);assembly.scale.set(u,u,f?.88:1);jet.add(assembly)
if(variant===2){assembly.position.set(X,-.095,.91);assembly.scale.set(.72,.72,1.23)}
function tube(a,b,r,R,m){
let o=mesh(new T.CylinderGeometry(r,R,b-a,48,1,true),m,0,0,(a+b)/2,assembly);o.rotation.x=-PI/2;return o}
tube(0,.56,.866,.84,steel);tube(.54,.62,.85,.85,titanium)
tube(.62,1.49,.825,.77,graphite);tube(1.49,2.04,.77,.688,steel)
tube(.3,2.04,.616,.653,graphite)
for(let j=0;j<9;j++)tube(.32+j*.176,.35+j*.176,.601+j*.003,.601+j*.003,j%2?boots:steel)
for(let j=0;j<4;j++){let r=.611-j*.152
cores.push(mesh(new T.RingGeometry(max(.001,r-.16),r,48),new T.MeshBasicMaterial({side:T.DoubleSide}),0,0,.33+j*.014,assembly))}
let plates=[],colors=[]
function pt(t,r,z){return [cos(t)*r,sin(t)*r,z]}
function quad(a,b,c,d,color){
let col=new T.Color(color).toArray()
for(let p of [a,b,c,a,c,d]){plates.push(...p);colors.push(...col)}}
let N=f?12:16
for(let j=0;j<N;j++){
let t=2*PI*j/N,k=PI/N
if(!f){
for(let side of [-1,1]){
let a=t+side*k*.35
strut(assembly,pt(a,.899,.76),pt(a,.867,1.21),.025,titanium)
strut(assembly,pt(a,.867,1.21),pt(a,.792,1.65),.014,alloy)}
strut(assembly,pt(t-k*.54,.879,1.18),pt(t+k*.54,.879,1.18),.019,steel)}
function petal(z,Z,r,R,a,b,color){
quad(pt(t-a,r,z),pt(t+a,r,z),pt(t+b,R,Z),pt(t-b,R,Z),color)}
petal(.61,1.38,.857,.791,k*.94,k*.96,j%2?0x756f6c:0x5f5d5a)
petal(1.4,2.045,.797,.709,k*.99,k*.88,j%2?0x514e50:0x69615a)
petal(2.045,2.046,.71,.644,k*.89,k*.93,0xb3a99d)
petal(1.49,1.98,.794,.722,k*.075,k*.04,0xafa49b)
if(!f){
petal(.67,1.56,.89,.823,k*.23,k*.16,0xb9b3a9)
petal(.78,1.39,.895,.844,k*.14,k*.095,0x383436)
petal(.61,.91,.896,.877,k*.35,k*.31,0x736d65)}
}
let g=new T.BufferGeometry
g.setAttribute('position',new T.Float32BufferAttribute(plates,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
let petalsMesh=mesh(g,new T.MeshStandardMaterial({vertexColors:true,metalness:.54,roughness:.39,side:T.DoubleSide}),0,0,0,assembly)
petals.push([petalsMesh,g.attributes.position.array.slice(),Math.sign(X)])
let flame=mesh(new T.CylinderGeometry(.604,.048,4.3,32,24,true),new T.ShaderMaterial({
transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
uniforms:{clock:{value:0},boost:{value:0}},vertexShader:`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 coord;
void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`,fragmentShader:`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 coord;
uniform float clock,boost;
void main(){
#include <logdepthbuf_fragment>
float d=1.-coord.y;
float wave=.5+.5*cos(d*26.-.2*sin(clock*48.));
float flare=.92+.08*cos(d*39.+clock*67.);
float heat=pow(max(.0,1.-d),3.6)*flare;
vec3 col=mix(vec3(1.,.6,.29),vec3(.42,.56,1.),smoothstep(.03,.54,d));
gl_FragColor=vec4(col,heat*(.53+.55*pow(wave,4.))*boost);
}`}),0,0,4.53,assembly)
flame.rotation.x=-PI/2;flames.push(flame)}
let aviator,portrait=false
function cockpitDetails(){
const rig=new T.Group,head=new T.Group
jet.add(rig);rig.add(head)
head.position.set(0,1.228,-5.57)
const shell=mat(variant?0xb8b8af:0x93968e,.17,.43),trim=mat(0x212425,.27,.48),seal=mat(0x0d1011,.08,.69),straps=mat(0x92907b,.08,.87),suit=mat(0x565d42,.015,.94),vest=mat(0x343d32,.05,.88),mask=mat(0x434843,.09,.63),metal=mat(0xb0ae9e,.75,.31),tape=mat(0xdadacf,.22,.34),web=mat(0x787762,.07,.86)
for(let cloth of [web,suit,vest,mask,shell,trim]){
 cloth.onBeforeCompile=s=>{
 s.uniforms.fiber={value:rock}
 s.vertexShader='varying vec3 seamPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nseamPos=position;')
 s.fragmentShader='varying vec3 seamPos;uniform sampler2D fiber;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 thread=vec2(seamPos.z,seamPos.y)+seamPos.x*vec2(.51,.87);
 float grain=texture2D(fiber,thread*6.).r;
 float canvas=texture2D(fiber,thread*1.54).r;
 diffuseColor.rgb*=.628+.51*grain+.37*canvas;`)}}
let lens=mat(0x233a40,.74,.115);lens.envMapIntensity=4.64
lens.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
float glancing=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
vec3 sight=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
outgoingLight+=vec3(.065,.102,.099)*glancing+vec3(.044,.079,.107)*smoothstep(.0,.34,sight.y);
#include <opaque_fragment>`)}
function oval(parent,m,x,y,z,a,b,d){
 let o=mesh(new T.SphereGeometry(1,28,18),m,x,y,z,parent)
 o.scale.set(a,b,d);return o}
function tube(parent,m,r,points,n=16){
 let curve=new T.CatmullRomCurve3(points.map(p=>V(...p)))
 mesh(new T.TubeGeometry(curve,n,r,9,false),m,0,0,0,parent)
 return curve}
function strap(parent,m,width,points){
 let path=new T.CatmullRomCurve3(points.map(p=>V(...p))),pts=[],ix=[]
 for(let j=0;j<=20;j++){
 let p=path.getPoint(j/20)
 for(let side of [-1,1])pts.push(p.x+width*side*.5,p.y,p.z)
 let i=j*2;if(j)ix.push(i-2,i,i-1,i-1,i,i+1)}
 let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ix);g.computeVertexNormals()
 mesh(g,m,0,0,0,parent)}
// Ejection seat, raised headrest and padded side bolsters
oval(rig,seal,0,.722,-5.49,.555,.103,1.29)
box(trim,0,.958,-5.21,.5,.51,.165,rig).rotation.x=.16
box(seal,0,1.224,-5.157,.376,.227,.19,rig).rotation.x=.12
oval(rig,trim,0,1.224,-5.244,.183,.115,.049)
box(vest,0,1.34,-5.144,.323,.027,.146,rig)
box(metal,0,1.23,-5.055,.16,.045,.006,rig)
for(let s of [-1,1]){
 let x=s*.21
 box(vest,s*.179,.978,-5.303,.083,.18,.086,rig)
 tube(rig,web,.023,[[s*.181,.936,-5.315],[s*.193,1.029,-5.375],[s*.214,1.028,-5.448]])
 tube(rig,seal,.012,[[s*.145,1.17,-5.238],[s*.185,1.113,-5.273],[s*.21,1.076,-5.352]])
 tube(rig,seal,.018,[[x,1.187,-5.214],[s*.236,1.062,-5.257],[s*.26,.994,-5.301],[s*.26,.837,-5.325]])
 for(let j=0;j<6;j++)box(metal,s*.253,1.047-j*.045,-5.194,.008,.01,.01,rig)
 strut(rig,[x,.78,-5.33],[x,1.285,-5.12],.022,graphite)
 box(trim,x,1.138,-5.23,.072,.105,.14,rig)
 oval(rig,metal,x*1.18,1.14,-5.25,.009,.021,.021)
 for(let i=0;i<3;i++)box(graphite,x,1.18+i*.038,-5.14,.014,.018,.106,rig)
}
oval(rig,suit,0,.852,-5.49,.262,.247,.16).rotation.x=.18
oval(rig,vest,0,.926,-5.531,.232,.162,.166)
oval(rig,seal,0,1.047,-5.531,.127,.104,.112)
for(let s of [-1,1]){
 let X=s*.216
 oval(rig,suit,X,.928,-5.486,.109,.118,.122)
 for(let i=0;i<4;i++){
 let o=oval(rig,suit,s*(.238+.004*i),.893-.014*i,-5.572-i*.018,.087,.076,.046)
 o.rotation.x=.41+.19*i}
 tube(rig,vest,.004,[[s*.315,.941,-5.532],[s*.332,.898,-5.536],[s*.335,.851,-5.606],[s*.314,.824,-5.717]])
 box(trim,s*.322,.95,-5.483,.015,.057,.088,rig)
 for(let i=0;i<7;i++)box(i%2?tape:variant?navy:mat(0x823834),s*.333,.931+.006*i,-5.485,.002,.006,.075,rig)
 box(navy,s*.335,.961,-5.47,.002,.024,.039,rig)
 oval(rig,suit,s*.26,.858,-5.57,.086,.103,.178).rotation.x=-.44
 oval(rig,suit,s*.252,.824,-5.817,.074,.069,.196).rotation.y=s*.43
 oval(rig,vest,s*.163,.865,-5.99,.061,.061,.095)
 for(let j=0;j<4;j++)oval(rig,mask,s*.143,.833+j*.019,-6.043,.045,.013,.021)
 
 
 tube(rig,vest,.052,[[s*.171,.826,-5.67],[s*.169,.978,-5.616],[s*.148,1.041,-5.527],[s*.12,1.028,-5.37]])
 let belt=[[s*.143,1.053,-5.208],[s*.141,1.066,-5.405],[s*.145,1.06,-5.569],[s*.149,.981,-5.672],[s*.114,.808,-5.717]]
 strap(rig,web,.061,belt)
 for(let q of [-1,1])tube(rig,straps,.002,belt.map(([x,y,z])=>[x+q*.024,y+.001,z-.001]))
 box(metal,s*.143,.958,-5.684,.061,.047,.012,rig).rotation.x=-.28
 box(vest,s*.143,.958,-5.692,.046,.026,.008,rig)
 box(straps,s*.143,.959,-5.697,.039,.012,.005,rig)
}
// Smooth helmet shell and gasket, cut around the wraparound visor
oval(head,seal,0,-.023,.003,.14,.154,.16)
oval(head,shell,0,.024,.016,.151,.159,.175)
for(let s of [-1,1]){
 let arc=[]
 for(let j=0;j<=24;j++){let a=-1.14+j*.091;arc.push([s*.046,.024+.153*cos(a),.016+.169*sin(a)])}
 tube(head,tape,.006,arc,26)
 oval(head,trim,s*.137,-.014,.021,.023,.093,.095)
 oval(head,shell,s*.145,-.011,.021,.021,.082,.085)
 oval(head,graphite,s*.166,.019,-.036,.008,.021,.021)
 oval(head,metal,s*.173,.019,-.036,.004,.009,.009)
 box(trim,s*.154,-.04,-.022,.017,.024,.056,head)
 for(let z of [-.034,-.012])oval(head,metal,s*.164,-.04,z,.003,.004,.004)
 tube(head,trim,.009,[[s*.143,-.053,-.034],[s*.11,-.066,-.127],[s*.066,-.077,-.179]])
 tube(head,web,.007,[[s*.15,-.061,-.018],[s*.113,-.102,-.092],[s*.047,-.131,-.152]])
}
function shield(u,v){
 let a=u*1.365,lower=-.046+.026*Math.exp(-u*u*32)+.036*u*u
 return [(.156+.009*sin(PI*v))*sin(a),mix(lower,.093-.048*u*u,v),-.016-(.184+.013*sin(PI*v))*cos(a)]}
let pts=[],ids=[]
for(let i=0;i<=16;i++)for(let j=0;j<=40;j++){
 pts.push(...shield(j/20-1,i/16));let k=i*41+j
 if(i&&j)ids.push(k-42,k-1,k-41,k-41,k-1,k)}
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ids);g.computeVertexNormals();mesh(g,lens,0,0,0,head)
for(let v of [0,1])tube(head,seal,v?.009:.004,Array.from({length:29},(_,i)=>shield(i/14-1,v)),32)
oval(head,seal,0,-.079,-.144,.093,.087,.071)
oval(head,mask,0,-.078,-.16,.082,.079,.071)
oval(head,mask,0,-.044,-.186,.045,.049,.046)
for(let s of [-1,1]){
 oval(head,graphite,s*.071,-.092,-.182,.017,.025,.025)
 oval(head,metal,s*.082,-.092,-.182,.008,.015,.015)}
oval(head,seal,0,-.104,-.219,.04,.036,.018)
for(let i=-2;i<=2;i++)box(mask,0,-.104+i*.008,-.237,.048,.004,.003,head)
tube(head,trim,.012,[[-.145,-.038,.062],[-.157,-.119,.041],[-.132,-.172,.099],[-.089,-.233,.133]])
let hose=tube(head,mask,.023,[[0,-.136,-.193],[.015,-.185,-.236],[.053,-.28,-.254],[.077,-.356,-.179],[.1,-.4,-.092]],36)
for(let i=0;i<31;i++){
 let t=(i+.5)/31,p=hose.getPointAt(t)
 let ring=mesh(new T.TorusGeometry(.0235,.0041,6,16),i<3?graphite:trim,p.x,p.y,p.z,head)
 ring.quaternion.setFromUnitVectors(V(0,0,1),hose.getTangentAt(t))}
// Glare shield and windscreen framing
oval(rig,trim,0,.784,-6.428,.451,.189,.46)
box(seal,0,.922,-6.28,.315,.074,.285,rig)
for(let s of [-1,1]){
 strut(rig,[s*.132,.94,-6.275],[s*.165,1.115,-6.33],.012,graphite)
 tube(rig,trim,.026,[[-7.78,.215,.595],[-7.42,.398,.666],[-6.42,.597,.712],[-5.38,.641,.769],[-4.48,.592,.78],[-3.41,.534,.677]].map(([z,x,y])=>[s*x,y,z]),36)}
let combiner=mat(0x79bcb0,.31,.135);combiner.transparent=true;combiner.opacity=.27;combiner.depthWrite=false
box(combiner,0,1.029,-6.302,.304,.177,.006,rig).rotation.x=-.29
for(let [z,w,h] of [[-6.64,.571,.742],[-4.39,.606,.856]]){
 let arc=[]
 for(let i=0;i<=32;i++){let t=PI*i/32;arc.push([w*cos(t),.565+h*sin(t),z+.105*sin(t)])}
 tube(rig,accent,.026,arc,40)
 tube(rig,seal,.015,arc.map(([x,y,z])=>[x,y,z+.026]),40)}
// Consolidate the fixed equipment by material, keeping head movement independent.
for(let group of [rig,head]){
 let batches=new Map
 for(let o of group.children)if(o.isMesh&&!o.material.transparent){
 if(!batches.has(o.material))batches.set(o.material,[])
 batches.get(o.material).push(o)}
 for(let [m,parts] of batches){
 if(parts.length<2)continue
 let pos=[],norm=[],indices=[]
 for(let part of parts){
 part.updateMatrix();let geo=part.geometry.applyMatrix4(part.matrix),start=pos.length/3
 for(let a of geo.attributes.position.array)pos.push(a)
 for(let a of geo.attributes.normal.array)norm.push(a)
 for(let a of geo.index.array)indices.push(start+a)
 group.remove(part);geo.dispose()}
 let geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('normal',new T.Float32BufferAttribute(norm,3));geom.setIndex(indices)
 mesh(geom,m,0,0,0,group)}}
aviator={rig,head}
}

glass.transparent=true;glass.opacity=.49;glass.color.setHex(0x38494b);glass.envMapIntensity=2.78;glass.depthWrite=false;glass.side=T.FrontSide
const lights=[],vapors=[]
function equipment(s,f,span){
if(!f){let tx=3.08
let pylon=foil(accent,[[s*(tx-.068),-.96],[s*(tx+.068),-.96],[s*(tx+.097),2.77],[s*(tx-.097),2.77]],.53);pylon.position.y=-.57
let tank=body(paint,s*tx,-.88,[[-2.73,.012,.012],[-2.58,.151,.151],[-2.25,.263,.263],[-1.45,.374,.374],[-.61,.412,.412],[1.18,.41,.41],[2.23,.375,.375],[3.41,.246,.246],[4.16,.098,.098],[4.45,.026,.026]])
for(let [z,r] of [[-1.44,.377],[1.2,.414],[2.24,.378]])body(accent,s*tx,-.88,[[z,r,r],[z+.047,r,r]])
for(let k of [-1,1]){
let keel=foil(accent,[[tx*s,3.14],[tx*s+k*.49,3.79],[tx*s+k*.44,4.21],[tx*s,4.02]],.02)
keel.position.y=-.89}}
for(let k of [1,2,3]){
let tip=s*(span-.15*k)
strut(jet,[tip,.03,f?3:3.54],[tip,.026,f?3.38:3.94],.012,black)}
let color=s===1?0x33ff96:0xff3333
let marker=mesh(new T.SphereGeometry(.066,14,8),new T.MeshBasicMaterial({color}),s*span,.077,2.14)
lights.push(marker)
let strobe=mesh(new T.SphereGeometry(.067,14,8),new T.MeshBasicMaterial({color:0xfffffa}),s*span,.06,2.33)
strobe.userData.pulse=true;lights.push(strobe)
let cv=document.createElement('canvas');cv.width=768;cv.height=168
let c=cv.getContext('2d');c.fillStyle='#263440';c.font='bold 85px Arial';c.textAlign='center'
c.fillText(f?'NAVY':'USAF',384,91);c.font='bold 27px Menlo';c.fillText(f?'F/A-18C     164203':'F-15C     86-015',384,135)
let marking=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,side:T.DoubleSide,depthWrite:false})
let placard=mesh(new T.PlaneGeometry(1.9,.44),marking,s*1.733,.04,-.48)
placard.rotation.y=s*PI/2
placard.position.x=s*(f?1.831:2.13)
let rail=body(accent,s*1.1,.663,[[-4.06,.015,.04],[-3.88,.055,.047],[-2.59,.061,.069],[-2.42,.011,.012]])
if(s<0)return;let vane=foil(steel,[[0,-.39],[.32,-.21],[.28,.19],[0,.24]],.035);vane.rotation.z=PI/2;vane.position.set(.02,.846,-1.14)
}
function addVapour(s){
let g=new T.BufferGeometry,xyz=new T.BufferAttribute(new Float32Array(42*6),3),uv=[],idx=[]
for(let i=0;i<42;i++){uv.push(0,i/41,1,i/41);let k=i*2;if(i)idx.push(k-2,k-1,k,k,k-1,k+1)}
g.setAttribute('position',xyz);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
let m=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{alpha:{value:0}},vertexShader:`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 st;
void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`,fragmentShader:`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 st;uniform float alpha;
void main(){
#include <logdepthbuf_fragment>
gl_FragColor=vec4(.935,.966,1.,alpha*pow(1.-st.y,1.7)*pow(max(0.,sin(st.x*3.14159)),1.4));
}`})
let mesh=new T.Mesh(g,m);mesh.frustumCulled=false;scene.add(mesh)
vapors.push({s,mesh,xyz,list:[]})}
addVapour(-1);addVapour(1)
function updateDetails(dt){
let {rig,head}=aviator
if(!paused&&!dead){
 let live=cam===1&&!ready
 let shock=grounded?min(speed/65,1)*.64:buffet*1.1
 let targetX=live?clamp(-bankRate*2.6-pedal*3.3+sin(simTime*1.47)*.39,-8,8):0
 let targetY=live?clamp(2.18*(load-1)+1.11*sin(simTime*1.89)+shock*sin(simTime*45)+rumble*4*sin(simTime*31),-8,16):0
 eyeShift.x=mix(eyeShift.x,targetX,1-Math.exp(-dt*9))
 eyeShift.y=mix(eyeShift.y,targetY,1-Math.exp(-dt*13))
}
rig.visible=cam===0
if(!paused&&!dead){
 let scan=.31*sin(simTime*.82)*Math.pow(max(0,sin(simTime*.37)),3)
 let turn=clamp(.53*sin(roll)+bankRate*.19+scan,-.85,.85)
 let blend=1-Math.exp(-dt*5.7)
 head.rotation.y=mix(head.rotation.y,turn,blend)
 head.rotation.x=mix(head.rotation.x,-.049+.03*sin(simTime*1.84)-.097*max(0,cos(simTime*.68))**13-.034*clamp(load-1,-1,4),blend)
 head.rotation.z=mix(head.rotation.z,-.14*sin(roll),blend)
 head.position.y=1.228+.003*sin(simTime*2.05)-clamp(load-1,0,6)*.003
}
for(let o of lights)if(o.userData.pulse)o.visible=simTime%1.18<.052||abs(simTime%1.18-.15)<.027
for(let v of vapors){
let strength=grounded||ready||dead?0:clamp((abs(load)-2.35)*.105+max(0,alpha-.135)*1.9,0,.65)
let p=V((variant?6.12:6.49)*v.s,.06,variant?2.8:3.64).applyQuaternion(jet.quaternion).add(pos)
if(!v.list.length||p.distanceTo(v.list[0])>80)v.list=Array.from({length:42},()=>p.clone())
if(!paused&&v.list[0].distanceTo(p)>.45){v.list.unshift(p);v.list.pop()}
let a=v.mesh.material.uniforms.alpha
a.value=mix(a.value,strength,clamp(dt*5,0,1));v.mesh.visible=a.value>.009&&cam===0
if(!v.mesh.visible)continue
for(let j=0;j<42;j++){
let pt=v.list[j],side=V(.52,.79,0).applyQuaternion(attitude).multiplyScalar(.11+.028*j)
v.xyz.setXYZ(2*j,pt.x-side.x,pt.y-side.y-j*.027,pt.z-side.z)
v.xyz.setXYZ(2*j+1,pt.x+side.x,pt.y+side.y-j*.027,pt.z+side.z)}
v.xyz.needsUpdate=true}}
let follow=null,formation=false,clean=false,zoomFactor=1,brakeDoor=null
$('hud').onwheel=e=>{
if(cam||navOpen)return
e.preventDefault();zoomFactor=clamp(zoomFactor*Math.exp(e.deltaY*.001),.69,2.9)}
let historyFrames=[],review=null,mount=0,flyStation=null
function snapshot(){
 return {p:pos.clone(),q:attitude.clone(),w:wind.clone(),driveMode,jetOverride,data:[simTime,speed,spool,alpha,pitch,roll,yaw,load,bankRate,airBrake,extension,agl,power,pedal,fuel,stickPitch,stickRoll,liftRate,beat,strokeMix,sweepBack,jetFire],grounded,gearDown}
}
function recordFlight(){
 if(dead||historyFrames.length&&simTime-historyFrames.at(-1).data[0]<.039)return
 historyFrames.push(snapshot())
 if(historyFrames.length>501)historyFrames.shift()
}
function pose(a,b=a,t=0){
 driveMode=a.driveMode;jetOverride=a.jetOverride;wind.lerpVectors(a.w,b.w,t);pos.lerpVectors(a.p,b.p,t);attitude.slerpQuaternions(a.q,b.q,t)
 ;[simTime,speed,spool,alpha,pitch,roll,yaw,load,bankRate,airBrake,extension,agl,power,pedal,fuel,stickPitch,stickRoll,liftRate,beat,strokeMix,sweepBack,jetFire]=a.data.map((x,i)=>{
 let delta=b.data[i]-x
 if(i===5||i===6)delta=Math.atan2(sin(delta),cos(delta))
 return x+t*delta})
 grounded=a.grounded;gearDown=a.gearDown
}
function playback(dt){
 if(!review)return
 let a=historyFrames
 if(!paused&&!menuOpen)review.cursor+=dt*25
 if(review.cursor>=a.length-1){endReview();return}
 let j=floor(review.cursor)
 pose(a[j],a[j+1],review.cursor-j)
}
function endReview(){
 if(!review)return
 paused=review.paused;review=null;follow=flyStation=null;keys={}
}
function reviewLabel(){
 ctx.save();ctx.fillStyle='#fff';ctx.shadowColor='#001121';ctx.shadowBlur=4
 ctx.font='bold 13px Menlo';ctx.fillText('REPLAY    −'+((historyFrames.length-1-review.cursor)/25).toFixed(1)+' s     4  RETURN',23,40)
 ctx.fillStyle='#ffcb70';ctx.fillRect(24,49,220*review.cursor/(historyFrames.length-1),2);ctx.restore()
}
function remoteCamera(){
 if(mount===7){
 if(!flyStation||flyStation.distanceTo(pos)>570){
 flyStation=pos.clone().add(V(62,9,-420).applyQuaternion(attitude))
 flyStation.y=max(flyStation.y,15+surface(flyStation.x,flyStation.z))}
 camera.position.copy(flyStation);camera.up.set(0,1,0);camera.lookAt(pos);return}
 let tail=mount===5,eye=tail?V(0,3.94,7.9):V(variant?5.96:6.85,1.12,3.3)
 let aim=tail?V(0,.2,-7):V(0,.46,-2.7)
 camera.position.copy(eye.applyQuaternion(jet.quaternion)).add(pos)
 camera.up.copy(V(0,1,0).applyQuaternion(jet.quaternion))
 camera.lookAt(aim.applyQuaternion(jet.quaternion).add(pos))
 camera.rotateY(look);camera.rotateX(-tilt)
}

function setFormation(){mount=0;
portrait=false;formation=!formation;cam=0;look=tilt=0;zoomFactor=1
$('cam').textContent=formation?'WING · O':'CHASE · C'}
function airframeControls(f){
if(f){brakeDoor=null;return}
let hinge=new T.Group;hinge.position.set(0,1.01,-1.76);jet.add(hinge)
let g=new T.Shape()
g.moveTo(-.7,0);g.lineTo(.7,0);g.lineTo(.79,-1.45);g.lineTo(.49,-2.14);g.lineTo(-.49,-2.14);g.lineTo(-.79,-1.45);g.closePath()
let pad=new T.ExtrudeGeometry(g,{depth:.048,bevelEnabled:false})
pad.rotateX(-PI/2)
mesh(pad,accent,0,0,0,hinge)
for(let a of [-1,1])box(steel,a*.45,-.036,1,.055,.065,1.78,hinge)
brakeDoor=hinge}
function formationView(rot){
if(portrait){
 let center=V(0,variant===2?.50:1.078,-5.563*jet.scale.z).applyQuaternion(jet.quaternion).add(pos)
 let offset=(variant===2?V(6.25,.53,-2.5):V(2.87,.519,-1.45)).multiplyScalar(zoomFactor).applyEuler(new T.Euler(tilt,look,0,'YXZ')).applyQuaternion(jet.quaternion)
 camera.position.copy(center).add(offset)
 camera.position.y=max(camera.position.y,1.3+max(0,surface(camera.position.x,camera.position.z)))
 camera.up.copy(V(0,1,0).applyQuaternion(jet.quaternion))
 camera.lookAt(center);return}
let off=(variant===2?V(-39,10,-31):V(39.5,16.4,14.2)).multiplyScalar(zoomFactor).applyEuler(new T.Euler(tilt+(variant===2?0:grounded?0:.323),look-(variant===2?0:grounded?0:.134),0,'YXZ')).applyEuler(rot)
camera.position.copy(pos).add(off)
camera.position.y=max(camera.position.y,2+max(0,surface(camera.position.x,camera.position.z)))
camera.up.copy(V(0,1,0).applyEuler(rot))
camera.lookAt(pos.clone().add(V(0,variant===2?1.65:.35,variant===2?0:-1.55).applyEuler(rot)))}
function finDetails(fin,s,f){
for(let side of [-1,1]){
let outer=side===1,y=outer?-.045:.134
let cv=document.createElement('canvas');cv.width=512;cv.height=768
let c=cv.getContext('2d'),ink=f?'#d4d9df':'#262f38'
c.fillStyle=ink;c.textAlign='center'
c.font='bold 192px Arial';c.fillText(f?'NF':'LN',256,317)
c.font='bold 60px Menlo';c.fillText(f?'VFA  94':'AF  015',256,395)
c.font='bold 29px Menlo';c.fillText(f?'164203':'86   48 FW',256,450)
c.fillStyle='#131b26';c.fillRect(84,535,344,47)
c.fillStyle=evening?'#a1ffd7':'#cac597';c.fillRect(91,543,330,30)
for(let i=120;i<405;i+=48){c.fillStyle='#445054';c.fillRect(i,543,4,30)}
let tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
let o=mesh(new T.PlaneGeometry(1.33,2.21),new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,depthWrite:false}),s*(f?1.72:1.92),y,f?4.95:5.03,fin)
o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,-s*side),V(s,0,0),V(0,-side,0)))
let point=(x,z)=>[s*x,y,z]
let h=f?2.78:3.11
line([point(.65,6.52),point(.65,5.74),point(h,5.69),point(h,f?6.12:6.28)],0x151a20,fin)
for(let x of [.8,1.42,2.14,h-.12])strut(fin,point(x,5.72),point(x+.096,5.72),.022,steel)
line([point(1,3.24),point(1,5.69)],f?0x465265:0x3c4754,fin)
}}
const persistentMats=new Set([paint,dark,edge,black,steel,glass,rubber,alloy,accent,titanium,graphite,navy,gold,boots])
let panelMap,flightGlass=new T.Group,vanes=[],liftRate=0,beat=0,liftCommand=false,feet=[]
function desertWing(){
 $('jet').textContent='ATREIDES ⌄'
 jet.scale.setScalar(1);brakeDoor=null;flightGlass=new T.Group;scene.add(flightGlass)
 jet.remove(wheels);feet=[]
 const armor=mat(0x888679,.49,.47),edgePlate=mat(0xaaa693,.58,.39),belly=mat(0x514f46,.47,.52),iron=mat(0x292923,.63,.38),rim=mat(0x626057,.68,.38),rub=mat(0x141611,.15,.71),tint=mat(0x111b20,.72,.13)
 tint.transparent=true;tint.depthWrite=false;tint.envMapIntensity=1.45
 for(let m of [armor,belly,edgePlate,rim])m.onBeforeCompile=paint.onBeforeCompile
 const light=new T.MeshBasicMaterial({color:0xffeacc})
 function patch(parent,m,...corners){
  let g=new T.BufferGeometry(),p=[]
  for(let i=2;i<corners.length;i++)p.push(...corners[0],...corners[i-1],...corners[i])
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals()
  return mesh(g,m,0,0,0,parent)
 }
 function hoop(parent,m,corners,r){
  for(let i=0;i<corners.length;i++)strut(parent,corners[i],corners[(i+1)%corners.length],r,m)
 }
 // Hard chines run from the brow to the gearbox and then taper into the tail boom.
 function section(z,w,top,belt,base){
  let half=[[0,top,z],[.59*w,top-.11*w,z],[w,belt,z],[.94*w,base+(belt-base)*.34,z],[.59*w,base,z]]
  return [...half,...half.slice(1).reverse().map(([a,b,c])=>[-a,b,c])]
 }
 function shell(rows){
  let prev
  for(let row of rows){
   let pts=section(...row)
   if(prev)for(let i=0;i<9;i++){
    let j=(i+1)%9
    patch(jet,i>=3&&i<=5?belly:armor,prev[i],prev[j],pts[j],pts[i])
   }
   prev=pts
  }
  patch(jet,belly,...prev)
 }
 shell([[-3.22,1.71,1.67,.52,-1.22],[-2.04,1.86,1.78,.56,-1.26],[.45,1.79,1.73,.49,-1.18],[1.85,1.54,1.51,.37,-.98],[2.75,1.13,.98,.26,-.53],[3.23,.88,.79,.3,-.34],[7.65,.58,.69,.37,.04],[10.61,.42,.61,.39,.19],[11.54,.34,.57,.39,.28]])
 for(let z of [-3.2,-2.04,.45,1.85,2.75,3.23,7.65]) {
  let row=z===-3.2?[1.71,1.67,.52,-1.22]:z===-2.04?[1.86,1.78,.56,-1.26]:z===.45?[1.79,1.73,.49,-1.18]:z===1.85?[1.54,1.51,.37,-.98]:z===2.75?[1.13,.98,.26,-.53]:z===3.23?[.88,.79,.3,-.34]:[.58,.69,.37,.04]
  hoop(jet,rim,section(z,...row),.021)
 }
 cockpitDetails();aviator.rig.position.y=-.72
 box(iron,0,-.79,-4.83,2.03,.33,3.59)
 box(rub,0,.04,-3.29,2.42,2.21,.13)
 // Fixed to the same frame as the windshield. Local +Z faces the pilot.
 const dash=new T.Group
 flightGlass.add(dash);dash.position.set(0,-.004,-6.84);dash.rotation.x=-.46
 const casing=mat(0x393830,.43,.45),gasket=mat(0x141716,.22,.66)
 box(casing,0,-.245,-.09,1.89,.53,.18,dash)
 box(gasket,0,.018,-.093,1.96,.042,.22,dash)
 box(casing,0,-.026,-.043,.68,.367,.114,dash)
 box(gasket,0,0,.018,.633,.241,.029,dash)
 box(iron,0,.137,.001,.685,.021,.124,dash)
 let face=document.createElement('canvas');face.width=1056;face.height=384
 panelMap=new T.CanvasTexture(face);panelMap.colorSpace=T.SRGBColorSpace;panelMap.anisotropy=4
 mesh(new T.PlaneGeometry(.594,.216),new T.MeshBasicMaterial({map:panelMap,toneMapped:false}),0,0,.034,dash)
 const lamp=new T.MeshBasicMaterial({color:0xffae48})
 dash.userData.lamps=[]
 for(let side of [-1,1]){
  for(let y of [-.108,.108]){
   let screw=mesh(new T.CylinderGeometry(.009,.009,.009,12),rim,side*.326,y,.017,dash)
   screw.rotation.x=PI/2
   box(rub,side*.326,y,.022,.012,.002,.002,dash).rotation.z=side*.51
  }
  box(iron,side*.535,-.055,.007,.343,.131,.039,dash)
  for(let i=0;i<7;i++){
   let x=side*(.412+.041*i)
   box(gasket,x,-.056,.029,.033,.094,.015,dash)
   box(rim,x,-.071,.045,.024,.036,.028,dash).rotation.x=.24
   dash.userData.lamps.push(mesh(new T.BoxGeometry(.022,.009,.004),lamp,x,-.025,.038,dash))
  }
 }

 flightGlass.userData.console=dash
 // The intake follows the deck pitch. Keep the full louvre stack above the ridge.
 let grille=new T.Group;jet.add(grille)
 grille.position.set(0,1.746,-.43);grille.rotation.x=.021
 box(belly,0,-.079,0,1.015,.276,2.36,grille)
 box(rub,0,.071,0,.939,.035,2.255,grille)
 for(let i=0;i<9;i++)box(rim,0,.136,-.98+i*.245,.897,.058,.163,grille).rotation.x=-.28
 for(let side of [-1,1]){
  box(armor,side*.488,.068,0,.086,.197,2.396,grille)
  box(armor,0,.078,side*1.145,.902,.166,.097,grille)
 }
 for(let i=0;i<3;i++)box(rim,0,.777-.03*i,3.86+1.02*i,.64,.117,.92).rotation.x=.026
 for(let s of [-1,1]){
  turbine(s*1.188,true)
  let P=(x,y,z)=>[s*x,y,z]
  let brow=P(.52,.47,-8.33),chin=P(.44,-.54,-7.85),roof=P(.97,1.13,-5.31),crest=P(.73,1.45,-4.21),aft=P(1.62,.57,-4.06),low=P(1.51,-.49,-4.97),jaw=P(1.04,-.73,-6.89),corner=P(.78,.41,-8.16)
  let mid=P(0,.51,-8.33),base=P(0,-.59,-7.85),top=P(0,1.31,-5.31),back=P(0,1.56,-4.21)
  function pane(...v){patch(flightGlass,tint,...v);hoop(flightGlass,belly,v,.038)}
  strut(flightGlass,P(.84,.015,-6.9),jaw,.049,iron)
  strut(flightGlass,P(.84,.015,-6.9),P(.84,-.79,-6.25),.046,rim)
  patch(flightGlass,casing,P(.91,.012,-6.93),P(.91,-.45,-6.64),P(.85,-.82,-6.31),jaw)
  pane(mid,brow,chin,base);pane(brow,corner,jaw,chin)
  pane(corner,aft,low,jaw);pane(mid,top,roof,brow);pane(top,back,crest,roof)
  patch(flightGlass,armor,brow,roof,crest,aft,corner)
  let row=section(-3.22,1.71,1.67,.52,-1.22),[a,b,c,d,e]=s>0?row:[row[0],row[8],row[7],row[6],row[5]]
  patch(flightGlass,armor,back,a,b,crest);patch(flightGlass,armor,crest,b,c,aft)
  patch(flightGlass,armor,aft,c,d,low);patch(flightGlass,armor,low,d,e,P(.86,-1.17,-5.47),jaw)
  patch(flightGlass,belly,chin,jaw,P(.86,-1.17,-5.47),P(.55,-.94,-7.42))
  patch(flightGlass,belly,base,chin,P(.55,-.94,-7.42),P(.86,-1.17,-5.47),e,P(0,-1.22,-3.22))
  strut(flightGlass,chin,P(.55,-.94,-7.42),.079,rim)
  // Inset side access hatch and split crest on the cheek armor.
  let badge=mat(0xbca375,.4,.42)
  function cheek(z,y){
   let u=(z+4.97)/1.75
   return P(1.56+.13*u+.125*(y+.49),y,z)
  }
  for(let d of [-1,1]){
   let at=(u,y)=>cheek(-3.98+d*u,y)
   patch(jet,badge,at(0,-.37),at(.43,-.021),at(.29,-.22),at(.025,-.49))
   patch(jet,badge,at(.011,-.52),at(.19,-.386),at(.012,-.625))
  }
  for(let i=0;i<3;i++)box(iron,s*1.13,-.76,-5.35+i*.24,.13,.078,.145)
  // Nested louvres, seam rails and an articulated sensor pack under the chin.
  for(let j=0;j<2;j++){
   let z=1.01,y=.09-j*.39
   box(iron,s*1.705,y,z,.23,.365,.93).rotation.y=-s*.16
   for(let n=0;n<7;n++)box(rim,s*(1.886-.019*n),y,z-.37+n*.123,.038,.304,.027)
  }
  strut(jet,P(1.07,.18,2.67),P(.37,.39,11.51),.048,rim)
  box(rim,s*.29,.396,10.84,.34,.336,1.76)
  strut(jet,P(.29,.4,11.44),P(.29,.4,11.87),.106,iron)
  for(let j=0;j<2;j++){
   let x=.41+j*.29
   strut(jet,P(x,-1.09,-4.67),P(x,-1.09,-6.52),.152,iron)
   for(let k=0;k<6;k++)strut(jet,P(x,-1.09,-5.33-k*.18),P(x,-1.09,-5.41-k*.18),.166,rim)
   strut(jet,P(x,-1.09,-6.51),P(x,-1.09,-6.58),.107,j?light:glass)
  }
  for(let fore of [false,true]){
   let root=new T.Group;jet.add(root);root.position.set(s*(fore?.89:1.12),-.80,fore?-4.77:.66)
   let dir=fore?-1:1,ankle=P(1.04,-1.34,dir*.76),knee=P(.89,-.43,-dir*.15)
   strut(root,[0,0,0],knee,.174,belly);strut(root,knee,ankle,.108,rim)
   strut(root,[0,0,dir*.36],ankle,.073,iron)
   strut(root,P(.33,-.41,dir*.44),ankle,.049,alloy)
   strut(root,P(.71,-.43,-dir*.15),P(1.06,-.43,-dir*.15),.163,iron)
   let pad=new T.Group;root.add(pad);pad.position.fromArray(ankle)
   box(iron,0,-.053,0,.44,.15,1.23,pad)
   box(belly,0,.036,-.63,.43,.125,.34,pad).rotation.x=.53
   box(rub,0,-.142,0,.42,.076,1.09,pad)
   feet.push({root,pad,dir,s})
  }
  for(let i=0;i<4;i++){
   let upper=i<2,aftRow=i%2,x=upper?1.48:1.81,y=upper?1.19:-.041,z=(upper?-2.28:-2.51)+aftRow*1.85
   let normal=V(s,upper?.59:-.04,0).normalize()
   for(let [r,t,m] of [[.74,-.15,belly],[.65,.02,rim],[.535,.109,iron],[.419,.17,edgePlate]]){
    let hub=mesh(new T.CylinderGeometry(r,r,.197,32),m,s*x+normal.x*t,y+normal.y*t,z)
    hub.quaternion.setFromUnitVectors(V(0,1,0),normal)
   }
   // The slide stays on the socket axis in plan. Only the bearing and spar turn.
   const socket=V(s*x+normal.x*.21,y+normal.y*.21,z)
   let pivot=new T.Group;jet.add(pivot);pivot.position.copy(socket)
   const sleeve=new T.Group;jet.add(sleeve);sleeve.position.copy(socket)
   const piston=mesh(new T.CylinderGeometry(.187,.187,1,24),edgePlate,0,0,0,sleeve)
   piston.rotation.z=-s*PI/2
   strut(sleeve,P(-.081,0,0),P(.143,0,0),.296,iron)
   strut(sleeve,P(.092,0,0),P(.177,0,0),.263,rim)
   mesh(new T.SphereGeometry(.257,24,14),belly,0,0,0,pivot)
   mesh(new T.CylinderGeometry(.151,.151,.481,24),rim,0,0,0,pivot)
   let span=16.63-(i%2)*.42
   let spar=(a,b,r,m)=>strut(pivot,P(...a),P(...b),r,m)
   spar([0,0,0],[1.37,0,0],.203,iron)
   spar([.35,0,0],[.88,0,0],.227,rim)
   for(let u of [1.15,3.84]){
    let hub=mesh(new T.CylinderGeometry(.29,.29,.27,20),belly,u*s,0,0,pivot)
    mesh(new T.CylinderGeometry(.19,.19,.298,20),rim,u*s,0,0,pivot)
   }
   for(let side of [-1,1])spar([1.23,0,side*.135],[3.84,0,side*.134],.091,rim)
   let attach=o=>{pivot.add(o);return o}
   attach(wing(s,[[1.1,-.26,.26,0,.114],[2.61,-.35,.32,0,.12],[3.86,-.23,.24,0,.09]],armor))
   let stations=[[3.77,-.25,.23,0,.086],[5.8,-.616,.42,.022,.098],[12.6,-.557,.367,.086,.073],[span-.39,-.352,.266,.032,.045],[span,-.21,.14,.02,.032]]
   attach(wing(s,stations,armor))
   attach(wing(s,stations.map(([x,l,r,y,h])=>[x,l-.025,l+.068,y,h*.69]),belly))
   // Recessed blade panels and narrow edge rails.
   let segments=[6.06,8.21,10.37,12.53,14.46,span-.61]
   function skin(u,f){
    let k=stations.findIndex(v=>v[0]>=u),a=stations[k-1],b=stations[k],t=(u-a[0])/(b[0]-a[0])
    let y=mix(a[3],b[3],t)+2*sqrt(f*(1-f))*mix(a[4],b[4],t)*(1.3-f)+.04*sin(f*PI)
    return P(u,y+.007,mix(mix(a[1],b[1],t),mix(a[2],b[2],t),f))
   }
   for(let j=1;j<segments.length;j++){
    let a=segments[j-1]+.047,b=segments[j]-.047
    line([[a,.21],[b-.08,.21],[b,.34],[b,.53],[b,.81],[a,.81],[a,.54],[a,.21]].map(([x,f])=>skin(x,f)),0x393932,pivot)
   }
   vanes.push({pivot,s,i,span,sleeve,piston})
  }
 }
 jet.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=o.receiveShadow=true})
}
function beatWings(){
 flightGlass.position.copy(pos);flightGlass.quaternion.copy(jet.quaternion);flightGlass.visible=cam!==2
 for(let o of flightGlass.children)if(o.material?.transparent)o.material.opacity=cam===1?.105:.79
 let cruise=clamp(speed/168,0,1),flight=clamp((agl-2.4)/10,0,1)
 for(let {root,pad,dir,s} of feet){
  let fold=1-extension*extension*(3-2*extension)
  root.rotation.set(dir*fold*1.88,0,-s*fold*.55)
  root.position.y=-.8+.19*fold
  root.position.x=s*((dir<0?.89:1.12)-.33*fold)
  pad.quaternion.copy(root.quaternion).invert()
 }
 for(let vane of vanes)positionBlade(vane,cruise,flight)
}
function positionBlade({pivot,s,i,sleeve,piston},cruise,flight){
  let upper=i<2,phase=beat+(i%2)*.46
  let amplitude=dead?0:strokeMix*spool*(.08+.41*flight)*(1-.39*cruise)
  let sweep=(i%2?.194:-.114)+(upper?.08:-.08)+.39*cruise
  // The downstroke of the top pair stops short of the rising lower pair.
  let stroke=amplitude*sin(phase)
  let angle=upper?.375+max(-.186,stroke):.036-min(.036+.048+.37*flight,max(-.146,stroke))
  let fold=sweepBack*sweepBack*(3-2*sweepBack)
  let rest=upper?.095:-.011
  let aft=i%2
  let foldedSweep=aft?1.528:1.442
  let track=(upper?1:-1)*(aft?.018:.054)
  let bank=mix(mix(rest,angle,strokeMix),track,fold)
  let azimuth=mix(mix(aft?.177:-.076,sweep,strokeMix),foldedSweep,fold)
  let travel=.223+fold*(aft?.094:.70)
  piston.scale.y=travel
  piston.position.x=s*travel*.5
  pivot.position.x=sleeve.position.x+s*travel
  pivot.rotation.set(.137*cos(phase)*(upper?1:-1)*strokeMix,-s*azimuth,s*bank,'YZX')
}

function makeJet(){
 scene.remove(flightGlass);jet.add(flightGlass);flightGlass=new T.Group
 vanes=[];lights.length=0;jet.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material?.map&&o.material.map!==haloTexture)o.material.map.dispose();if(o.material&&!persistentMats.has(o.material))o.material.dispose()});jet.clear();flames=[];cores=[];undercarriage();if(variant===2){desertWing();return}let f=variant,span=f?6.15:6.53,e=f?.87:1.13
$('jet').textContent=f?'F/A-18  HORNET ⌄':'F-15  EAGLE ⌄'
body(paint,0,0,[[-8.3,.589,.542,-.102],[-7.4,.735,.68,-.07],[-6.43,.83,.757,-.06],[-5.36,.9,.792,-.014],[-4.2,1,.793],[-2,1.4,.775],[.4,1.62,.731],[3,1.55,.58],[4.7,1.17,.45],[5.69,f?.298:.5,.33],[6.6,.159,.18],[6.77,.02,.05]])
body(accent,0,0,[[-11.43,.014,.014,-.33],[-11,.13,.137,-.31],[-10.35,.275,.28,-.26],[-9.6,.414,.4,-.198],[-8.86,.524,.49,-.145],[-8.29,.591,.544,-.102]])
body(black,0,0,[[-8.32,.595,.547,-.102],[-8.275,.595,.547,-.102]])
let canopy=body(glass,0,.53,[[-7.88,.086,.049],[-7.52,.359,.32],[-6.98,.517,.612],[-6.48,.597,.802],[-5.96,.635,.929],[-5.4,.645,.987],[-4.79,.623,.946],[-4.28,.602,.827],[-3.5,.563,.607],[-2.85,.43,.384]])
cockpitDetails()
if(f){
let tank=body(paint,0,-1.13,[[-3.54,.02,.016],[-3.16,.23,.215],[-2.36,.366,.351],[-1.76,.411,.396],[.73,.412,.394],[1.89,.34,.31],[2.82,.19,.171],[3.33,.061,.055]])
box(accent,0,-.806,.075,.168,.355,3.56)
}
body(paint,0,.545,[[-4.46,.65,.806],[-4.09,.721,.762],[-3.11,.84,.605],[-1.72,.932,.455],[.24,.957,.313],[1.82,.771,.176],[3.12,.443,.105],[3.86,.16,.054]])
for(let s of [-1,1]){
let X=s*e
intake(s,f)
let nacelle=body(paint,X,0,[[-2.54,.79,.632],[-1.4,1.005,.713],[.1,1.05,.744],[1.71,1.01,.801],[3,.96,.85],[4.22,.904,.86],[5.25,.864,.861]])
if(f)nacelle.scale.set(.902,.896,1)
body(paint,s*(f?1.617:1.975),-.055,[[1.74,.22,.236],[3.47,.33,.374],[4.8,.287,.4],[6.14,.143,.244],[6.96,.098,.143],[7.28,.04,.048]])
for(let j=0;j<7;j++)box(steel,X,(f?.72:.807)+j*.004,1.98+.095*j,.38,.022,.037)
turbine(X,f)
let tip=f?.38:1.7
let sweep=f?2.95:3.58
let chordEnd=f?2.34:2.86
wing(s,[[.8,f?-6.4:-4.1,4.43,.05,.29],[1.99,f?-2.02:-2.91,3.54,.08,.21],[3.6,f?-1.11:-1.24,3.26,.079,.15],[span,tip,chordEnd,.02,.068],[span+.03,tip,chordEnd,.02,.001]],paint)
for(let [a,b] of [[2.14,4.35],[4.39,span-.08]]){
let profile=x=>{let y=(x-2.14)/(span-2.14),z=mix(3.53,chordEnd,y)
return [x,z-.135,mix(4.47,sweep,y),mix(.075,.02,y),.064-.03*y]}
let flap=wing(s,[profile(a),profile(b)],a<3?accent:paint);if(a>3)outerWings.push([flap,s])
let hinge=profile(a)[1];flap.geometry.translate(0,0,-hinge);flap.position.z=hinge;flap.userData.hinge=a<3?3:s
}
airframeFinish(f,s,X)
for(let j of [2.75,3.57,4.36,5.38]){
let h=mix(.27,.114,(j-2.14)/(span-2.14))
let z=mix(f?-1.92:-2.72,tip,(j-2.14)/(span-2.14))
line([[s*j,.104,z+.14],[s*j,h,z+(3-z)*.36],[s*j,h*.78,z+(3-z)*.7],[s*j,.093,3.03]],0x475463)}
if(s===-1)insignia(s);wingTrim(s,f,span,tip,chordEnd)
if(f)body(accent,s*span,.045,[[-.25,.024,.024],[.18,.085,.108],[3.06,.085,.097],[3.32,.046,.05]])
else body(accent,s*span,.017,[[1.64,.013,.015],[1.82,.081,.081],[3.45,.064,.064],[3.74,.012,.013]])
equipment(s,f,span)
let tail=wing(s,f?[[1.59,3.8,7.37,-.094,.096],[3.5,5.38,8.21,-.28,.069],[4.43,6.24,7.97,-.37,.024]]:[[1.997,4.03,7.52,-.1,.095],[3.73,5.56,7.93,-.23,.055],[4.32,6.18,7.59,-.27,.02]],paint)
tail.geometry.translate(0,0,-5.65);tail.position.z=5.65;tail.userData.stabilator=s
let ang=s*(f?1.208:1.558),baseX=f?1.49:1.95
let marks=f?navy:paint
let boundary=f?[[0,1.06],[.65,2.19],[3.29,4.97],[3.29,6.02],[.55,6.63],[0,6.5]]:[[0,1.77],[.82,2.74],[3.62,4.37],[3.62,6.23],[.67,6.63],[0,6.57]]
for(let [m,pts] of [[marks,boundary],[f?gold:navy,f?[[2.87,4.57],[3.24,4.96],[3.24,6.02],[2.87,6.10]]:[[3.16,4.12],[3.57,4.37],[3.57,6.23],[3.16,6.29]]]]){
let fin=foil(m,pts.map(([x,z])=>[s*x,z]),m===marks?.088:.101);fin.rotation.z=ang;fin.position.set(s*(baseX+(m===marks?0:.022)),.15,0);if(m===marks)finDetails(fin,s,f)}
if(!f)body(steel,s*(baseX+.044),3.776,[[4.02,.01,.01],[4.25,.11,.123],[5.76,.105,.106],[6.33,.043,.051]])

}
airframeControls(f);jet.scale.set(1,1,f?.893:.988)
jet.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.castShadow=true;o.receiveShadow=true}})
}
makeJet()
function populateRamp(){
let positions=[],normals=[],colors=[],v=V(),n=V(),N=new T.Matrix3()
jet.updateMatrixWorld(true)
jet.traverse(o=>{
if(!o.isMesh||o.material.isShaderMaterial||o.material.map)return
let g=o.geometry,p=g.attributes.position,a=g.attributes.normal
if(!a||p.count>1000||o.parent!==jet&&o.parent!==wheels||g.type==='TubeGeometry'||g.type==='TorusGeometry'||g.type==='SphereGeometry'||g.type==='CylinderGeometry')return
N.getNormalMatrix(o.matrixWorld)
let shade=o.material===glass?new T.Color(0x294453):o.material.color
for(let i=0;i<(g.index?g.index.count:p.count);i++){
let j=g.index?g.index.getX(i):i
v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld)
n.fromBufferAttribute(a,j).applyMatrix3(N).normalize()
positions.push(...v.toArray());normals.push(...n.toArray());colors.push(...shade.toArray())}})
let g=new T.BufferGeometry()
for(let [k,values] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(k,new T.Float32BufferAttribute(values,3))
let apronJets=new T.InstancedMesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),12)
let j=0
for(let z of [-848,-432,-153,144,563,1126])for(let s of [-1,1]){
let X=-224+3*s,Z=z+s*19
apronJets.setMatrixAt(j++,new T.Matrix4().makeRotationY(-1.34).setPosition(X,2.36,Z))
let under=mesh(new T.CircleGeometry(1,20),new T.MeshBasicMaterial({color:0x10141a,transparent:true,opacity:.46}),X+2,.121,Z+1,base)
under.scale.set(10,4,1);under.rotation.x=-PI/2
}
base.add(apronJets);return apronJets}
const apronJets=populateRamp()
function createBeacon(){
let a=document.createElement('canvas');a.width=a.height=128;let c=a.getContext('2d')
let g=c.createRadialGradient(64,64,0,64,64,64)
for(let [n,color] of [[0,'#fff'],[.11,'#ffffffe0'],[.28,'#ffffff57'],[.56,'#ffffff19'],[1,'#ffffff00']])g.addColorStop(n,color)
c.fillStyle=g;c.fillRect(0,0,128,128)
return new T.CanvasTexture(a)}
const haloTexture=createBeacon()
const padShadows=[]
for(let i=0;i<4;i++){
let shade=new T.MeshBasicMaterial({color:0x11151b,transparent:true,map:haloTexture,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
let disk=new T.Mesh(new T.PlaneGeometry(1,1),shade)
disk.rotation.x=-PI/2;scene.add(disk);padShadows.push(disk)}
const trailSmoke=new T.Group;scene.add(trailSmoke)
function wheelContact(){
jet.updateMatrixWorld(true)
for(let [i,o] of padShadows.entries()){
o.visible=agl<7&&overStrip()&&!dead&&!cam
if(!o.visible)continue
if(variant===2){
 let point=feet[i].pad.getWorldPosition(V())
 let clearance=max(0,point.y-.18-16.08)
 o.position.set(point.x,16.094,point.z);o.rotation.z=yaw
 o.scale.set(1.4+clearance,3.14+clearance,1)
 o.material.opacity=extension*.87*Math.exp(-clearance*2.4)
 continue}
let b=legs[i],v=b?b.axle.getWorldPosition(V()):pos
let gap=max(0,b?v.y-b.r-16.08:agl-2.4)
o.position.set(v.x,16.094,v.z);o.rotation.z=yaw
o.scale.set(b?1.04+gap:9.2,b?1.97+gap:16,1)
o.material.opacity=b?extension*.83*Math.exp(-gap*3.4):.38*Math.exp(-gap*.66)}
let age=simTime-landingTime
trailSmoke.visible=landing&&!!touchdownInfo&&age>=0&&age<1.55&&!dead
if(!trailSmoke.visible)return
if(!trailSmoke.children.length){
for(let i=0;i<14;i++)trailSmoke.add(new T.Sprite(new T.SpriteMaterial({map:soot,transparent:true,color:0xc9c9c8,depthWrite:false})))}
for(let [i,o] of trailSmoke.children.entries()){
let t=age-.024*(i>>1),s=i%2?1:-1
o.visible=t>=0&&t<1.32
if(!o.visible)continue
o.material.opacity=(1-t/1.32)**2*clamp(touchdownInfo.sink*.00023,.035,.19)
o.material.rotation=i*1.83+t*.55
o.scale.setScalar(.98+t*4.25)
o.position.set(touchdownInfo.x+s*(1.6+.26*t)+weather*.52*t,16.32+t*(.53+.11*(i%4)),touchdownInfo.z+touchdownInfo.direction*(1.55-.024*(i>>1)*touchdownInfo.knots/1.944-3*t))}}

let approachBeams=new T.BufferGeometry()
approachBeams.setAttribute('position',new T.Float32BufferAttribute(lightList.flatMap(l=>[l[0],l[1],l[2]]),3))
approachBeams.setAttribute('color',new T.Float32BufferAttribute(lightList.flatMap(l=>new T.Color(l[6]).toArray()),3))
let lightDots=new T.Points(approachBeams,new T.PointsMaterial({map:haloTexture,vertexColors:true,size:6,sizeAttenuation:false,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
base.add(lightDots)
for(let {lamp} of guideLights){
let blob=new T.Sprite(new T.SpriteMaterial({map:haloTexture,depthWrite:false,blending:T.AdditiveBlending,transparent:true}))
lamp.add(blob);blob.position.z=lamp.position.z>0?.29:-.29}
for(let s of [-1,1]){let b=box(black,s*.48,-.17,-.72,.045,.65,.07,cockpit);b.rotation.z=s*.43}
box(black,0,-.37,-.69,1.5,.28,.22,cockpit)
for(let i=-1;i<=1;i++){box(dark,i*.28,-.336,-.57,.26,.24,.02,cockpit);box(black,i*.28,-.336,-.556,.223,.214,.02,cockpit)}
let grounded=true,gearDown=true,extension=1,landing=false,liftoff=false,reason='',boost=false
function overStrip(){return abs(pos.x)<29&&abs(pos.z)<1650}
let boostMode=false,trimHold=false,approach=false,stickRoll=0,stickPitch=0,pedal=0,braking=0,engineSeconds=0
let touchdownInfo=null,rumble=0,airBrake=0,loadTime=0,legTime=0,gearTimer=0
let game={roll:0,pitch:0,pedal:0,thrust:0,brake:0,connected:false},pressedPad={}
function readPad(){
let pads;try{pads=globalThis.navigator?.getGamepads?.()}catch{}
let p=pads&&Array.from(pads).find(g=>g&&g.mapping==='standard')
game.connected=!!p
if(!p){game.roll=game.pitch=game.pedal=game.thrust=game.brake=0;pressedPad={};return}
function curve(a){let v=clamp((abs(a)-.09)/.91,0,1);return Math.sign(a)*(.32*v+.68*v**3)}
let button=i=>p.buttons[i]?.value||0
game.roll=curve(-p.axes[0]);game.pitch=curve(p.axes[1]);game.pedal=curve(-p.axes[2]);game.thrust=button(7)-button(6);game.brake=button(1)
for(let [index,key] of [...(variant===2&&!grounded?[[14,'q'],[15,'e'],[12,'enter']]:[]),[0,' '],[2,'g'],[3,'c'],[4,'l'],[5,'shift'],[9,'p']]){
if(button(index)>.5&&!pressedPad[index])change(key)
pressedPad[index]=button(index)>.5}}
function atmosphereAt(y){
let h=clamp(y,0,28000),temperature=288.15-.0065*min(h,11000)
let pressure=101325*Math.pow(temperature/288.15,5.25588)*Math.exp(-max(0,h-11000)/6341.6)
let density=pressure/(287.05*temperature)
return {density,pressure,sound:sqrt(1.4*287.05*temperature)}}
function mach(){return speed/atmosphereAt(pos.y).sound}
function pitot(m){
let m2=m*m
return m<=1?(1+.2*m2)**3.5-1:(1.2*m2)**3.5*(6/(7*m2-1))**2.5-1}
function indicated(){
let a=atmosphereAt(pos.y),q=pitot(speed/a.sound)*a.pressure/101325
if(q<=pitot(1))return 661.48*sqrt(max(0,5*((q+1)**(2/7)-1)))
let lo=1,hi=5
for(let i=0;i<16;i++){let x=(lo+hi)*.5;if(pitot(x)<q)lo=x;else hi=x}
return 661.48*(lo+hi)*.5}
const airframes=[{dryMass:14800,usable:7450,area:56.5,wet:208620,dry:128000},{dryMass:11250,usable:5100,area:37.2,wet:157470,dry:97500},{dryMass:7400,usable:3600,area:83,wet:118000,dry:81000}]
function craft(){
let {dryMass,usable}=airframes[variant]
let mass=dryMass+usable*fuel
return {...airframes[variant],mass}}
function engine(density,m){
if(boostMode)return (spool*(variant?10.6:11.9)+max(0,spool-.9)*(grounded?78:variant?138:181))*Math.pow(density/1.225,.68)
let jet=craft(),ab=clamp((spool-.86)/.14,0,1)
let rated=jet.dry*Math.pow(min(spool/.86,1),1.22)+(jet.wet-jet.dry)*ab
let ram=1-.17*min(m,1)+.43*max(m-.72,0)
return rated*ram*Math.pow(density/1.225,.63)/jet.mass}
let crash=null
const parked=[];for(let z of [-848,-432,-153,144,563,1126])for(let s of [-1,1])parked.push([-224+3*s,z+s*19]);
const solids=concrete.filter(([x,y,z,w,h,d])=>h>1.1&&w>.3&&d>.3)
function baseHit(){
if(pos.y>80||abs(pos.z)>1900||abs(pos.x)>500)return false
if(pos.y<21&&parked.some(([x,z])=>abs(pos.x-x)<10&&abs(pos.z-z)<6))return true
return solids.some(([x,y,z,w,h,d])=>pos.y<17+y+h/2&&abs(pos.x-x)<w/2+1&&abs(pos.z-z)<d/2+1)}
const fallout=new T.Group;scene.add(fallout)
const soot=(()=>{
let cv=document.createElement('canvas');cv.width=cv.height=128
let c=cv.getContext('2d'),r=lcg(233)
for(let i=0;i<76;i++){
let a=r()*PI*2,d=39*sqrt(r()),x=64+d*cos(a),y=64+d*sin(a)
let g=c.createRadialGradient(x,y,0,x,y,14+r()*14)
g.addColorStop(0,'rgba(255,255,255,.39)');g.addColorStop(1,'rgba(255,255,255,0)')
c.fillStyle=g;c.fillRect(0,0,128,128)}
return new T.CanvasTexture(cv)})()
function clearImpact(){
for(let o of fallout.children){if(o.isSprite)o.material.dispose();else o.geometry.dispose()}
fallout.clear();crash=null}
function strike(label,water=false,solid=false){
if(dead)return
dead=true;reason=label
let sink=max(0,-speed*sin(pitch)),horizontal=speed*cos(pitch)
let slide=!solid&&!water&&sink<10&&horizontal<128&&abs(roll)<.44
let split=!slide&&!water,energy=clamp((speed+sink*3)/190,.26,1)
crash={t:0,origin:pos.clone(),water,slide,split,energy,dir:V(-sin(yaw),0,-cos(yaw)),initial:speed,bank:roll,nose:pitch+alpha,gear:extension}
speed=slide?horizontal:water?min(horizontal,65):0
spool=power=airBrake=braking=buffet=loadTime=rumble=0
grounded=landing=level=formation=clean=liftoff=false
cam=0;zoomFactor=1;look=tilt=orbit=0;$('cam').textContent='CHASE · C'
transient(water?'water':'hit',slide?.58:1)
let rnd=lcg(731)
for(let i=0;i<94;i++){
let spark=i<38&&!water,fire=!slide&&!water&&!spark&&i<57&&fuel>.005
let m=new T.SpriteMaterial({map:spark?haloTexture:soot,transparent:true,depthWrite:false,blending:spark||fire?T.AdditiveBlending:T.NormalBlending})
let o=new T.Sprite(m);fallout.add(o);o.visible=false
let angle=rnd()*2*PI,v=(spark?36:water?19:fire?8:12)*(.3+rnd())*energy
let vel=V(v*cos(angle),(.15+rnd())*(spark?19:water?32:12)*energy,v*sin(angle))
vel.addScaledVector(crash.dir,slide?-rnd()*8:rnd()*min(horizontal*.21,32))
m.color.setHex(water?0xe4f8ff:spark?0xffc667:fire?0xff6817:slide?0x9c886b:0x322f2e)
m.rotation=rnd()*PI*2
o.userData={spark,fire,vel,delay:slide?(i%19)*.048:spark?rnd()*.12:fire?rnd()*.35:rnd()*.6,
size:spark?.45+rnd()*.5:slide?3+rnd()*4:7+rnd()*13,life:spark?.24+rnd()*.64:water?1+rnd()*1.9:fire?.65+rnd()*.65:2+rnd()*4}}
if(split){
jet.position.copy(pos);jet.quaternion.copy(attitude);jet.rotateX(alpha);jet.updateMatrixWorld(true)
for(let part of [...jet.children].sort((a,b)=>(b.geometry?.attributes.position.count||0)-(a.geometry?.attributes.position.count||0))){
if(!part.isMesh||part.material.transparent||part.geometry.attributes.position.count<35)continue
let geo=part.geometry.clone().applyMatrix4(part.matrixWorld)
geo.computeBoundingBox();let center=geo.boundingBox.getCenter(V());geo.translate(-center.x,-center.y,-center.z)
let o=new T.Mesh(geo,part.material);o.position.copy(center);fallout.add(o)
geo.computeBoundingBox();let half=geo.boundingBox.getSize(V()).multiplyScalar(.5);o.userData={half,vel:V(rnd()*38-19,rnd()*24,rnd()*38-19).addScaledVector(crash.dir,rnd()*36).multiplyScalar(energy),spin:V(rnd()*8-4,rnd()*8-4,rnd()*8-4)}
if(fallout.children.length>=134)break}}}
function advanceImpact(dt){
let k=crash
if(!k||paused)return
if(dt>.024){let n=Math.ceil(dt/.02);for(let i=0;i<n;i++)advanceImpact(dt/n);return}
k.t+=dt;simTime+=dt
if(k.t>12&&speed===0)return
if(k.slide||k.water){
speed=max(0,speed-dt*(k.water?12+speed*1.6:6.2+speed*.112))
pos.addScaledVector(k.dir,speed*dt)
let settle=1-Math.exp(-k.t*5)
extension=k.gear*(1-settle);alpha=0
pos.y=k.water?max(-7,1-k.t*3):max(0,surface(pos.x,pos.z))+1.03+1.3*extension
attitude.setFromEuler(new T.Euler(mix(k.nose,k.water?-.46:.012,settle),yaw+.12*settle,mix(k.bank,k.water?.68:.045,settle),'YXZ'))}
for(let o of fallout.children){
let u=o.userData
if(!o.isSprite){
if(u.rest)continue
u.vel.y-=dt*18;o.position.addScaledVector(u.vel,dt)
o.rotateX(u.spin.x*dt);o.rotateY(u.spin.y*dt);o.rotateZ(u.spin.z*dt)
o.updateMatrix()
let e=o.matrix.elements,h=u.half
let floor=max(0,surface(o.position.x,o.position.z))+.02+.86*(abs(e[1])*h.x+abs(e[5])*h.y+abs(e[9])*h.z)
if(o.position.y<floor){o.position.y=floor;u.vel.y=abs(u.vel.y)*.24;u.vel.multiplyScalar(.59);if(u.vel.y<.8)u.rest=true}
continue}
let age=k.t-u.delay
if(k.slide&&age>u.life&&speed>4){u.delay=k.t;age=0;u.start=null}
o.visible=age>=0&&age<u.life
if(!o.visible)continue
if(!u.start){u.start=pos.clone();if(k.slide)u.start.y-=.77}
let progress=age/u.life
o.position.copy(u.start).addScaledVector(u.vel,u.spark||k.water?age:1.6*(1-Math.exp(-age*.66)))
if(k.water||u.spark){o.position.y-=9.81*age*age*.71;if(o.position.y<(k.water?0:pos.y-1)){o.visible=false;continue}}
else o.position.y+=age*1.35
o.scale.setScalar(u.size*(u.spark?1:.29+1.55*progress)*(k.slide?1:k.energy))
o.material.opacity=(u.spark||u.fire?1:.66)*(1-progress)**1.3}}
function impactCamera(){
let k=crash,dir=k.dir,reach=(k.split?35:23)+min(22,k.t*7),shake=Math.exp(-k.t*6)*1.7
let target=(k.slide?pos:k.origin).clone()
if(!k.slide)target.addScaledVector(dir,min(19,k.t*11))
target.y+=2
camera.position.copy(target).addScaledVector(dir,-reach*.72).addScaledVector(V(-dir.z,0,dir.x),reach*.78)
camera.position.y+=reach*.39+shake*sin(k.t*68)
camera.position.y=max(camera.position.y,surface(camera.position.x,camera.position.z)+3)
camera.up.set(0,1,0);camera.lookAt(target);jet.visible=!k.split&&(!k.water||k.t<1.6)}

// A momentary command. The W/S throttle remains independent of the override.
function thrustHeld(){
 return !!(keys.shift||pressedPad[5])&&!review&&!dead&&!parking&&engineOn&&fuel>0&&startTimer<=0
}
function commandedPower(){return thrustHeld()?1:power}
function groundStep(dt,q){
if(ramp&&(keys.a||keys.d||keys.b||abs(game.pedal)>.1))level=false
if(grounded&&level&&ramp&&destination&&!parking){
let a=Math.atan2(pos.x-destination[1],pos.z-destination[2])-yaw
pedal=clamp(Math.atan2(sin(a),cos(a))*3.5,-1,1)
power=speed<5?.25:0;braking=speed>6?.37:0}

compressionRate+=dt*(124*(0-compression)-19*compressionRate)
compression=clamp(compression+compressionRate*dt,0,.29)
if(compression===0)compressionRate=0
if(landing){
let elapsed=simTime-landingTime
roll*=Math.exp(-dt*6.5)
if(elapsed<1.8)yaw-=Math.sin(2*yaw)*dt*1.65
let moment=clamp((elapsed-.16)*1.8,0,1)
alpha=mix(alpha,0,1-Math.exp(-dt*moment*(braking>.2?5.4:3.6)))
groundPose()
if(commandedPower()>.72&&spool>.58&&elapsed>1&&!parking&&braking<.1){landing=false;touchdownInfo=null}
}
if(parking){power=0;speed=max(0,speed-9*dt);if(speed===0)return}
let paved=overStrip()||abs(pos.x+158)<15&&abs(pos.z)<1608||abs(pos.x+273)<100&&abs(pos.z-155)<1350||pos.x<0&&pos.x> -158&&[-1580,-780,0,780,1580].some(z=>abs(pos.z-z)<15)
let thrust=engine(1.225,0)*(failedEngine?.51:1)
let resistance=(parking?12:.19)+.000061*speed*speed+braking*(boostMode?18.7:6.9)*(1-.33*clamp(weatherMix-2,0,1))
speed=max(0,speed+dt*(thrust-resistance))
yaw+=pedal*dt*min(speed*.092,5.6/max(speed,1))
pos.x-=sin(yaw)*speed*dt;pos.z-=cos(yaw)*speed*dt
if(landing){
groundPose()
if(speed<.5&&commandedPower()<.05){speed=0;spool=0}
if(!overStrip()&&speed>43)strike('RUNWAY EXCURSION')
if(!paved)speed=max(0,speed-dt*2.3)
if(!dead&&baseHit())strike('BASE COLLISION',false,true)
return}
let rotate=variant?76:72
let nose=commandedPower()>.45&&speed>rotate-6&&braking<.15&&(q>.18||speed>rotate+10&&commandedPower()>.7&&q>-.1)
alpha=mix(alpha,nose?.159:0,dt*(boostMode?3.6:2.32))
groundPose()
if(!overStrip()){
if(baseHit()){strike('BASE COLLISION',false,true);return}
if(speed>43||abs(pos.x)>545||abs(pos.z)>2280){strike('RUNWAY EXCURSION');return}
if(!paved){speed=max(0,speed-dt*2.3);rumble=speed*.008}return}
if(speed>rotate&&alpha>.12){
grounded=false;landing=false;liftoff=true;pitch=.031;alpha=.097;load=1.24;gearTimer=0
attitude.setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))}}
function touchdown(){
let sink=max(0,-speed*sin(pitch)-wind.y*clamp((pos.y-18)/220,0,1)),lateral=abs(sin(yaw)*speed)
let water=surface(pos.x,pos.z)<=0
if(water){strike('WATER IMPACT',true);return}
if(!overStrip()||extension<.97||speed>128||abs(roll)>.25||lateral>13||sink>7.2||abs(pitch+alpha)>.33){
strike(!overStrip()?'TERRAIN IMPACT':sink>10||speed>128?'RUNWAY IMPACT':extension<.97?'BELLY LANDING':lateral>13?'EXCESS DRIFT':abs(roll)>.25?'WING STRIKE':abs(pitch+alpha)>.33?'FUSELAGE STRIKE':'GEAR COLLAPSE');return}
transient('wheels',clamp(.09+sink*.048,.09,.49))
rollout=0;touchdownInfo={x:pos.x,direction:Math.sign(cos(yaw)),sink:round(sink*196.85),offset:abs(pos.x),knots:round(speed*1.94384),run:1650-pos.z*Math.sign(cos(yaw)),z:pos.z}
compression=0;compressionRate=clamp(sink*.82,0,6)
landingTime=simTime;grounded=landing=true;liftoff=false;speed*=cos(pitch);power=0
alpha=clamp(pitch+alpha,-.07,.235);rumble=.12+sink*.075
pitch=bankRate=buffet=0;load=1;stalled=level=terrainWarning=false
extension=1;gearDown=true;groundPose()}
let compressionRate=0
let pos=V(),yaw,roll,pitch,speed,power,bankRate,pitchRate,paused=false,dead=false,level=false,cam=0,keys={},look=0,tilt=0,drag=false,agl,load=1,audio,gain,osc
let attitude=new T.Quaternion,alpha=.026,spool=.25
let engineOn=true,startTimer=0,rollout=0,steerAssist=false;let times=[];let tickDebt=0,route=[],draft=[],legNo=1,menuOpen=false,priorPause=false,parking=false,ramp=false,peak=1,damage=0,failedEngine=0,compression=0,detailMode=0,warningUntil=0,weatherMix=weather,nightMix=0,bruised=0,landingTime=0
let levels={master:.80,motors:.72,alerts:.85,effects:.85,airflow:0,light:1}
const bursts=new Set
// Wing sweep and sustained thrust are independent commands.
let jetOverride=null
function jetsSelected(){return jetOverride===true}
function toggleJets(){
 if(variant!==2||grounded||dead||review||parking||!engineOn||fuel<=0)return
 jetOverride=!jetsSelected()
 if(jetOverride&&driveMode===2)power=1
 if(jetOverride)level=false
 noticeUntil=0
}
let driveMode=0,sweepBack=0,strokeMix=1,jetFire=0,modeNotice='',noticeUntil=0
function resetDrive(){
 jetOverride=null
 driveMode=0;sweepBack=jetFire=0;strokeMix=1;modeNotice='';noticeUntil=0
}
function driveLabel(){
 if(grounded)return 'PARKED'
 if(noticeUntil>simTime&&!review)return modeNotice
 if(thrustHeld()&&jetFire>.01&&!review&&sweepBack===+(driveMode===2))return ['FLAP','GLIDE','SWEPT'][driveMode]+' + BURST'
 if(driveMode===2)return sweepBack<1?'FOLDING '+round(sweepBack*100)+'%':!jetsSelected()&&(review||!thrustHeld())?'SWEPT / OFF':jetFire<.25?'IGNITION':'SWEPT + JET'
 if(sweepBack>0)return 'OPENING'
 if(driveMode===1)return jetFire>0&&!sweepBack?'GLIDE + JET':'GLIDE'
 if(jetFire>0&&strokeMix===1)return jetOverride?'FLAP + JET':'JET ASSIST'
 return speed<3?'HOVER':'FLAPPING'
}
function selectDrive(mode){
 if(dead||grounded||review||variant!==2)return
 noticeUntil=0
 if(mode===driveMode)mode=0
 if(mode===1&&speed<35){modeNotice='NEED 68 KT';noticeUntil=simTime+2;return}
 if(mode===2&&(!engineOn||fuel<=0))return
 if(mode===1){gearDown=false;approach=false}
 if(mode===2){gearDown=false;approach=false;if(jetsSelected())power=1}
 if(mode===0&&driveMode)power=clamp(speed/(boostMode?258:168),0,1)
 driveMode=mode;level=false
}
function driveStep(dt,powered,up,down){
 if(down||level||driveMode!==2&&gearDown&&!liftoff||!powered){
  jetOverride=null
  if(driveMode===1||level&&driveMode===2){power=clamp(speed/(boostMode?258:168),0,1);driveMode=0}
 }
 if(driveMode===1&&speed<26){
  selectDrive(0);modeNotice='LIFT ASSIST';noticeUntil=simTime+1.3
 }
 if(down||level)power=max(0,power-dt*.95)
 let glide=driveMode===1,jetting=driveMode===2
 let prevFire=jetFire
 let burst=powered&&thrustHeld()&&!down&&!level
 let requested=jetsSelected()||burst
 let openLimit=boostMode?(burst?870:700):(burst?680:510)
 let sweptLimit=boostMode?(burst?1230:1040):(burst?960:770)
 let openAccel=boostMode?(burst?248:178):(burst?187:125)
 let sweptAccel=boostMode?(burst?350:265):(burst?274:182)
 let assist=!jetting&&requested&&powered&&!level&&!down&&!sweepBack&&(glide||strokeMix===1)
 let fireTarget=jetting&&requested&&sweepBack===1?1:assist?(burst?1:.78):0
 jetFire+=clamp(fireTarget-jetFire,-7*dt,5*dt)
 if(prevFire===0&&jetFire>0)transient('reheat',cam?.25:.8)
 strokeMix=clamp(strokeMix+dt*(!driveMode&&sweepBack===0?3.7:-4.6),0,1)
 if(jetting&&strokeMix===0)sweepBack=min(1,sweepBack+dt*1.27)
 if(!jetting&&!jetFire)sweepBack=max(0,sweepBack-dt*1.52)
 let cap=boostMode?258:168
 let thrust=powered?(down||level?power:commandedPower()):0
 let target=jetting?thrust*sweptLimit:thrust*cap
 let overspeed=max(0,speed-cap)
 let dragLimit=(down||level?34:19)+min(85,.00022*overspeed*overspeed)
 let acceleration=clamp((target-speed)*1.26,-dragLimit,boostMode?31:18)
 if(!driveMode&&!sweepBack&&jetFire>0&&!down&&!level&&powered){
  let assisted=requested?openLimit:target
  acceleration=mix(acceleration,clamp((assisted-speed)*1.05,-24,openAccel),min(1,jetFire/.78))
 }
 if(jetting)acceleration=(requested&&sweepBack===1?jetFire:0)*clamp((target-speed)*.92,-31,sweptAccel)-.000029*speed*speed
 let coasting=jetting&&sweepBack===1&&!requested
 if(coasting)acceleration-=.4+.000018*speed*speed+(down?25:0)
 if(glide){
  // Exchange airspeed and height. At neutral stick the glide settles into a shallow descent.
  acceleration=-9.81*liftRate/max(22,speed)-(.34+.000048*speed*speed+.52*abs(roll)+.42*stickPitch**2)
  if(!sweepBack&&powered)acceleration+=jetFire*clamp((openLimit-speed)*1.05,0,openAccel/(burst?1:.78))
 }
 speed=max(0,speed+acceleration*dt)
 let rpm=powered?(glide?.025+.69*jetFire:jetting?.09+jetFire*(.41+.5*thrust):.56+.32*thrust+(up?.12:0)):0
 spool=mix(spool,rpm,dt*5)
 beat+=dt*2*PI*(4.2+3.85*spool)*strokeMix
 let sink=speed*(.072+.044*abs(roll)) + max(0,39-speed)*.83
 if(coasting)return -max(speed*.16,18-speed*.32)+stickPitch*speed*.3
 if(glide)return -sink+stickPitch*speed*.36+(up?.17*speed:0)
 if(!powered)return -38
 let climb=liftoff?6:up?15:down&&speed<10?-min(12,1.6+max(0,agl-2.4)*.46):0
 return climb+stickPitch*(7+speed*.49)
}

function resetSession(){resetDrive();liftCommand=false;beat=liftRate=0;compressionRate=0;engineOn=true;startTimer=rollout=tickDebt=0;
for(let node of bursts)try{node.stop()}catch{}
bursts.clear()
route=[];draft=[];legNo=1;parking=ramp=false;peak=1;damage=failedEngine=compression=warningUntil=bruised=landingTime=0;weatherMix=weather
}
const ends=[{sign:1,id:'36'},{sign:-1,id:'18'}].map(r=>({...r,threshold:1650,aim:1330,height:18.4,width:58}))
function flightReadings(){
let velocity=V(0,0,-speed).applyQuaternion(attitude)
if(variant===2)velocity.set(-sin(yaw)*speed,liftRate,-cos(yaw)*speed);else if(!grounded)velocity.addScaledVector(wind,clamp((pos.y-18)/220,0,1))
let gs=Math.hypot(velocity.x,velocity.z),track=(Math.atan2(velocity.x,-velocity.z)*180/PI+360)%360
return {velocity,gs,track,ias:round(indicated()),alt:round(pos.y*3.28084),rad:grounded?0:round(max(0,agl-2.4)*3.28084),vs:round(velocity.y*196.85),hdg:(360-round(yaw*180/PI)%360)%360}}
let gauges
function finalPath(r=ends[+(cos(yaw)<0)],a=gauges){
let s=r.sign,d=s*pos.z-r.aim,cross=s*pos.x,closure=-s*a.velocity.z,vertical=Math.atan2(pos.y-r.height,max(.001,d))*180/PI-3,horizontal=Math.atan2(cross,max(.001,d))*180/PI
let valid=d>0&&d<=14000&&abs(cross)<max(500,d*.29)&&closure>max(4,.74*a.gs)&&a.velocity.y<1
let height=pos.y-r.height,sink=-a.velocity.y
let flare=valid&&height>0&&height<13&&sink>.7&&height/sink<2.6&&abs(cross)<r.width*.5&&d<340&&extension>.96
return {s,d,vertical,horizontal,valid,closure,flare,threshold:max(0,s*pos.z-r.threshold)}}
$('glider').onclick=()=>{deck(false);change('q')}
$('jetToggle').onclick=()=>{deck(false);change('enter')}
$('jetsOn').onclick=()=>{deck(false);change('e')}
$('dune').onclick=()=>{deck(false);change('0')}
$('sunrun').onclick=()=>{deck(false);change('2')}
$('tapes').onclick=()=>change('3')
$('lastRun').onclick=()=>{deck(false);change('4')}
$('relief').onclick=()=>{
 realRelief=!realRelief
 $('relief').textContent=realRelief?'Terrain · Survey':'Terrain · Enhanced'
 for(let m of tileCache.values()){scene.remove(m);m.geometry.dispose()}
 tileCache.clear();centerKey=localKey=lightingKey=blockKey=''
}
function deckPage(key){
 for(let name of ['Flight','Display','Audio']){
  $('deck'+name).hidden=name!==key
  $('tab'+name).setAttribute?.('aria-pressed',String(name===key))
 }
}
for(let name of ['Flight','Display','Audio'])$('tab'+name).onclick=()=>deckPage(name)
deckPage('Flight')
$('returnGame').onclick=()=>deck(false)
function deck(open){
if(open===menuOpen)return
menuOpen=open;$('drawer').hidden=!open;
$('wingControls').hidden=variant!==2||grounded||dead||!!review
$('jetRow').hidden=$('wingControls').hidden
$('glider').textContent=driveMode===1?'Flap · Q':'Glide · Q'
$('jetsOn').textContent=driveMode===2?'Flap · E':'Sweep · E'
$('jetToggle').textContent=jetsSelected()?'Jets off · Enter':'Jets on · Enter'
keys={};drag=false
if(open){
let a=times.slice().sort((a,b)=>a-b)
if(a.length&&renderer.info)$('perf').textContent='FRAME '+round(a[floor(.5*a.length)])+' MS MEDIAN   /   '+round(a[floor(.95*a.length)])+' MS P95 · '+(renderStats||renderer.info.render.calls+' draws')
priorPause=paused;paused=true;silence();$('closeMenu').focus?.()}
else{paused=priorPause;document.activeElement?.blur?.()}}
function rampStart(){
if(formation)setFormation()
reset();clean=false;cam=0;ready=false;ramp=parking=true;engineOn=false;agl=2.4;orbit=0;power=spool=0;pos.set(-158,18.4,1200);yaw=PI;attitude.setFromAxisAngle(V(0,1,0),PI)
$('cam').textContent='CHASE · C'
route=[['A1  TURN LEFT',-158,1580],['HOLD SHORT',-55,1580],['TURN LEFT',0,1580],['LINE UP 36',0,1510]]
destination=route[0]}
function advanceRoute(){
if(!route.length||dead||!destination)return
let d=Math.hypot(pos.x-destination[1],pos.z-destination[2])
if(d>(ramp?legNo===2?8:legNo===3?12:15:850))return
route.shift();legNo++
destination=route[0]||null
if(!destination&&ramp){
ramp=false;if(level){level=false;power=0;parking=true}}}
function traceRoute(c,px,py){
let plan=navOpen?draft:route.length?route:destination&&circuit<0?[destination]:[]
if(!plan.length)return
c.save();c.strokeStyle=c.fillStyle='#79ffe5';c.lineWidth=navOpen?4:1.6;c.beginPath();c.moveTo(px(pos.x),py(pos.z))
for(let [,x,z] of plan)c.lineTo(px(x),py(z))
c.stroke()
plan.forEach(([,x,z],j)=>{c.beginPath();c.arc(px(x),py(z),navOpen?8:3,0,PI*2);c.fill();if(navOpen){c.font='bold 24px Menlo';c.fillText(String(j+1),px(x)-20,py(z)-10)}});c.restore()}
function listLegs(i=0){
let list=$('legList');list.innerHTML=draft.map(([name],n)=>'<option>'+(n+1)+' · '+name+'</option>').join('')||'<option>No route</option>'
list.selectedIndex=clamp(i,0,max(0,draft.length-1))
let length=0,high=0,x=pos.x,z=pos.z
for(let [,X,Z] of draft){
let d=Math.hypot(X-x,Z-z);length+=d
let n=clamp(Math.ceil(d/500),1,512)
for(let j=0;j<=n;j++)high=max(high,surface(mix(x,X,j/n),mix(z,Z,j/n)))
x=X;z=Z}
let gs=flightReadings().gs,sec=length/max(gs,1),flow=.19+1.66*spool**2+6.8*clamp((spool-.86)/.14,0,1)
$('estimate').textContent=draft.length?(length/1852).toFixed(1)+' NM   ·   PEAK TERRAIN ~'+round(high*3.28)+' FT   ·   CLEARANCE NOW ~'+round((pos.y-high)*3.28)+' FT'+(gs>15?'   ·   '+round(sec/60)+' MIN   ·   ~'+round(sec*flow)+' KG AT CURRENT BURN':''):'Select a point to build a route. Fly here moves your aircraft immediately.'}

function reset(mode=0){endReview();historyFrames=[];flyStation=null;
resetSession()
clearImpact();
circuit=-1;touchdownInfo=null;loadTime=stickPitch=stickRoll=airBrake=braking=legTime=rumble=pedal=gearTimer=0
approach=mode===2;agl=500;if(typeof destination!=='undefined')destination=null;terrainWarning=false;fuel=1;simTime=buffet=0;stalled=false;load=1;attitude.identity();alpha=.026;spool=.25;look=tilt=0;wind.set(0,0,0);pos.set(0,1120,4800);yaw=0;roll=pitch=bankRate=pitchRate=0;speed=236;power=1;dead=paused=level=false;
landing=liftoff=false;grounded=mode===0;gearDown=mode!==1;extension=+gearDown;reason=''
if(grounded){orbit=0;agl=2.4;pos.set(0,18.4,1550);speed=alpha=0;spool=variant===2?.15:.65;if(variant===2)power=0}
if(mode>0)orbit=0;if(mode===1){pos.set(0,boostMode?480:8900,6600);spool=1;speed=boostMode?(variant?545:625):(variant?466:528)}
if(mode===1&&variant===2){speed=153;power=.91;pitch=alpha=0}
if(mode===2){pos.set(-48*weather,151,3900);speed=86;power=spool=boostMode?.077:variant?.174:.196;pitch=-.052;alpha=.142;attitude.setFromEuler(new T.Euler(pitch,0,0,'YXZ'))}
$('panel').hidden=true}
reset()
var navOpen=false,navPaused=false,destination=null,selected=null
let sites=[['Kutaisi AFB',0,0],['Mt Elbrus',-2250,-130000],['Kazbek',168000,-57250],...towns.filter(t=>['Baku','Tbilisi','Yerevan','Batumi','Sochi','Trabzon','Krasnodar','Makhachkala','Van','Sukhumi','Poti','Stavropol','Erzurum','Gyumri'].includes(t[0]))]
{
let [,x,z]=sites.find(a=>a[0]==='Batumi')
for(let [dx,dz,h,r] of [[-1740,5950,2180,910],[-2590,3500,2010,870],[-1370,1760,2080,605],[-2450,1080,2310,755]]){
let mist=new T.Mesh(ball,cloudMaterial);mist.position.set(x+dx,h,z+dz);mist.scale.set(r,r*.29,r*.81);bank.add(mist)}}
function toggleNav(){
silence();navOpen=!navOpen;$('nav').hidden=!navOpen;keys={};drag=false
if(navOpen){draft=route.slice();navPaused=paused&&$('panel').hidden;paused=true;selected=destination||sites[0];$('panel').hidden=true;listLegs();if(circuit>=0||ramp)mapZoom(32,-2600,1600);else mapZoom(1)}else paused=navPaused}
let mag=1,cx=176000,cz=-14000
function mapZoom(n,x=selected[1],z=selected[2]){
mag=clamp(n,1,32)
cx=clamp(x,-424000+600000/mag,776000-600000/mag)
cz=clamp(z,-464000+450000/mag,436000-450000/mag)
plot()}
$('plus').onclick=()=>mapZoom(mag*2)
$('minus').onclick=()=>mapZoom(mag/2)
$('overview').onclick=()=>mapZoom(1)
$('center').onclick=()=>mapZoom(max(16,mag),pos.x,pos.z)
$('region').onwheel=e=>{e.preventDefault()
let r=e.target.getBoundingClientRect(),x=cx+((e.clientX-r.left)/r.width-.5)*1200000/mag,z=cz+((e.clientY-r.top)/r.height-.5)*900000/mag
mapZoom(mag*(e.deltaY<0?2:.5),x,z)}
function plot(){
let canvas=$('region'),c=canvas.getContext('2d')
let scale=mag/750,px=x=>800+(x-cx)*scale,py=z=>600+(z-cz)*scale
c.shadowBlur=0;c.fillStyle='#102332';c.fillRect(0,0,1600,1200)
if(chart.naturalWidth)c.drawImage(chart,px(-424000),py(-464000),1600*mag,1200*mag)
if(mag>=4&&drone.naturalWidth){
for(let i=0;i<zones.length;i++){
let [X,Z]=zones[i],a=px(X-16000),b=py(Z-16000),d=32000*scale
if(a>1600||a+d<0||b>1200||b+d<0)continue
c.drawImage(drone,i%4*1024,floor(i/4)*1024,1024,1024,a,b,d,d)}}
c.fillStyle='#0416272f';c.fillRect(0,0,1600,1200)
c.strokeStyle='#ecfaff22';c.lineWidth=1
for(let x=0;x<1600;x+=200)c.strokeRect(x,0,200,1200)
for(let y=0;y<1200;y+=200)c.strokeRect(0,y,1600,200)
c.textAlign='center';c.font='italic 32px Georgia';c.fillStyle='#9ac5d4';c.fillText('Black Sea',px(-305500),py(-21500));c.fillText('Caspian Sea',px(653750),py(-39500))
if(mag>=4){
c.beginPath();c.strokeStyle='#f5c76c99';c.lineWidth=1.9
for(let seg of roads){
let active=false
for(let i=0;i<seg.length;i+=2){let x=px(seg[i]),y=py(seg[i+1]);if(x<-50||x>1650||y<-50||y>1250){active=false;continue}
if(!active)c.moveTo(x,y);else c.lineTo(x,y);active=true}}
c.stroke()
c.fillStyle='#ffe0a6';c.fillRect(px(-30)-2,py(-1650),max(4,60*scale),3300*scale)}
$('overview').textContent=mag+'×  ·  RESET'
let km=[150,75,40,20,10,5][Math.log2(mag)]
c.textAlign='left';c.fillStyle='#f7f7ef';c.font='23px Menlo';c.fillText(km+' KM',44,1150);c.fillRect(44,1167,km*1000*scale,4)
drawPlan(c,px,py);let x=px(pos.x),y=py(pos.z),[label,a,b]=selected
c.setLineDash([14,10]);c.strokeStyle='#ffcc70';c.lineWidth=3;c.beginPath();c.moveTo(x,y);c.lineTo(px(a),py(b));c.stroke();c.setLineDash([])
for(let t of [...sites,...(sites.includes(selected)?[]:[selected])]){
let X=px(t[1]),Y=py(t[2]);c.shadowColor='#000';c.shadowBlur=6
c.fillStyle=t===selected?'#ffce6a':'#fff';c.beginPath();c.arc(X,Y,t===selected?11:6,0,Math.PI*2);c.fill()
c.font='bold 26px Arial';c.fillText(t[0],X+14,Y+(t[0]==='Poti'?33:7))}
c.save();c.translate(x,y);c.rotate(-yaw);c.fillStyle='#55ffdf';c.beginPath();c.moveTo(0,-22);c.lineTo(-13,17);c.lineTo(0,9);c.lineTo(13,17);c.closePath();c.fill();c.restore()
$('where').textContent=label+'   ·   '+round(Math.hypot(pos.x-a,pos.z-b)/1000)+' KM   ·   '+round(max(0,surface(a,b)))+' M MSL'
}
$('region').onclick=e=>{
let r=e.target.getBoundingClientRect(),x=cx+((e.clientX-r.left)/r.width-.5)*1200000/mag,z=cz+((e.clientY-r.top)/r.height-.5)*900000/mag
selected=sites.find(t=>Math.hypot(t[1]-x,t[2]-z)<15000/mag||(x>t[1]&&x<t[1]+t[0].length*11500/mag&&abs(z-t[2])<11200/mag))||['Waypoint',clamp(x,-414000,765000),clamp(z,-450000,425000)]
plot()}
$('resumeNav').onclick=toggleNav
$('route').onclick=()=>{route=[];circuit=-1;destination=selected;toggleNav()}
$('jump').onclick=()=>{
let [name,x,z]=selected;toggleNav();reset(1);ready=false;destination=selected
let a=max(0,surface(x,z))+570
for(let i=-3500;i<=5500;i+=250)a=max(a,surface(x,z+i)+450)
pos.set(x,a,z+4700);speed=239;power=spool=.29;alpha=.027;orbit=0
}
function localChart(c,scale,limit){
if(!drone.naturalWidth)return
for(let i=0;i<zones.length;i++){
let dx=zones[i][0]-pos.x,dz=zones[i][1]-pos.z
if(abs(dx)>limit+16000||abs(dz)>limit+16000)continue
c.drawImage(drone,i%4*1024,floor(i/4)*1024,1024,1024,(dx-16000)*scale,(dz-16000)*scale,32000*scale,32000*scale)}}
function miniMap(){
if(ready||cam!==0||navOpen||!destination||(!grounded&&gearDown&&finalPath().valid)||w<845||h<580||!chart.naturalWidth)return
let c=ctx,r=clamp(h*.083,50,81),scale=r/(ramp?480:circuit>=0?11500:speed>380?42000:24500)
c.save();c.translate(tapeHUD?32+r:w*.962-r,h-47-r);c.shadowColor='#030b12';c.shadowBlur=6
c.strokeStyle='#e6ebefab';c.lineWidth=2;c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke();c.clip();c.shadowBlur=0
c.fillStyle='#0a1a26';c.fillRect(-r,-r,2*r,2*r)
c.save();c.rotate(yaw)
c.drawImage(chart,(-424000-pos.x)*scale,(-464000-pos.z)*scale,1200000*scale,900000*scale)
if(!ramp)localChart(c,scale,50000);c.fillStyle='#08172533';c.fillRect(-2*r,-2*r,4*r,4*r)
if(ramp){c.fillStyle='#7f8d87';c.fillRect((-172-pos.x)*scale,(-1605-pos.z)*scale,28*scale,3210*scale);c.fillRect((-158-pos.x)*scale,(1566-pos.z)*scale,165*scale,28*scale)}
c.strokeStyle='#f8eab0';c.lineWidth=ramp?max(3,scale*58):3;c.beginPath();c.moveTo(-pos.x*scale,(-pos.z-1650)*scale-3);c.lineTo(-pos.x*scale,(-pos.z+1650)*scale+3);c.stroke()
for(let [,x,z] of towns){let X=(x-pos.x)*scale,Z=(z-pos.z)*scale
if(abs(X)<r&&abs(Z)<r){c.fillStyle='#f4e5c5';c.beginPath();c.arc(X,Z,2.8,0,PI*2);c.fill()}}
drawPlan(c,t=>(t-pos.x)*scale,t=>(t-pos.z)*scale);if(destination){let dx=destination[1]-pos.x,dz=destination[2]-pos.z,L=min(scale,(r-7)/max(1,Math.hypot(dx,dz)))
c.strokeStyle='#ffbe46';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(dx*L,dz*L);c.stroke();c.beginPath();c.arc(dx*L,dz*L,5,0,PI*2);c.fillStyle='#ffbe46';c.fill()}
c.restore();c.shadowColor='#101a23';c.shadowBlur=4;c.fillStyle='#fff';c.font='bold 12px Menlo';c.textAlign='center';c.fillText('N',sin(yaw)*(r-12),-cos(yaw)*(r-12)+4)
c.fillStyle='#63ffe5';c.beginPath();c.moveTo(0,-11);c.lineTo(7,8);c.lineTo(0,4);c.lineTo(-7,8);c.closePath();c.fill();c.restore()}
function navigation(){
if(!chart.naturalWidth)return
let nearest=null,D=Infinity
for(let t of towns){let d=Math.hypot(pos.x-t[1],pos.z-t[2]);if(d<D){D=d;nearest=t}}
let label=nearest[0].toUpperCase()+'  '+round(D/1000)+' KM'
if(destination){
let dx=destination[1]-pos.x,dz=destination[2]-pos.z
let heading=round(Math.atan2(dx,-dz)*180/PI+360)%360
label=destination[0].toUpperCase()+'   '+String(heading).padStart(3,'0')+'°   '+(Math.hypot(dx,dz)/1000).toFixed(1)+' KM'}
if(route.length)label='LEG '+legNo+'   '+label; if(circuit>=0&&destination)label=(circuit+1)+'/6  '+label+'  ·  '+destination[3]+' FT  '+destination[4]+' KT'
$('way').textContent=label+'   ·   N MAP'
$('way').hidden=navOpen||!$('panel').hidden||!destination||dead
}
$('menu').onclick=()=>{if($('panel').hidden)deck(true)}
$('closeMenu').onclick=()=>deck(false)
$('atlasMenu').onclick=()=>{deck(false);change('n')}
$('helpMenu').onclick=()=>{deck(false);change('h')}
$('coast').onclick=()=>{deck(false);change('i')}
$('ramp').onclick=()=>{deck(false);rampStart()}
$('tour').onclick=()=>{deck(false);change('r');route=[['RIONI VALLEY',0,-11400],['WEST RIDGE',-14600,-17800],['SOUTH TURN',-16300,9200],['FINAL 36',0,7400],['KUTAISI',0,1350]];destination=route[0]}
$('quality').onclick=()=>chooseQuality((preset+1)%6)
function syncLevel(id){
 $(id).value=round(levels[id]*100)
 $(id+'Pct').textContent=$(id).value+'%'
}
for(let id in levels){
 syncLevel(id)
 $(id).oninput=e=>{levels[id]=Number(e.target.value)/100;syncLevel(id)}
}
$('defaults').onclick=()=>{Object.assign(levels,{master:.8,motors:.72,alerts:.85,effects:.85,airflow:0,light:1});for(let id in levels)syncLevel(id)}
for(let [id,dir] of [['earlier',-1],['later',1],['removeLeg',0],['addLeg',2]])$(id).onclick=()=>{
let i=$('legList').selectedIndex
if(dir===2){if(draft.length<24)draft.push(selected);i=draft.length-1}
else if(draft.length){let j=clamp(i+dir,0,draft.length-1);if(dir)[draft[i],draft[j]]=[draft[j],draft[i]];else draft.splice(i,1);i=j}
listLegs(i);plot()}
$('activate').onclick=()=>{route=draft.slice();ramp=false;circuit=-1;legNo=1;destination=route[0]||null;toggleNav()}

function chooseQuality(n){
preset=n;detailMode=[0,1,3,2,4,5][n]
$('quality').textContent=['AUTO','LOW','MEDIUM','HIGH','ULTRA','CINEMATIC'][n]+' DETAIL'
renderer.setPixelRatio(min(devicePixelRatio,[1.3,.75,1,1.35,1.65,2][n]))
renderer.setSize(w,h)
let samples=n>=4?min(4,renderer.capabilities?.maxSamples||0):0
if(n===1||samples!==filmTarget.samples){filmTarget.dispose();filmTarget.samples=samples}
}
function coastRun(){
if(formation)setFormation()
reset(1);cam=0;ready=false;clean=false;weather=weatherMix=1;morning=true;evening=midnight=false;nightMix=blackSky=0;dawnMix=1
$('time').textContent='GOLDEN';$('met').textContent='CLOUDS';$('cam').textContent='CHASE · C'
pos.set(-76855,42,72350);speed=variant===2?103:223;spool=power=.61;alpha=.048;pitch=.007;yaw=-.051;roll=0;attitude.setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));agl=pos.y
}

function change(k){
if(review&&k==='escape'&&!menuOpen){endReview();return}
if(review&&k==='4'){endReview();return}
if(review&&!['5','6','7','c','1','o','u','p','escape'].includes(k))return
if(menuOpen&&k==='n')return;if(k==='n'||(navOpen&&k==='escape')){toggleNav();return}
if(navOpen)return
if(!$('panel').hidden&&k!=='h'&&k!=='escape')return
if(k==='escape'){if(!$('panel').hidden){change('h');return}deck(!menuOpen);return}
if(menuOpen&&!['m','t','x','y','3'].includes(k))return
if(k==='4'&&!dead&&!ready&&historyFrames.length>1){
 review={cursor:0,paused};paused=false;keys={};silence();flyStation=follow=null;return}
if(['1','c','o'].includes(k))mount=0
if(['5','6','7'].includes(k)&&!dead){
 let choice=Number(k)
 if(mount===choice){setFormation();return}
 if(!formation)setFormation()
 portrait=false;mount=choice;flyStation=null;look=tilt=0
 $('cam').textContent=['TAIL · 5','WINGTIP · 6','FLYBY · 7'][mount-5];return}
if(variant!==2&&cam===1&&k==='8')rangePage=(rangePage+1)%3
if(variant!==2&&cam===1&&k==='9')statusPage=(statusPage+1)%3
if(k==='z'){rampStart();return}
if(k==='enter'){toggleJets();return}
if(variant===2&&!grounded&&(k==='q'||k==='e')){selectDrive(k==='q'?1:2);return}
if(k==='e'&&grounded&&speed<.3){engineOn=!engineOn;parking=true;power=0;startTimer=engineOn?3.2:0;return}
if(k==='q'&&grounded&&speed<3){engineOn=true;startTimer=0;parking=!parking;if(parking)power=0;return}
if(k===']'&&route.length&&!ramp){route.shift();destination=route[0]||null;legNo++;return}
if(k==='backspace'&&!grounded&&!dead){power=1;approach=false;level=false;liftoff=true;gearTimer=0
if(circuit>=0){circuit=0;destination=circuitLegs[0]}
if(route.length){route=[['UPWIND',0,-5000],['DOWNWIND',-6000,5300],['BASE',-2000,8500],['FINAL',0,5500],['KUTAISI',0,1350]];destination=route[0];legNo=1}
return}
if(crash&&!['0','2','r','f','v','i','k','h','p'].includes(k))return
if(k==='3'){tapeHUD=!tapeHUD;$('tapes').textContent=tapeHUD?'HUD · TAPES':'HUD · COMPACT';return}
if(k==='2'){coastRun();return}
if(k==='i'){
if(formation)setFormation()
toggleNav();selected=sites.find(a=>a[0]==='Batumi');$('jump').onclick()
pos.y+=590;clean=false;weather=weatherMix=2;$('met').textContent='LOW CLOUD';morning=evening=midnight=false;blackSky=dawnMix=nightMix=0;$('time').textContent='DAY'
setFormation();return}
if(k==='y'){boostMode=!boostMode;$('model').textContent=boostMode?'BOOST · Y':'SIM · Y'}
if(k==='k'){if(formation)setFormation();clean=false;reset();circuit=0;destination=circuitLegs[0];ready=true;cam=0;$('cam').textContent='CHASE · C'}
if(k==='x'){rate=3-rate;$('rate').textContent=rate+'× · X'};if(k===' '){if(variant===2&&grounded&&!parking){liftCommand=true;level=false};ready=false;paused=false}
if(k==='t'){let next=!morning&&!evening&&!midnight;morning=midnight;midnight=evening;evening=next;$('time').textContent=morning?'GOLDEN':evening?'DUSK':midnight?'NIGHT':'DAY'}
if(k==='m'){weather=(weather+1)%4;$('met').textContent=['CLEAR','CLOUDS','LOW CLOUD','STORM'][weather]}
if(['r','f','v'].includes(k)){if(formation)setFormation();clean=false;if(k==='r'){cam=0;$('cam').textContent='CHASE · C'}reset(k==='f'?1:k==='v'?2:0);ready=k==='r';if(k==='v'&&keys.shift){pos.z*=-1;yaw=PI;pitch+=weather*.00315;attitude.setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))}}
if(k==='g'&&!grounded&&!(gearDown&&agl<4.5)){transient('wheels',.19);gearDown=!gearDown;liftoff=false;approach=gearDown}
if(k==='shift'&&!parking&&engineOn&&fuel>0&&!dead){
 level=false;ready=false
 if(variant===2&&grounded&&!ramp)liftCommand=true
}
if(k==='j'||k==='0'){
 historyFrames=[];resetDrive();let old=variant;variant=k==='0'?2:(variant+1)%3;makeJet()
 if(k==='0'||old===2&&(speed<76&&!grounded||grounded&&!overStrip())){change('r');return}
 if(variant===2){
 if(grounded&&!ramp){speed=0;pitch=roll=0;attitude.setFromEuler(new T.Euler(0,yaw,0,'YXZ'))}
 liftRate=grounded?0:clamp(speed*sin(pitch),-15,15);beat=0;liftCommand=false
 speed=min(168,speed);power=grounded?0:speed/168;spool=grounded?.15:.68;stalled=level=false;alpha=0
 }else if(old===2&&grounded){power=1;spool=.65}
}
if(k==='1'){
 if(portrait)setFormation()
 else{if(!formation)setFormation();portrait=true;look=tilt=0;zoomFactor=1;$('cam').textContent='PILOT · 1'}}
if(k==='o')setFormation();if(k==='u')clean=!clean
if(k==='c'){portrait=formation=false;zoomFactor=1;cam=[1,2,0][cam];$('cam').textContent=['CHASE','COCKPIT','NOSE'][cam]+' · C';look=tilt=0}
if(k==='l')level=!level
if(k==='p'&&$('panel').hidden){if(ready)ready=false;else paused=!paused}
if(k==='h'){if($('panel').hidden){priorPause=paused;$('panel').hidden=false;paused=true;keys={}}else{$('panel').hidden=true;paused=priorPause}}
}
onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();if(!e.repeat)change('escape');return}
if(menuOpen||e.target?.tagName==='SELECT'||e.target?.tagName==='INPUT'||(e.target?.tagName==='BUTTON'&&[' ','Enter'].includes(e.key)))return
if(e.code==='Space'||e.key==='Backspace')e.preventDefault();let k=e.key.toLowerCase();keys[k]=1;if(!e.repeat)change(k);if(k.startsWith('arrow'))e.preventDefault()}
onkeyup=e=>keys[e.key.toLowerCase()]=0;onblur=()=>{away=true;silence();keys={};drag=false;if(!ready)paused=true}
for(let [id,k] of Object.entries({pattern:'k',model:'y',way:'n',mapButton:'n',rate:'x',start:' ',air:'f',final:'v',time:'t',met:'m',jet:'j',cam:'c',help:'h',resume:'h',pause:'p'}))$(id).onclick=e=>{e.target.blur();if(menuOpen&&['k','f','v','h','c','j','n'].includes(k))deck(false);change(k)}
$('hud').onpointerdown=e=>{
if(variant!==2&&cam===1&&$('panel').hidden&&!menuOpen&&clickDisplay(e))return
let unit=clamp(min(w/1290,h/730),.78,1.45),pad=round(clamp(w*.032,20,62))
if(ready&&!cam&&!formation&&!menuOpen&&$('panel').hidden&&e.clientY>h-pad*.86-34*unit&&e.clientX<pad+(w>514?484:345)*unit){change(e.clientX<pad+175*unit?' ':e.clientX<pad+350*unit?'j':'2');return}
drag=true};onpointerup=()=>drag=false;onpointermove=e=>{if(drag){look=clamp(look-e.movementX*.006,cam===1?-.22:-3.14,cam===1?.22:3.14);tilt=clamp(tilt+e.movementY*.005,cam===1?-.38:-1,cam===1?0:1)}}
let channels={},noiseBank,enabled=false,away=false
function silence(){
if(!audio)return
let t=audio.currentTime
gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.012)}
addEventListener('focus',()=>{away=false})
addEventListener('visibilitychange',()=>{away=!!document.hidden;if(away)silence()})
// Generate independent, seamless turbine, combustion and reheat recordings in memory.
// Cutoffs use seconds, so the character is stable across device sample rates.
function turbineBeds(rate,side){
let random=lcg(side<0?44187:75181),n=Math.round(rate*4.3),fade=Math.floor(rate*.14)
let layers=Array.from({length:3},()=>new Float32Array(n))
let slow=0,mid=0,broad=0,env=0,flutter=0,pressure=0,jitter=0,phase=0,fan=0,flame=0,hiss=0
let pole=f=>1-Math.exp(-2*PI*f/rate)
let [a,b,c,d,e,f,h,j]=[38,126,570,6,23,105,2300,970].map(pole)
for(let i=0;i<n+fade;i++){
 let x=random()*2-1,y=random()*2-1,z=random()*2-1
 slow+=a*(x-slow);mid+=b*(x-mid);broad+=c*(x-broad)
 env+=d*(y-env);flutter+=e*(z-flutter);jitter+=f*(y-jitter)
 pressure+=b*(z-pressure);hiss+=h*(y-hiss);flame+=j*(z-flame)
 phase+=2*PI*127*(1+.054*jitter+.115*env)/rate
 fan+=2*PI*774*(1+.039*flutter+.055*jitter)/rate
 let throb=clamp(1+5*env+3*flutter,.48,1.67)
 let core=(.58*sin(phase)+.22*sin(2*phase+.2)+.1*sin(5*phase)+.36*sin(fan)+.108*sin(2*fan)+.038*sin(3*fan))
 let crack=Math.max(0,pressure-.07)*Math.max(0,pressure-.07)
 let k=i%n,w=i<n?1:1-k/fade
 let bass=Math.tanh((3.35*(mid-slow)+.96*(broad-mid)+.052*(x-broad))*throb)
 let jetNoise=Math.tanh((4.5*pressure+1.04*(flame-pressure)+(.044+crack*24)*z)*throb)
 let whine=(core*.49+hiss*.27+2.15*(mid-slow))*(.94+2*env)
 layers[0][k]=layers[0][k]*(1-w)+w*bass
 layers[1][k]=layers[1][k]*(1-w)+w*whine
 layers[2][k]=layers[2][k]*(1-w)+w*jetNoise}
return layers}
let turbines=[]
let deckRecording
function connectTurbines(){
 let pcm=new Int16Array(decodeAsset('FLIGHTDECK_PCM').buffer)
 let fade=11025,len=pcm.length-fade,clip=audio.createBuffer(1,len,22050),d=clip.getChannelData(0)
 for(let i=0;i<len;i++){
 let t=min(1,i/fade)*PI*.5
 d[i]=(pcm[i]*sin(t)+(i<fade?pcm[i+len]*cos(t):0))/32768}
 let source=audio.createBufferSource(),volume=audio.createGain()
 source.buffer=clip;source.loop=true;volume.gain.value=0
 source.connect(volume);volume.connect(gain);source.start()
 deckRecording={rate:source.playbackRate,amp:volume.gain}

 for(let side of [-1,1]){
 let outlet=audio.createBiquadFilter();outlet.type='lowpass';outlet.Q.value=.39;outlet.frequency.value=6800
 let pan=audio.createStereoPanner?.()
 if(pan){outlet.connect(pan);pan.connect(gain)}else outlet.connect(gain)
 let bands=turbineBeds(audio.sampleRate,side).map(data=>{
 let b=audio.createBuffer(1,data.length,audio.sampleRate)
 let dest=b.getChannelData(0);dest.set(data.subarray(0,dest.length))
 let source=audio.createBufferSource(),volume=audio.createGain()
 source.buffer=b;source.loop=true;volume.gain.value=0;source.connect(volume);volume.connect(outlet)
 source.start();return {rate:source.playbackRate,volume:volume.gain}})
 turbines.push({side,bands,pan,cut:outlet.frequency})}}
function driveTurbines(t,out){
 let rear=out?clamp((camera.position.clone().sub(pos).normalize().dot(V(0,0,1).applyQuaternion(jet.quaternion))+1)*.5,0,1):.29
 let rpm=clamp(spool,0,1),powerDry=clamp(rpm/.86,0,1),wet=clamp((rpm-.86)/.14,0,1)
 let lit=dead?0:engineOn&&fuel>0?clamp(1-startTimer/3.2,0,1):clamp(rpm*3,0,1)
 let shaft=(.29+.71*Math.sqrt(powerDry))*(variant?1.135:1)*(.26+.74*lit)
 let field=variant===1&&engineOn&&fuel>0?lit*levels.motors*powerDry**3*(failedEngine?.52:1):0
 deckRecording.amp.setTargetAtTime(field*(out?.33+.64*rear:.105)*(.51+.21*wet),t,.11)
 deckRecording.rate?.setTargetAtTime(.83+.17*powerDry+.052*wet,t,.19)
 for(let {side,bands,pan,cut} of turbines){
 let drift=1+side*(.008+.0037*sin(t*1.72));let alive=failedEngine===side?0:lit*levels.motors
 if(variant===2){
 let pulse=(.5+.5*cos(beat+side*.13))**4
 cut.setTargetAtTime(out?1950+6400*jetFire:920+330*jetFire,t,.06)
 let roar=jetFire*(.44+.42*commandedPower())*(out?.65+.46*rear:.41)
 tune(0,(.11+.68*pulse)*strokeMix+roar,.56+.21*rpm+.24*jetFire)
 tune(1,.042*strokeMix+.15*roar,.41+rpm*.34+.37*jetFire)
 tune(2,.2*pulse*strokeMix+.54*roar,.42+.64*jetFire);continue}
 
 let intake=(.172+.169*powerDry)*(out?1.19-.6*rear:.52)
 let roar=(.047+.411*powerDry**1.8)*(out?.48+.66*rear:.51)*(variant?.91:1)
 let after=wet**.72*(out?.16+.32*rear:.167)
 let high=out?4600+5300*powerDry+2000*wet:850+510*powerDry
 cut.setTargetAtTime(high,t,.075)
 pan?.pan.setTargetAtTime(side*(out?.32:.14),t,.07)
 function tune(i,amp,pitch){
 let band=bands[i]
 band.volume.setTargetAtTime(amp*alive,t,dead?.012:i===2?.049:.085)
 band.rate?.setTargetAtTime(pitch*drift,t,side<0?.063:.088)}
 tune(0,roar,(variant?1.09:.95)*(.72+.32*powerDry))
 tune(1,intake,shaft)
 tune(2,after,(variant?1.06:.91)*(.92+.15*wet))}}
function buildAudio(){
audio=new AudioContext;gain=audio.createGain();gain.gain.value=0;gain.connect(audio.destination)
noiseBank=audio.createBuffer(1,4*audio.sampleRate,audio.sampleRate)
let samples=noiseBank.getChannelData(0),r=lcg(674)
for(let i=0;i<samples.length;i++)samples[i]=r()*2-1
connectTurbines();for(let id of ['alarm','roll','engine','windBed']){
let g=audio.createGain();g.gain.value=0;g.connect(gain)
let tonal=id==='alarm',src=tonal?audio.createOscillator():audio.createBufferSource()
let f
if(tonal){src.connect(g);f=src.frequency}
else{let filter=audio.createBiquadFilter();filter.type='lowpass';filter.Q.value=-3
src.buffer=noiseBank;src.loop=true;src.connect(filter);filter.connect(g);f=filter.frequency}
src.start();channels[id]=[g.gain,f]}}
function transient(kind,amount){
if(!enabled||!audio||away||paused||audio.state!=='running')return
let t=audio.currentTime,water=kind==='water',wheel=kind==='wheels'
let ignition=kind==='reheat',duration=ignition?.46:wheel?.27:water?1.64:1.13
for(let low of [true,false]){
let src=low&&!ignition?audio.createOscillator():audio.createBufferSource(),g=audio.createGain()
if(low&&!ignition){src.frequency.setValueAtTime(wheel?86:112,t);src.frequency.exponentialRampToValueAtTime(31,t+.19);src.connect(g)}
else{let filter=audio.createBiquadFilter();src.buffer=noiseBank;filter.type='lowpass'
if(ignition)src.start(t,low?.3:1.2);filter.frequency.setValueAtTime(ignition?(low?260:1650):water?2900:wheel?600:5400,t);filter.frequency.exponentialRampToValueAtTime(ignition?(low?64:240):water?520:130,t+duration)
src.connect(filter);filter.connect(g)}
g.connect(gain);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime((ignition?levels.motors:levels.effects)*amount*(ignition?(low?1.11:.31):(low?.36:.99)),t+(ignition?.053:.008))
g.gain.exponentialRampToValueAtTime(.0001,t+duration*(low?.42:1))
bursts.add(src);if(!ignition)src.start(t);src.stop(t+duration+.02);src.onended=()=>{bursts.delete(src);g.disconnect()}}}
function mixAudio(){
if(!enabled||away||paused||ready||navOpen||document.hidden||dead&&(!crash||crash.t>2.6)){silence();return}
let t=audio.currentTime,out=cam===0,drive=dead?0:clamp((spool-.19)/.81,0,1)
gain.gain.setTargetAtTime(levels.master*(dead?.6:out?.62:.46),t,.038)
function voice(id,a,hz){a*=id==='alarm'?levels.alerts:id==='roll'?levels.effects:id==='windBed'?levels.airflow:levels.motors;let [g,f]=channels[id];g.setTargetAtTime(a,t,dead?.015:.055);f.setTargetAtTime(hz,t,.074)}
driveTurbines(t,out)
voice('engine',variant===2?0:drive*clamp(abs(commandedPower()-spool)*2.1,0,1)*(out?.051:.019),185+drive*720)
let rollNoise=crash?.slide&&!crash.water?.79:grounded&&!dead?.31:0
voice('roll',rollNoise*clamp(speed/55,0,1),75+min(80,speed))
voice('windBed',dead||grounded?0:clamp(speed/480,0,1)*.14,900+speed*2);voice('alarm',!dead&&!out&&!grounded&&!gearDown&&(stalled||terrainWarning||variant!==2&&agl<30)&&simTime%1<.32?.09:0,stalled?810:530)}
$('sound').onclick=async e=>{
e?.target?.blur()
if(!audio)buildAudio()
enabled=!enabled
$('sound').textContent=enabled?'AUDIO ON':'AUDIO OFF'
if(enabled){await audio.resume();mixAudio()}else{silence();await audio.suspend()}}
const axis=(a,b)=>(keys[a]||0)-(keys[b]||0)
function sweptStructures(previous){
let end=pos.clone(),n=max(1,Math.ceil(previous.distanceTo(end)/2))
for(let i=1;i<=n;i++){pos.copy(previous).lerp(end,i/n);if(urbanImpact())return true}
pos.copy(end);return false}
function lowContact(previous,dt){
let orient=attitude.clone().multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),alpha))
let width=variant?6.15:6.53
let points=[[0,-1,0,'belly'],[0,-.34,variant?-10.2:-11.4,'nose'],[0,-.17,7.6,'tail'],[-width,-.1,2,'left'],[width,-.1,2,'right'],[-1,-.84,4,'port'],[1,-.84,4,'starboard']]
let gear=extension>.25
if(gear)for(let l of legs)points.push([l.x,-2.32*extension,l.z*jet.scale.z,l.s?'main':'nosewheel'])
let end=pos.clone(),n=max(1,Math.ceil(previous.distanceTo(end)/2))
for(let j=1;j<=n;j++){
let center=previous.clone().lerp(end,j/n)
for(let [x,y,z,part] of points){
let q=V(x,y,z).applyQuaternion(orient).add(center)
let Y=surface(q.x,q.z)
if(q.y<75&&abs(q.x)<500&&abs(q.z)<1850){
let saved=pos.clone();pos.copy(q);let hit=baseHit();pos.copy(saved)
if(hit){strike('BASE COLLISION',false,true);return}}
let runway=abs(q.x)<30&&abs(q.z)<1650
if(q.y>max(0,Y)+(runway?.08:0))continue
if((part==='main'||part==='nosewheel')&&pos.y>previous.y&&runway)continue
let stepX=(surface(q.x+2,q.z)-surface(q.x-2,q.z))*.25
let stepZ=(surface(q.x,q.z+2)-surface(q.x,q.z-2))*.25
let inward=-flightReadings().velocity.dot(V(-stepX,1,-stepZ).normalize())
if(Y<=0){strike('WATER IMPACT',true);return}
if(part==='left'||part==='right'){
if(inward<5&&speed<170&&abs(roll)<.68&&bruised<.28){
damage=part==='left'?-1:1;bruised+=dt;rumble=.43
if(bruised<=dt)transient('hit',.36)
pos.y+=max(0,Y-q.y)*.72
continue}
strike('WING STRIKE',false,true);return}
if((part==='port'||part==='starboard')&&inward<4&&speed<150){
failedEngine=part==='port'?-1:1;rumble=.3;continue}
if((part==='nose'||part==='tail')&&abs(alpha+pitch)>.16){strike(part.toUpperCase()+' STRIKE',false,inward>10);return}
if(inward>10){strike('TERRAIN IMPACT',false,true);return}
if(part==='main'||part==='nosewheel'||part==='belly'){
touchdown();return}
}}
if(!dead&&!grounded&&agl<=1)touchdown()}

function ornithopterStep(dt){
 let powered=engineOn&&fuel>0&&!parking&&startTimer<=0
 if(keys.w||game.thrust>.01)level=false
 let up=keys[' ']||pressedPad[0],down=keys.b||game.brake>.3
 if(grounded&&powered&&(up||power>.06&&!ramp||liftCommand)){
  if(ramp){route=[];destination=null;level=false}
  grounded=landing=ramp=liftCommand=false;liftoff=true;gearTimer=0;spool=max(spool,.61)
 }
 if(grounded){
  if(ramp){spool=mix(spool,powered?power:0,dt*2);groundStep(dt,0)}
  else{power=0;speed=0;spool=mix(spool,powered?.15:0,dt*4)}
  liftRate=0;beat+=dt*spool*16;return
 }
 let previous=pos.clone(),targetLift=driveStep(dt,powered,up,down)

 if(liftoff){gearTimer+=dt;if(agl>12){liftoff=false;gearDown=false}}
 if(down&&speed<24&&agl<30)gearDown=true

 let old=liftRate
 liftRate+=clamp((targetLift-liftRate)*2.9,-13,17)*dt
 load=1+(liftRate-old)/(dt*9.81)
 bankRate=clamp((stickRoll*.91-roll)*3.6,-1.75,1.75)
 roll+=dt*bankRate;yaw+=dt*(pedal*1.13+sin(roll)*min(.74,39/max(1,speed)))
 pitch=mix(pitch,Math.atan2(liftRate,max(45,speed))*.8-(driveMode===0?.056*power:0),dt*3.7)
 alpha=0;attitude.setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
 wind.set(0,0,0)
 pos.x-=sin(yaw)*speed*dt;pos.z-=cos(yaw)*speed*dt;pos.y+=liftRate*dt
 let ground=surface(pos.x,pos.z)
 agl=pos.y-max(0,ground)
 terrainWarning=liftRate< -3&&agl<max(10,3+liftRate*liftRate/34-2.3*liftRate)
 if(!inWorld(pos.x,pos.z)){dead=true;reason='RANGE LIMIT';return}
 if(baseHit()||agl<240&&sweptStructures(previous)){strike('STRUCTURE IMPACT',false,true);return}
 if(agl<32)for(let blade of vanes){
 positionBlade(blade,clamp(speed/168,0,1),clamp((agl-2.4)/10,0,1))
 for(let radius of [.55,1]){
  let tip=V(blade.s*radius*blade.span,0,0).applyQuaternion(blade.pivot.quaternion).add(blade.pivot.position).applyQuaternion(attitude).add(pos)
  if(tip.y<max(0,surface(tip.x,tip.z))){strike('WING STRIKE',false,true);return}
 }}
 if(agl>1.25+1.15*extension)return
 if(ground<=0){strike('WATER IMPACT',true);return}
 let slope=max(abs(ground-surface(pos.x+3,pos.z)),abs(ground-surface(pos.x,pos.z+3)))
 if(extension<.97||speed>12||liftRate< -5||abs(roll)>.14||slope>.52){
 strike(extension<.97?'GEAR UP':'HARD LANDING',false,true);return}
 resetDrive();grounded=true;landing=liftoff=level=false;power=speed=liftRate=pitch=roll=bankRate=0
 attitude.setFromEuler(new T.Euler(0,yaw,0,'YXZ'));pos.y=ground+2.4;agl=2.4;load=1;transient('wheels',.26)
}

function step(dt){
if(dead)return
let rawR=clamp(axis('arrowleft','arrowright')+game.roll,-1,1),rawQ=clamp(axis('arrowdown','arrowup')+game.pitch,-1,1)
stickRoll=mix(stickRoll,rawR,dt*(abs(rawR)>.01?9:13))
stickPitch=mix(stickPitch,rawQ,dt*(abs(rawQ)>.01?7:13))
pedal=mix(pedal,clamp(axis('a','d')+game.pedal,-1,1),dt*7)
braking=mix(braking,max(keys.b?1:0,game.brake),dt*9)
airBrake=mix(airBrake,braking,dt*3.2)
rumble*=Math.exp(-dt*4.6)
routeProgress();let r=stickRoll,q=stickPitch
if(rawR||rawQ)level=false
power=clamp(power+(axis('w','s')+game.thrust)*(boostMode?.64:.39)*dt,0,1)
simTime+=dt;legTime+=dt;weatherMix=mix(weatherMix,weather,1-Math.exp(-dt*.53))
let info=craft(),at=atmosphereAt(pos.y),rho=at.density,m=speed/at.sound
let dyn=.5*rho*speed*speed,wingLoading=info.mass*9.81/info.area
let authority=clamp(sqrt(dyn/15000),.21,1)
startTimer=max(0,startTimer-dt);fuel=max(0,fuel-(engineOn?dt:0)*(.19+(variant===2?(thrustHeld()?7.6:4.7)*jetFire:0)+1.66*spool**2+6.8*clamp((spool-.86)/.14,0,1))/info.usable)
let wasDry=spool<.9;if(variant!==2)spool=mix(spool,fuel>0&&engineOn?(parking?.125*(1-startTimer/3.2):commandedPower()):0,dt*(commandedPower()>spool?(boostMode?1.25:.873):1.6))
if(variant!==2&&wasDry&&spool>=.9)transient('reheat',cam===0?.73:.24);extension=clamp(extension+(gearDown?dt:-dt)*(variant===2?.86:boostMode?.73:.28),0,1)
if(variant===2){ornithopterStep(dt);return}
if(grounded){groundStep(dt,q);if(landing)rollout+=speed*dt;return}
if(liftoff){gearTimer+=dt;if(pos.y>52&&gearTimer>2.5){gearDown=liftoff=false}}
let groundEffect=clamp(1-agl/13,0,1)
peak=max(peak,load);let gCeiling=(variant?7.5:9)*(damage?.67:1)
let desired=level?1+clamp(-pitch*speed*.147,-2.5,4.5):cos(pitch)+q*(q>0?gCeiling-1:4)
if(liftoff&&q>=0)desired=1.28
if(q>0)desired=mix(desired,min(desired,1+.39*q),clamp(extension*1.4,0,1))
if(q<0)desired=mix(desired,1+.34*q,clamp(extension*1.4,0,1))
let maxLift=(damage?.78:1)*dyn*(1.42+.32*extension)/wingLoading
let ratio=desired/maxLift
buffet=mix(buffet,clamp((ratio-.78)*2.8,0,1),dt*5)
if(ratio>1.14)stalled=true
if(ratio<.84)stalled=false
let target=clamp(desired,-maxLift*.64,maxLift)*(stalled?.67:1)
if(weatherMix)target+=.069*clamp((pos.y-25)/230,0,1)*weatherMix*(noise(pos.x/90,pos.z/90)-.5)
load=mix(load,target,dt*5.06)
loadTime=clamp(loadTime+dt*(load>5.5?(load-5.5)*.154:-.48),0,1)
alpha=mix(alpha,clamp((desired*wingLoading/dyn-.16*extension)/4.76,-.185,stalled?.43:.316),dt*4.5)
bankRate=mix(bankRate,level?clamp(-roll*3,-2,2):(r*(variant?3.14:2.87)*(damage?.55:1)-damage*.28-failedEngine*.08)*authority*(1-.36*extension)*(1-.36*buffet)/(1+.22*max(0,m-.8)),dt*5.25)
let forward=V(0,0,-1).applyQuaternion(attitude),up=V(0,1,0).applyQuaternion(attitude),right=V(1,0,0).applyQuaternion(attitude)
let transonic=Math.exp(-(((m-1.075)/.184)**2))
let cd=(damage?.020:0)+.0178+.0067*transonic+.0027*clamp((m-.87)*3,0,1)+.0305*extension+(stalled?.092:0)+airBrake*.093
let drag=dyn/wingLoading*(cd+.102*(1-.27*groundEffect)*(load*wingLoading/dyn)**2)*9.81
let thrust=engine(rho,m)*(failedEngine?.52:1)
let velocity=forward.clone().multiplyScalar(speed+dt*(thrust-drag)).addScaledVector(up,9.81*load*dt).addScaledVector(right,-pedal*12*authority*dt)
velocity.y-=dt*9.81
speed=clamp(velocity.length(),24,variant?588:774)
let dir=velocity.normalize()
attitude.premultiply(new T.Quaternion().setFromUnitVectors(forward,dir)).multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),(bankRate+buffet*.07*sin(simTime*12)+(stalled?.24:0))*dt)).normalize()
let angles=new T.Euler().setFromQuaternion(attitude,'YXZ');pitch=angles.x;yaw=angles.y;roll=angles.z
wind.set(weatherMix*(5+3*sin(simTime*.32)),weatherMix*(noise(pos.x/190,pos.z/190)-.5)*2,weatherMix*1.7)
let shear=clamp((pos.y-18)/220,0,1)
let previous=pos.clone();pos.addScaledVector(dir,dt*speed).addScaledVector(wind,dt*shear)
terrainWarning=false
for(let sec=.5;sec<=4;sec+=.5){
let x=pos.x+(dir.x*speed+wind.x*shear)*sec,z=pos.z+(dir.z*speed+wind.z*shear)*sec
if(inWorld(x,z)&&pos.y+(dir.y*speed+wind.y*shear)*sec-max(0,surface(x,z))<(surface(x,z)<=0?26:68)){terrainWarning=true;break}}
if(!inWorld(pos.x,pos.z)){dead=true;reason='RANGE LIMIT';return}
agl=pos.y-max(0,surface(pos.x,pos.z))
if(agl<240&&sweptStructures(previous)){strike('BUILDING IMPACT',false,true);return}
if(baseHit()){strike('BASE COLLISION',false,true);return}
if((agl<26||abs(pos.x)<500&&abs(pos.z)<1850&&agl<74)&&!(liftoff&&pos.y>previous.y&&overStrip()))lowContact(previous,dt)
}
let ready=true,last=performance.now()
addEventListener('keydown',e=>{if(!navOpen&&!menuOpen&&$('panel').hidden&&e.target?.tagName!=='BUTTON'&&['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright',' ','b'].includes(e.key.toLowerCase()))ready=false})
$('pause').onclick=()=>{if(menuOpen||!$('panel').hidden)return;if(ready)ready=false;else change('p')}
function headDip(){return .024+.077*extension*clamp(alpha/.135,0,1)}
const eyeShift={x:0,y:0}
let rangePage=0,statusPage=0
function clickDisplay(e){
 let k=max(min(w/1672,1.18*h/941),h/941),mag=1+1.12*abs(Math.tan(look))
 let x=((e.clientX-w*.5)/k-904*Math.tan(look)-eyeShift.x)/mag+836
 let y=((e.clientY-h*.5)/k+904*Math.tan(tilt)-eyeShift.y)/mag+470
 if(abs(y-(variant?764:807))>101)return false
 if(abs(x-(variant?472:466))<107){rangePage=(rangePage+1)%3;return true}
 if(abs(x-(variant?1193:1206))<101){statusPage=(statusPage+1)%3;return true}
 return false
}
function duneConsole(c,hdg){
 c.save()
 let amber='#ffc371',mint='#b2f1d2'
 c.fillStyle='#091213';c.fillRect(0,0,1056,384)
 c.translate(528,384);c.scale(3,3)
 function text(v,x,y,size,color=amber){
 c.font='bold '+size+'px Menlo, monospace';c.fillStyle=color;c.textAlign='center';c.fillText(v,x,y)}
 c.shadowColor='#ff98005e';c.shadowBlur=5
 text('ORNITHOPTER    /    '+driveLabel(),0,-103,12)
 for(let [x,t,v] of [[-102,'KNOTS',gauges.ias],[0,'VERT  M/S',(liftRate>=0?'+':'')+liftRate.toFixed(1)],[102,'AGL  FT',gauges.rad]]){
 text(t,x,-80,10,'#b8afa0');text(v,x,-56,21,mint)}
 text('HDG '+String(hdg).padStart(3,'0')+'°     '+(extension>.99?'GEAR DN':extension>.01?'TRANSIT':'GEAR UP')+'     FUEL '+round(fuel*100)+'%',0,-27,12)
 c.restore()
}

function pilot(c,hdg){
c.save()
let k=max(min(w/1672,1.18*h/941),h/941)
c.translate(w*.5-836*k,h*.5-470*k);c.scale(k,k)
let dx=904*Math.tan(clamp(look,-1.16,1.16))+eyeShift.x
let dy=-904*Math.tan(clamp(tilt,-1,1))+eyeShift.y
c.translate(dx,dy)

let extra=abs(Math.tan(look))*1.12
c.translate(836,470);c.scale(1+extra,1+extra);c.translate(-836,-470)
const offset=variant?107:0
// Both the sight and the opening in the panel use the artwork's coordinates.
function aperture(){
if(variant){
 c.moveTo(641,238);c.lineTo(666,214);c.quadraticCurveTo(670,210,677,210)
 c.lineTo(984,210);c.quadraticCurveTo(993,210,998,215);c.lineTo(1022,238)
 c.lineTo(978,501);c.lineTo(885,501);c.lineTo(876,458)
 c.lineTo(795,458);c.lineTo(785,501);c.lineTo(682,501)
}else{
 c.moveTo(635,387);c.lineTo(690,330);c.quadraticCurveTo(696,324,704,324)
 c.lineTo(966,324);c.quadraticCurveTo(974,324,980,330)
 c.lineTo(1031,385);c.lineTo(1017,561);c.lineTo(995,561)
 c.lineTo(979,612);c.lineTo(906,612);c.lineTo(891,589)
 c.quadraticCurveTo(888,584,881,584);c.lineTo(786,584)
 c.quadraticCurveTo(779,584,775,590);c.lineTo(761,612);c.lineTo(687,612)
 c.lineTo(674,561);c.lineTo(650,561)
}
c.closePath()}
c.save();c.shadowBlur=0
let localSun=lighting.clone().applyQuaternion(camera.quaternion.clone().invert())
let brightness=clamp(.84+.24*localSun.y-.19*nightMix-.47*blackSky-.23*rainStrength+.055*localSun.z,.26,1.13)
let warmth=round(26*dawnMix+35*nightMix)
c.filter='brightness('+round(brightness*100)+'%) sepia('+warmth+'%) saturate('+(100+warmth)+'%)'
if(variant&&hornet.naturalWidth)c.drawImage(hornet,0,0,1672,941)
else if(panelPic.naturalWidth){
 c.save();c.beginPath();c.rect(0,0,1672,941);aperture();c.clip('evenodd')
 c.drawImage(panelPic,0,0,1672,941);c.restore()}
c.filter='none'
let sideLight=(1-blackSky)*(1-rainStrength)*clamp(abs(localSun.x)*.15+max(0,-localSun.z-.6)*.21,0,.18)
let gx=836+localSun.x*1010,gy=470-localSun.y*930
let light=c.createRadialGradient(gx,gy,10,gx,gy,782)
light.addColorStop(0,'rgba(255,229,185,'+sideLight+')');light.addColorStop(1,'rgba(255,226,197,0)')
c.fillStyle=light;c.fillRect(-1050,-900,3820,2800)
// Recessed optical housing under the combiner, behind its retaining clamps.
c.save();c.beginPath();aperture();c.clip()
let rimY=variant?455:581
let lip=c.createLinearGradient(0,rimY,0,rimY+31)
lip.addColorStop(0,'#4b5053');lip.addColorStop(.12,'#272b30');lip.addColorStop(1,'#090d10')
c.beginPath();c.moveTo(652,rimY-13);c.quadraticCurveTo(835,rimY+11,1018,rimY-13)
c.lineTo(1018,630);c.lineTo(652,630);c.closePath()
c.fillStyle=lip;c.fill();c.strokeStyle='#697277';c.lineWidth=1.6;c.stroke()
let coat=c.createLinearGradient(0,320-offset,0,rimY)
coat.addColorStop(0,'rgba(159,231,223,.072)');coat.addColorStop(.46,'rgba(9,61,55,.121)');coat.addColorStop(1,'rgba(9,60,61,.068)')
c.fillStyle=coat;c.fillRect(620,200,420,420)
c.restore()
c.beginPath();aperture();c.lineJoin='round';c.lineWidth=variant?2.6:1.45
c.strokeStyle=variant?'rgba(160,194,187,.52)':'rgba(135,182,172,.34)';c.stroke()
c.restore()

c.globalAlpha=clamp(levels.light*(evening?.76:1),.32,1);const green=levels.light>1.05?'#c0ffcb':'#87ff9d'
c.font='19px Menlo';c.textAlign='center';c.textBaseline='middle';c.shadowColor='#073a18';c.shadowBlur=4;c.strokeStyle=c.fillStyle=green;c.lineWidth=2
let isSight=true
function t(a,x,y){
if(isSight){
 c.save();c.strokeStyle='rgba(1,26,14,.88)';c.lineWidth=3.45;c.shadowBlur=0;c.strokeText(String(a),x,y);c.restore()}
c.fillText(a,x,y)}
function path(...a){c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.stroke()}
function circle(x,y,r){c.beginPath();c.arc(x,y,r,0,2*PI);c.stroke()}
let {alt,ias}=gauges
c.save();c.beginPath();aperture();c.clip();c.translate(0,-offset)
c.lineWidth=2;c.lineJoin='round';c.shadowBlur=2
c.font='bold 18px Menlo,monospace'
c.strokeRect(660,429,62,30);t(ias,691,444)
c.strokeRect(940,429,66,30);t(alt,973,444)
t(String(hdg).padStart(3,'0'),836,346)
path(830,363,836,356,842,363)
for(let k=-12;k<=12;k++){let n=(hdg+k+360)%360;if(n%5===0)path(836+k*9,367,836+k*9,n%10?372:376)}
c.font='bold 14px Menlo,monospace'
c.textAlign='left'
t('M '+mach().toFixed(2),674,480);t(load.toFixed(1)+' G',674,503);t('α '+(alpha*57.296).toFixed(1),674,526)
c.textAlign='right'
t('R '+gauges.rad,990,480)
t(String(round(gauges.vs/10)*10),987,503);t('FPM',982,526)
c.textAlign='center'

let optical=h*.5/Math.tan(camera.fov*PI/360)/k/(1+extra)
let glassY=470+(variant?107:0),sx=dx/(1+extra),sy=dy/(1+extra)
let inv=camera.quaternion.clone().invert()
function projectDir(vec){
let p=vec.clone().applyQuaternion(inv),f=optical/max(.001,-p.z)
return [836-sx+p.x*f,glassY-sy-p.y*f]}
let [nx,ny]=projectDir(V(0,0,-1).applyQuaternion(jet.quaternion))
let [u,v]=projectDir(gauges.velocity),x=clamp(u,753,909),y=clamp(v,399,variant?516:526)
let hasMarker=gauges.gs>4
let showNose=nx>=750&&nx<=911&&ny>=385&&ny<=531
c.save();c.beginPath();c.rect(730,381,200,variant?142:156)
if(hasMarker){c.moveTo(x+12,y);c.arc(x,y,12,0,2*PI);c.closePath()}
c.clip('evenodd')
for(let angle=-85;angle<=85;angle+=5){
let p=angle*PI/180;if(abs(p-pitch)>.42)continue
let direction=V(-sin(yaw)*cos(p),sin(p),-cos(yaw)*cos(p)),right=V(cos(yaw),0,-sin(yaw))
for(let sign of [-1,1]){
let [a,b]=projectDir(direction.clone().addScaledVector(right,.027*sign))
let [X,Y]=projectDir(direction.clone().addScaledVector(right,(angle?.061:.112)*sign))
let tx=X+(X-a)*.41,ty=Y+(Y-b)*.41
if(angle&&(max(b,Y)<385||min(b,Y)>533))continue
c.setLineDash(angle<0?[5,4]:[])
path(a,b,X,Y)
if(angle&&tx>=741&&tx<=915&&ty>=391&&ty<=(variant?516:527)&&
 (!hasMarker||abs(tx-x)>28||abs(ty-y)>20)&&(!showNose||abs(tx-nx)>25||abs(ty-ny)>15)){
 c.setLineDash([]);t(abs(angle),tx,ty)}
}}
c.restore()
if(showNose)path(nx-16,ny,nx-6,ny,nx,ny-5,nx+6,ny,nx+16,ny)
if(hasMarker){
 c.save();if(x!==u||y!==v)c.setLineDash([3,3])
 circle(x,y,8);path(x-19,y,x-8,y);path(x+8,y,x+19,y);path(x,y-8,x,y-16);c.restore()}
c.save();c.translate(836,variant?485:499);c.lineWidth=1.5
for(let deg of [-45,-30,-15,0,15,30,45]){
let z=deg*PI/180;path(61*sin(z),61*cos(z),67*sin(z),67*cos(z))}
let z=clamp(roll,-PI/4,PI/4)
c.rotate(-z);path(-4,53,0,59,4,53);c.restore()
c.restore()

isSight=false
if(variant){
c.fillStyle='#d5f78e';c.font='18px Menlo';t('UHF 305.00',800,637);t(round(fuel*100)+'% FUEL',891,700);t('A '+(alpha*57.296).toFixed(1),890,746);t(round(wind.length()*1.944)+' KT',890,792);t(level?'LVL':'NAV',883,839)
}else{c.font='21px Menlo';c.fillStyle='#ffc278';t('UHF  305.00',855,725);t('VHF  124.50',855,793)}
c.save();if(variant){c.translate(472,764);c.scale(1.06,1.13);c.translate(-466,-809)}c.beginPath();c.rect(359,708,214,201);c.clip();c.translate(466,809);c.save();c.rotate(yaw);let range=[25,10,5][rangePage],magnify=90/(1852*range*.002);c.scale(magnify,magnify);if(chart.naturalWidth)c.drawImage(chart,(-424000-pos.x)*.002,(-464000-pos.z)*.002,2400,1800);localChart(c,.002,75000);traceRoute(c,x=>(x-pos.x)*.002,z=>(z-pos.z)*.002);c.fillStyle="#ffcb68";c.fillRect(-pos.x*.002-2,-pos.z*.002-5,4,11);c.restore();c.strokeStyle='#9edbd2';c.globalAlpha=.55;circle(0,0,45);circle(0,0,90);c.globalAlpha=1;c.strokeStyle='#fff';path(-9,5,0,-12,9,5,0,1,-9,5);c.fillStyle=green;c.font='15px Menlo';t(destination?destination[0].toUpperCase().slice(0,17):'MAP  '+range+' NM',0,-84);t('HDG '+hdg+(destination?'   '+range+' NM':''),0,85);c.restore()
if(!variant){c.save();c.translate(1415,758);c.strokeStyle='#fff8dd';c.lineWidth=3;c.rotate(alt*PI/500);path(0,7,0,-42);c.restore()
}
if(variant){c.translate(1193,764);c.scale(1.08,1.1)}else c.translate(1206,803);c.fillStyle=c.strokeStyle=green;c.font='17px Menlo'
if(statusPage){
 c.font='16px Menlo';c.lineWidth=1.6
 if(statusPage===1){
 t('FLIGHT CONTROLS',0,-76)
 for(let [i,text,value] of [[0,'PITCH',stickPitch],[1,'ROLL',stickRoll],[2,'YAW',pedal],[3,'BRK',airBrake]]){
 let y=-40+i*28;t(text,-58,y);path(-20,y,81,y);let x=30+value*50;path(x,y-7,x,y+7)}
 t(extension>.99?'GEAR DOWN':extension>.01?'GEAR MOVING':'GEAR UP',0,76)
 }else{
 let ref=destination||['KUTAISI',0,0],x=ref[1]-pos.x,z=ref[2]-pos.z,r=Math.hypot(x,z)
 t('NAVIGATION',0,-76);t(ref[0].toUpperCase().slice(0,18),0,-46)
 t('BRG  '+String(round(Math.atan2(x,-z)*180/PI+360)%360).padStart(3,'0')+'°',0,-16)
 t((r/1852).toFixed(1)+' NM',0,11);t(speed>1?'ETE  '+(r/speed/60).toFixed(1)+' MIN':'ETE   --',0,40)
 t('WIND  '+round(wind.length()*1.944)+' KT',0,71)}
 c.restore();return}
t('ENGINE   1    2',0,-73)
for(let s of [-1,1]){
let x=s*48,failed=failedEngine===s
let rpm=failed?0:engineOn&&fuel>0?(.55+.45*spool)*clamp(1-startTimer/3.2,0,1):spool
c.save();if(failed)c.strokeStyle=c.fillStyle='#ffc373'
c.beginPath();c.arc(x,-15,33,2.25,2.25+4.9*rpm);c.stroke();t(round(100*rpm),x,-15);c.restore()}
t(failedEngine?'ENG FAIL':'RPM %',0,35);t('THR   '+round(commandedPower()*100)+' %',0,59);t((variant===2?'VTOL':spool>.9?'A/B':level?'LVL':'NORM')+'  F '+round(fuel*100)+'%',0,83)
c.restore()
}
const circuitLegs=[
 ['UPWIND',0,-5000,1600,245],['CROSSWIND',-5600,-5500,1650,230],['DOWNWIND',-6000,5300,1600,205],['BASE',-2000,8500,1300,175],['FINAL',0,5500,790,163],['RUNWAY 36',0,1330,60,152]]
var circuit=-1
function routeProgress(){
advanceRoute();if(circuit<0||!destination||dead)return
let [label,x,z]=destination
if(circuit<5&&Math.hypot(pos.x-x,pos.z-z)<(circuit===4?720:1430)){destination=circuitLegs[++circuit];if(circuit>=3)approach=true}}
function drawPlan(c,px,py){
traceRoute(c,px,py)
if(circuit<0)return
c.save();c.lineWidth=2.3;c.strokeStyle='#69f4de';c.beginPath();c.moveTo(px(0),py(1550))
for(let [,x,z] of circuitLegs)c.lineTo(px(x),py(z));c.stroke()
for(let [i,[label,x,z]] of circuitLegs.entries()){
c.fillStyle=i<circuit?'#46b6ab':'#f4fbf6';c.beginPath();c.arc(px(x),py(z),4,0,2*PI);c.fill()}
c.restore()}
function appInstrument(c){
let {s,d,vertical,horizontal,valid,closure,flare,threshold}=finalPath()
if(!valid)return false
let offset=clamp(horizontal/2.5,-1,1),slope=clamp(vertical/.8,-1,1)
let scale=clamp(min(w/1340,h/780),.72,1.14)
let x=cam===1?w*.19:w-96*scale-w*.015,y=cam===1?h*.45:h-127*scale
c.save();c.translate(x,y);c.scale(scale,scale)
c.fillStyle='rgba(5,17,26,.48)';c.beginPath();c.roundRect(-76,-99,152,199,9);c.fill()
c.strokeStyle='#c2d2d6';c.lineWidth=1.35;c.fillStyle='#dae9ec';c.textAlign='center';c.font='bold 12px Menlo'
c.fillText('RWY '+(s>0?'36':'18')+'    '+(threshold/1852).toFixed(1)+' NM',0,-79)
c.beginPath()
for(let k=-2;k<=2;k++)for(let side of [0,1]){let i=side?0:k*24,j=side?k*24:0;c.moveTo(i+2.5,j);c.arc(i,j,2.5,0,PI*2)}
c.stroke();c.strokeStyle='#71ffe2';c.lineWidth=2.7;c.beginPath()
let hOff=-offset*49,vOff=slope*49
c.moveTo(hOff,-58);c.lineTo(hOff,58);c.moveTo(-58,vOff);c.lineTo(58,vOff);c.stroke()
c.fillStyle=abs(pos.x)<6?'#71ffe2':'#ffd179'
c.fillText(abs(pos.x)<3?'CENTER':round(abs(pos.x))+' M '+(s*pos.x>0?'RIGHT':'LEFT'),0,73)
c.fillStyle=abs(vertical)<.21?'#71ffe2':'#ffd179'
c.fillText(flare?'FLARE':(3+vertical).toFixed(1)+'°  '+(abs(vertical)<.21?'ON PATH':vertical>0?'HIGH':'LOW'),0,90)
c.font='bold 11px Menlo';c.fillText('TARGET  '+(variant?155:165)+' KIAS',0,-61)
c.restore();return true}
function getVerdict(){
let t=touchdownInfo
if(!t)return ''
let quality=round(clamp(100-max(0,t.sink-180)*.043-t.offset*1.85-max(0,abs(t.run-320)-130)*.031-max(0,abs(t.knots-155)-9)*.43,0,100))
return (circuit===5?'CIRCUIT COMPLETE':circuit>=0?'CIRCUIT SHORTENED':'LANDING')+'   '+quality+' / 100'}
let tapeHUD=true
function flightTapes(c,hdg){
 let s=clamp(min(w/1340,h/770),.65,1.7),X=w/2,Y=h*.39,edge=min(w*.342,w/2-84*s)
 c.save();c.translate(X,Y);c.scale(s,s)
 c.globalAlpha=min(1,levels.light);c.strokeStyle=c.fillStyle='#fffefd';c.shadowBlur=3;c.shadowColor='#051222';c.shadowOffsetY=1;c.lineWidth=1.45
 c.textBaseline='middle';c.textAlign='center'
 function label(v,x,y,size=14,bold=500){c.font=bold+' '+size+'px Arial, sans-serif';c.save();c.strokeStyle='#051525a8';c.lineWidth=2.25;c.lineJoin='round';c.strokeText?.(String(v),x,y);c.restore();c.fillText(String(v),x,y)}
 function line(...v){c.beginPath();for(let i=0;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.save();c.lineWidth=3.2;c.strokeStyle='#07142777';c.stroke();c.restore();c.stroke()}
 let stepPx=h/(2*s*Math.tan(camera.fov*PI/360))
 let forward=V(0,0,-1).applyQuaternion(camera.quaternion)
 let horizon=Math.asin(clamp(forward.y,-1,1))
 let orient=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ')
 let center=(h*.5-Y)/s
 c.save();c.rotate(0)
 c.translate(0,center);c.rotate(orient.z*-1)
 for(let a=-85;a<=85;a+=5){
 let n=a*PI/180-horizon;if(abs(n)>.37)continue
 let y=-Math.tan(n)*stepPx
 if(abs(y+center)>153)continue
 c.save();c.globalAlpha*=.77*(1-clamp((abs(y+center)-107)/46,0,1))
 if(a<0)c.setLineDash([7,5])
 for(let side of [-1,1]){
 let x=a?68:104;line(side*22,y,side*x,y,side*x,y+(a<0?-5:5))
 if(a)label(a,side*(x+18),y,13)}
 c.restore()}
 c.restore()
 line(-28,0,-8,0,0,5,8,0,28,0)
 if(!grounded&&speed>20){
 let q=gauges.velocity.clone().normalize().applyQuaternion(camera.quaternion.clone().invert())
 if(q.z<-.1){
 let x=-stepPx*q.x/q.z,y=center+stepPx*q.y/q.z
 if(abs(x)<220&&abs(y)<181&&Math.hypot(x,y)>14){
 c.beginPath();c.arc(x,y,7,0,2*PI);c.stroke();line(x-20,y,x-7,y);line(x+7,y,x+20,y);line(x,y-7,x,y-15)}}}
 for(let side of [-1,1]){
 let i=side<0,x=side*edge/s,value=i?gauges.ias:gauges.alt,step=i?10:100
 c.save();c.translate(x,0)
 label(i?'IAS   KT':'ALT   FT',0,-123,14,650)
 for(let j=-6;j<=6;j++){
 let num=floor(value/step)+j,y=(value/step-num)*18
 if(num<0||abs(y)<25||abs(y)>102)continue
 c.globalAlpha=.85-abs(y)*.003;line(-side*49,y,-side*(num%5?42:34),y)
 if(num%5===0)label(num*step,side*2,y,13)}
 c.globalAlpha=min(1,levels.light)
 line(side*55,-19,-side*45,-19,-side*45,-7,-side*53,0,-side*45,7,-side*45,19,side*55,19)
 label(i?String(value).padStart(3,'0'):value,0,2,28,700)
 label(i?'M  '+mach().toFixed(2):(load>=0?'+':'')+load.toFixed(1)+' G',0,127,16)
 label(i?'AOA  '+(alpha*57.3).toFixed(1)+'°':'VSI  '+round(gauges.vs/10)*10,0,151)
 label(i?(variant===2?(driveMode===1?driveLabel():driveMode===2?driveLabel():'LIFT  '+round(spool*100)+'%'):grounded&&!landing?'ROT  '+(variant?148:140)+' KT':'THR  '+round(commandedPower()*100)+'%'):'R  '+gauges.rad+' FT',0,175,14,650)
 c.restore()}
 c.save();c.translate(0,-Y/s+42)
 for(let i=-20;i<=20;i++){let a=(360+hdg+i)%360;if(a%5||abs(i)<5)continue;line(i*8,0,i*8,a%10?6:10);if(!(a%10))label(String(a).padStart(3,'0'),i*8,24,13)}
 label(String(hdg).padStart(3,'0')+'°',0,5,18,700)
 line(-6,17,0,12,6,17)
 if(destination)label('▼',clamp((Math.atan2(destination[1]-pos.x,pos.z-destination[2])*180/PI-hdg+540)%360-180,-20,20)*8,-12,12)
 c.restore()
 let state=gearDown?(extension>.995?'GEAR DOWN':'EXTENDING'):extension>.005?'RETRACTING':''
 c.translate(0,(h-Y)/s-33)
 label([state,airBrake>.25?(variant===2&&speed<10?'DESCENT':'BRAKE'):'',variant===2?driveLabel():spool>.9?'A/B':'','FUEL  '+round(fuel*100)+'%'].filter(Boolean).join('     ·     '),0,0,13,650)
 c.restore()}
function precip(c){
 if(rainStrength<.005)return
 let rng=lcg(361),stretch=min(speed/240,1)
 c.save();c.globalAlpha=rainStrength;c.lineWidth=1.05
 let time=simTime
 for(let i=0;i<340;i++){
 let a=rng(),x=(rng()+time*.037)%1*w,y=(rng()+time*(.51+a*.32))%1*h
 let dx=(x-w/2)*.071*stretch+2,dy=7+a*10+(y-h/2)*.077*stretch
 c.strokeStyle='rgba(215,234,245,'+(.04+.17*a)+')'
 c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke()
 if(cam===1&&i<95){let px=rng()*w,py=(rng()+time*(.018-stretch*.059)+5000)%1*h
 if(abs(px-w*.5)<w*.145)continue
 c.beginPath();c.ellipse(px,py,1+2*a,3+6*a,0,0,PI*2);c.strokeStyle='#cfecff55';c.save();c.lineWidth=3.2;c.strokeStyle='#07142777';c.stroke();c.restore();c.stroke()}}
 c.restore()}

function flightOverlay(c,hdg){if(tapeHUD&&!ready&&w>=690&&h>=415){flightTapes(c,hdg);return}
let W=w,H=h,S=clamp(min(W/1290,H/730),.78,1.45),pad=round(clamp(W*.032,20,62))
function txt(str,x,y,size,color='#f4f9ff',weight=600,font='Menlo,monospace'){
c.fillStyle=color;c.font=weight+' '+size+'px '+font;c.fillText(str,x,y)}
function line(x,y,X,Y,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
c.save()
let ink='#ffca68',ice='#bcd8e6',aqua='#82efd8',sans='-apple-system,Arial,sans-serif'
let grad=c.createLinearGradient(0,H,0,H-min(H*.39,ready?300*S:176*S))
grad.addColorStop(0,'rgba(4,12,20,.86)');grad.addColorStop(1,'rgba(4,12,20,0)')
c.fillStyle=grad;c.fillRect(0,0,W,H)
c.textAlign='left';c.textBaseline='alphabetic';c.shadowColor='#07121f';c.shadowBlur=4
c.save();c.translate(pad,H-pad*.86);c.scale(S,S)
if(ready){
if(variant===2&&w>565){txt('SHIFT  BURST     ENTER  JETS     Q  GLIDE     E  SWEEP',0,-118,13,'#fff',600)}
if(variant===2)txt('Inspired by Frank Herbert\u2019s Dune and the Dune films of Denis Villeneuve',0,w>565?-144:-112,11,ice,500)
txt(circuit>=0?'TRAFFIC PATTERN     /     KUTAISI':route.length?'VALLEY TOUR     /     KUTAISI':'KUTAISI     /     RUNWAY 36',0,-90,12,ink)
txt(variant===2?'Dune Ornithopter':variant?'F/A-18C Hornet':'F-15C Eagle',-2,-42,43,'#fff',700,sans)
c.shadowBlur=0;c.fillStyle=ink;c.fillRect(0,-21,62,23)
txt('SPACE',10,-5,13,'#101a23',800);txt(variant===2?'Lift off':'Take off',76,-4,17,'white',600,sans)
line(171,-21,171,2,'#ffffff60')
if(w>514){line(350,-21,350,2,'#ffffff60');txt('2',370,-5,14,ink,700);txt('Coastal run',389,-5,15,'#e6eff4',500,sans)}
txt('J',193,-5,14,ink,700);txt('Change aircraft',212,-5,15,'#e6eff4',500,sans)
}else{
let inAir=!grounded,values=[['KIAS',gauges.ias],['FT MSL',gauges.alt],['FT AGL',gauges.rad]]
for(let i=0;i<3;i++){let x=i*111
txt(values[i][0],x,-51,11,ice);txt(String(values[i][1]),x-1,-17,30,'#fff',650,sans)
if(i<2)line(x+92,-49,x+92,-18,'#ffffff59')}
txt('M '+mach().toFixed(2),0,3,12,ice);txt(load.toFixed(1)+' G',70,3,12,ice)
txt('THR '+round(commandedPower()*100)+'%',143,3,12,spool>.9?ink:ice);txt('FUEL '+round(fuel*100)+'%',232,3,12,fuel<.15?ink:ice)
if(gearDown||extension>.01){
let locked=extension>=.999&&gearDown
for(let i=0;i<3;i++){c.fillStyle=locked?aqua:ink;c.fillRect(i*8,-85,5,9)}
txt(locked?'GEAR DOWN':gearDown?'EXTENDING':'RETRACTING',32,-76,11,locked?aqua:ink)
if(inAir)txt((gauges.vs>0?'+':'')+gauges.vs+' FPM',144,-76,11,ice)
}
}
c.restore()
if(!ready&&!paused){
c.save();c.translate(W/2,35*S);c.scale(S,S)
c.textAlign='center';c.shadowBlur=5;c.shadowColor='#061223'
for(let j=-25;j<=25;j++){
let n=(hdg+j+360)%360
if(n%5||abs(j)<6)continue
line(j*6,-6,j*6,n%10?-2:1,'#ffffffcf',1.4)
if(n%10===0)txt(String(n).padStart(3,'0'),j*6,16,11)}
txt(String(hdg).padStart(3,'0')+'°',0,6,18,'white',700)
line(-21,12,21,12,ink,2)
if(destination){let course=Math.atan2(destination[1]-pos.x,pos.z-destination[2])*180/PI
txt('▼',clamp((course-hdg+540)%360-180,-24,24)*6,-10,13,aqua)}
c.restore()}
c.restore()}

function reportLanding(c){
let t=touchdownInfo
if(!landing||!t||speed>.5)return
let x=w*.5,y=h*.46
c.save();c.translate(x,y);c.fillStyle='#091722ed';c.beginPath();c.roundRect(-216,-112,432,235,12);c.fill()
c.font='bold 18px Menlo';c.textAlign='center';c.fillStyle='#ffcd72';c.fillText(getVerdict(),0,-57)
c.font='14px Menlo';c.fillStyle='#f2f6fa';c.fillText(t.knots+' KT   /   '+t.sink+' FT/MIN   /   '+t.offset.toFixed(1)+' M OFF',0,-20)
c.fillText('Touchdown '+round(t.run)+' m past threshold',0,10)
c.fillText('Rollout '+round(rollout)+' m',0,34)
c.font='bold 12px Menlo';c.fillStyle='#84eddb';let penalties=[[max(0,t.sink-180)*.043,'Ease the nose up sooner'],[t.offset*1.85,'Correct drift before touchdown'],[max(0,abs(t.run-320)-130)*.031,'Aim for the touchdown marks'],[max(0,abs(t.knots-155)-9)*.43,'Stabilize approach speed']].sort((a,b)=>b[0]-a[0])
c.fillText(round(landingTime)+' SEC    '+round((1-fuel)*craft().usable)+' KG USED    '+peak.toFixed(1)+' MAX G',0,-85)
c.fillText(penalties[0][0]>1?penalties[0][1]:'Stable landing',0,64)
c.fillText('V  RETRY FINAL     K  TRAFFIC PATTERN',0,98);c.restore()}
$('sweepPower').onclick=()=>{ $('sweepPower').blur?.();change('enter') }
function hud(){
 let sw=$('sweepPower')
 sw.hidden=variant!==2||driveMode!==2||grounded||review||dead||menuOpen||navOpen||!$('panel').hidden||clean||formation
 if(!sw.hidden){
  let active=jetsSelected()
  sw.setAttribute?.('aria-pressed',String(active))
  $('sweepState').textContent=thrustHeld()?'BURST':active?'ON':'OFF'
 }

let c=ctx,x=w/2,y=h*.48,u=min(w/2-56,w*.31),hdg=(360-round(yaw*180/PI)%360)%360
c.clearRect(0,0,w,h);c.save();c.translate(x,y);c.fillStyle=c.strokeStyle='white';c.lineWidth=1.25;c.shadowColor='#112436';c.shadowBlur=4;c.textAlign='center';c.textBaseline='middle'
function txt(t,x,y,size=12,color='white'){c.font='bold '+size+'px Menlo';c.fillStyle=color;c.fillText(t,x,y)}
function ln(...a){c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.stroke()}
if(cam===2&&!clean&&!formation){
let top=94-y
for(let j=-20;j<=20;j++){let n=(hdg+j+360)%360;if(n%2===0)ln(j*8,top,j*8,top+(n%10?5:10));if(n%10===0&&abs(j)>3)txt(String(n).padStart(3,'0'),j*8,top+22,11)}
txt(String(hdg).padStart(3,'0')+'°',0,top+21,16,'#ffcb70');txt('▼',0,top-6,12,'#ffcb70')
for(let s of [-1,1]){let a=u*s,val=round(s<0?indicated():pos.y*3.28084),step=s<0?10:100
for(let j=-8;j<=8;j++){let n=floor(val/step)+j,d=(val/step-n)*15;if(abs(d)<22||n<0)continue;ln(a-s*41,d,a-s*(n%5?47:55),d);if(n%5===0)txt(n*step,a-s*13,d,11)}
c.fillStyle='#0c1e2c99';c.fillRect(a-41,-17,82,34);c.strokeRect(a-41,-17,82,34);txt(val,a,1,21);txt(s<0?'KIAS':'FT MSL',a,-145);txt(s<0?'M '+(mach()).toFixed(2):round(agl*3.28)+' AGL',a,147)}
c.save();c.rotate(cam?roll:roll*.35);c.globalAlpha=.88
for(let s of [-1,1]){ln(s*16,0,s*46,0,s*46,-5);ln(s*69,0,s*105,0)}
c.beginPath();c.arc(0,0,8,0,PI*2);c.stroke();ln(0,-8,0,-16);c.restore()
txt('THR  '+round(commandedPower()*100)+'%',-u,h-y-96,13);c.fillStyle='#ffffff60';c.fillRect(-u-46,h-y-80,92,4);c.fillStyle='#ffbe5b';c.fillRect(-u-46,h-y-80,commandedPower()*92,4)
txt(load.toFixed(1)+' G',u,h-y-93,14);txt(round(speed*sin(pitch)*196.85)+' FPM',u,h-y-73)
 }
c.restore()
precip(c);if(cam===1&&variant!==2)pilot(c,hdg)
if(!dead&&!clean&&!formation){if(cam===0)flightOverlay(c,hdg);if(variant!==2&&!grounded&&gearDown&&!liftoff&&cam!==2)appInstrument(c);miniMap()}
if(variant!==2&&!dead&&!paused&&!clean&&!formation)reportLanding(c)
if(cam!==0&&(load>4||loadTime>0)){let vignette=c.createRadialGradient(w/2,h/2,h*.05,w/2,h/2,w*.64);vignette.addColorStop(0,'transparent');vignette.addColorStop(1,'rgba(8,8,12,'+clamp((load-4)/10+loadTime*.55,0,.94)+')');c.fillStyle=vignette;c.fillRect(0,0,w,h)}
document.body.className=(ready&&!paused&&!dead&&cam===0?'brief ':'')+(menuOpen||!$('panel').hidden?'settings ':'')+(clean||formation?'clean ':'')+(cam===1?'pilot ':'')+(!ready&&!dead&&!paused?'flying':'')
$('mode').textContent=dead?'ENDED':paused?'PAUSED':rate===2?'2× TIME':ready?'READY':variant===2?driveLabel():grounded?'RUNWAY 36':level?'AUTO LEVEL':'FREE FLIGHT'
$('pause').textContent=paused||ready?'▶':'Ⅱ'
let box=$('msg'),path=finalPath(),severity=''
if(variant===2&&!review&&!grounded&&terrainWarning)warningUntil=simTime+.42
if(variant!==2&&!review&&!grounded&&!liftoff&&(terrainWarning||agl<30||agl<55&&pitch<-.03)&&!(path.valid&&gearDown)&&!overStrip())warningUntil=simTime+.65
let critical=!grounded&&!liftoff&&(warningUntil>simTime||stalled)
let caution=damage||failedEngine||fuel<.1||buffet>.55||(variant!==2&&!gearDown&&path.valid&&path.d<3500)
box.className=!dead&&!paused&&!ready?(critical?'danger':caution?'caution':''):''
box.textContent=review||menuOpen||!$('panel').hidden?'':dead?reason+(crash?'  ·  '+round(crash.initial*1.94384)+' KT':'')+'  ·  R RESTART':paused?'PAUSED   /   P RESUME':ready?(circuit>=0?'PATTERN  /  SPACE TO START':(route.length?'VALLEY TOUR':'RWY 36')+'   ·   SPACE TO LAUNCH'):parking?(!engineOn?'E START   /   Q QUICK TAXI':startTimer>0?'STARTING   '+Math.ceil(startTimer)+' S':'PARK BRAKE   /   Q RELEASE'):variant===2&&warningUntil>simTime?'▲ PULL UP':variant===2&&!grounded&&!clean&&!formation&&(noticeUntil>simTime||sweepBack>0&&sweepBack<1||cam===2&&driveMode)?driveLabel():variant===2&&!driveMode&&!ramp&&!clean&&!formation&&speed<5?(grounded?'SPACE  LIFT OFF':'SPACE  CLIMB    B  DESCEND    W  FORWARD'):grounded?(landing?(speed<.5?'':'TOUCHDOWN  /  HOLD B'):ramp?(level?'TAXI ASSIST · L CANCEL':'TAXI   /   A · D STEER   L ASSIST'):speed>(variant?76:72)?'ROTATE  ↓':'TAKEOFF   /   A · D STEER'):warningUntil>simTime?'▲ PULL UP':stalled?'▲ STALL  /  UNLOAD':variant!==2&&!gearDown&&path.valid&&path.d<3500?'! LOWER GEAR':path.flare?'FLARE   ·   TAP ↓':failedEngine?'! ENGINE OUT':damage?'! WING DAMAGE':fuel<.1?'! LOW FUEL':buffet>.55?'! HIGH ANGLE OF ATTACK':gearDown?(liftoff?'POSITIVE CLIMB':''):level?(variant===2?'HOVER HOLD':'LEVEL HOLD'):airBrake>.3?'SPEED BRAKE':''
}

$('view').addEventListener?.('webglcontextlost',e=>{e.preventDefault();paused=true;silence();$('boot').hidden=false;$('boot').textContent='Graphics interrupted · restoring scene'})
$('view').addEventListener?.('webglcontextrestored',()=>{centerKey=localKey='';$('boot').hidden=true;onresize()})
let exposure=1,renderStats='',filmEnabled=true
const hdrSupport=!!renderer.extensions?.has('EXT_color_buffer_float')
const filmTarget=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType)})
const plate=new T.Scene,screenCam=new T.OrthographicCamera(-1,1,1,-1,0,2)
const fx={colorMap:{value:filmTarget.texture},zMap:{value:filmTarget.depthTexture},texel:{value:new T.Vector2()},beam:{value:new T.Vector3()},exposure:{value:1},motion:{value:0},optics:{value:0},boost:{value:0},tick:{value:0},high:{value:1}}
let quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:fx,depthTest:false,depthWrite:false,
vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
fragmentShader:`
varying vec2 st;uniform sampler2D colorMap,zMap;uniform vec2 texel;uniform vec3 beam;
uniform float exposure,motion,optics,boost,tick,high;
float meters(vec2 u){return exp2(texture2D(zMap,u).r*16.375)-1.;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 film(vec3 c){
 c=max(vec3(0.),c);
 vec3 shoulder=(c*(1.86*c+.62))/(c*(1.93*c+1.02)+.61);
 return mix(c,shoulder,smoothstep(.0,.55,c));}
void main(){
 vec2 uv=st;
 float z=meters(uv);
 vec2 r=uv-vec2(.5,.53);
 float heat=smoothstep(33.,54.,z)*boost*exp(-52.*r.x*r.x)*smoothstep(.05,.42,-r.y);
 uv.x+=heat*.0027*sin(uv.y*231.+tick*23.+sin(uv.y*117.-tick*17.));
 vec3 c=texture2D(colorMap,uv).rgb;
 vec3 glow=vec3(0.);float occlusion=0.;
 vec2 off=vec2(.89,.46);
 for(int i=0;i<8;i++){
  off=mat2(-.737,.676,-.676,-.737)*off;
  vec2 delta=off*texel*(1.7+float(i)*1.36);
  vec3 tap=texture2D(colorMap,uv+delta).rgb;
  glow+=max(vec3(0.),min(tap,vec3(4.))-vec3(.88));
  if(high>.5&&z<200.){
   float a=meters(uv+delta),b=meters(uv-delta);
   float dz=(z-min(a,b))/max(z,.1);
   occlusion+=smoothstep(.002,.023,dz)*(1.-smoothstep(.047,.18,dz))*(1.-smoothstep(.008,.05,(max(a,b)-z)/max(z,.1)));
  }}
 c*=1.-min(.24,.045*occlusion);
 vec2 travel=r*motion*smoothstep(36.,59.,z)*(1.-smoothstep(95.,1450.,z));
 if(length(travel)>.00045){
  vec3 sum=c;
  for(int j=1;j<=5;j++)sum+=texture2D(colorMap,uv-travel*float(j)/5.).rgb;
  c=sum/6.;}
 c+=glow*.031;
 vec2 q=(st-beam.xy)*vec2(texel.y/texel.x,1.);
 float sunR=length(q);
 float disk=optics*beam.z;
 c+=vec3(1.,.799,.516)*disk*(.24*exp(-sunR*4.)+1.45*exp(-sunR*24.));
 vec2 ray=mat2(.95,.31,-.31,.95)*q;
 c+=vec3(1.,.897,.79)*disk*.18*exp(-sunR*9.)*(exp(-abs(ray.x)*290.)+exp(-abs(ray.y)*290.));
 c*=exposure*(1.-.18*dot(r,r));
 c=film(c);
 c=mix(vec3(lum(c)),c,1.054);
 c+=vec3(.0025,.004,.0065)*(1.-smoothstep(.0,.21,lum(c)));
 gl_FragColor = vec4(c,1.);
 #include <colorspace_fragment>
}`}))
quad.frustumCulled=false;plate.add(quad)
let size=new T.Vector2()
function drawFrame(dt){
 let hdr=hdrSupport&&filmEnabled&&preset!==1
 if(!hdr){renderer.render(scene,camera)
 let info=renderer.info?.render;renderStats=info?info.calls+' draws · '+round(info.triangles/1000)+'k triangles':''
 return}
 renderer.getDrawingBufferSize(size)
 filmTarget.setSize(size.x,size.y)
 fx.texel.value.set(1/size.x,1/size.y)
 let d=lighting.clone().applyQuaternion(camera.quaternion.clone().invert())
 let f=.5/Math.tan(camera.fov*PI/360)/max(.001,-d.z)
 let facing=max(0,-d.z)
 fx.beam.value.set(.5+d.x*f/camera.aspect,.5+d.y*f,facing**6)
 fx.optics.value=(1-blackSky)*(1-rainStrength)*clamp(1-mistiness,0,1)
 fx.tick.value=simTime;fx.high.value=preset===2||(!preset&&frameAvg>.037)?0:1
 fx.boost.value=cam||formation?0:variant===2?jetFire:clamp((spool-.58)*2.4,0,1)
 fx.motion.value=cam||formation||paused?0:min(.032,speed*.000105)
 exposure=mix(exposure,1.14-.16*facing**5+.32*blackSky+.1*rainStrength,1-Math.exp(-dt*2.8))
 fx.exposure.value=exposure
 renderer.setRenderTarget(filmTarget);renderer.render(scene,camera)
 let stats=renderer.info.render
 renderStats=stats.calls+' draws · '+round(stats.triangles/1000)+'k triangles · '+renderer.info.memory.textures+' textures'
 renderer.setRenderTarget(null);renderer.render(plate,screenCam)
}

function frame(now){if(navOpen){last=now;requestAnimationFrame(frame);return}
let dt=clamp((now-last)/1000,0,.25);last=now
readPad();if(count>6&&dt>0&&!paused&&!menuOpen){times.push(dt*1000);if(times.length>180)times.shift();frameAvg=mix(frameAvg,dt,.07)
if(!detailMode&&count%90===0){
let scale=renderer.getPixelRatio()
if(frameAvg>.035&&scale>.71)renderer.setPixelRatio(max(.7,scale-.15))
else if(frameAvg<.018&&scale<min(devicePixelRatio,1.4))renderer.setPixelRatio(min(scale+.1,devicePixelRatio,1.4))
}}
if(variant===2&&ready&&grounded)orbit=-2.26
else orbit=variant===2?mix(orbit,0,1-Math.exp(-2.55*dt)):0
let parkedView=variant===2?clamp(-orbit/2.26,0,1):0
let livePose=review?snapshot():null;playback(dt)
if(!livePose&&!paused&&!dead&&!ready&&!menuOpen){tickDebt+=rate*dt;while(tickDebt>=.00999999&&!dead){step(.01);recordFlight();tickDebt-=.01}}
else agl=pos.y-max(0,surface(pos.x,pos.z))
if(!drag){look*=Math.exp(-dt*5);tilt*=Math.exp(-dt*5)}
if(crash)advanceImpact(dt);jet.position.copy(pos);jet.quaternion.copy(attitude);jet.rotateX(alpha);jet.visible=!cam;cockpit.visible=false;updateDetails(dt);if(variant===2)beatWings()
for(let o of jet.children)if(o.userData.hinge)o.rotation.x=o.userData.hinge===3?.36*extension:.111*bankRate*o.userData.hinge
for(let o of jet.children)if(o.userData.stabilator)o.rotation.x=-.032*(load-1)+.045*bankRate*o.userData.stabilator
flames.forEach(o=>{let b=variant===2?(dead?0:jetFire*(driveMode===2?.32+.68*commandedPower():1)):clamp((spool-.87)/.13,0,1);o.visible=b>0&&Math.sign(o.parent.position.x)!==failedEngine;o.material.uniforms.clock.value=simTime;o.material.uniforms.boost.value=b;o.scale.y=variant===2?.65+1.84*b:.35+.65*b;o.position.z=2.03+2.15*o.scale.y
if(variant===2)o.material.uniforms.boost.value=2.28*b})
if(brakeDoor)brakeDoor.rotation.x=.134-1.235*airBrake
let lineup=max((1-clamp((agl-4)/56,0,1))*(1-clamp((speed-43)/65,0,1)),.94*(1-clamp((agl-65)/157,0,1))*(1-clamp((abs(pos.x+77000)-2000)/9000,0,1)))
let tucked=variant===2?sweepBack*sweepBack*(3-2*sweepBack):0
let zoom=mount===7?9:mount?67:formation?(variant===2?(portrait?24:34):19):cam?55:variant===2?49+clamp((speed-168)/55,0,12):44-7*lineup+clamp((speed-150)/33,0,13)
if(abs(camera.fov-zoom)>.05){camera.fov=zoom;camera.updateProjectionMatrix()}
let rot=new T.Euler(pitch,yaw,cam?roll:roll-.52*sin(roll),'YXZ')
let targetRotation=new T.Quaternion().setFromEuler(rot)
if(!follow||cam||formation||grounded&&!landing||ready||dt>.175||legTime<.23)follow=targetRotation
else if(!paused)follow.slerp(targetRotation,1-Math.exp(-dt*7.7))
if(!cam&&!formation)rot.setFromQuaternion(follow,'YXZ')
camera.position.copy(pos).add((cam?(variant===2?V(0,.54,-5.86):V(0,1.6,-5)):variant===2?V(0,11-5.9*parkedView-4.1*tucked,30+2.1*parkedView+4*tucked).multiplyScalar(zoomFactor).applyEuler(new T.Euler(tilt,look+orbit,0,"YXZ")):V(0,8.15-3.27*lineup,25.2+1.35*lineup).multiplyScalar(zoomFactor).applyEuler(new T.Euler(tilt,look+orbit,0,'YXZ'))).applyEuler(rot))
if(cam){camera.rotation.copy(rot);camera.rotateY(look);camera.rotateX(alpha-tilt+(cam===1?(variant?-.117:0)-headDip():0)+sin(now*.071)*(.00018+rumble*.019+max(0,abs(load)-3)*.00021+max(0,alpha-.21)*.023))}else{camera.up.copy(V(0,1,0).applyEuler(rot));camera.lookAt(pos.clone().add(V(0,variant===2?2.5-.98*parkedView-.89*tucked:.72+2.34*lineup,-2.75+2.12*parkedView+6*tucked).applyEuler(rot)))}
if(mount)remoteCamera();else if(formation)formationView(rot);if(crash)impactCamera()
renderer.shadowMap.enabled=cam===0;if(!cam)camera.position.y=max(camera.position.y,1.3+max(0,surface(camera.position.x,camera.position.z)))
sky.position.copy(camera.position)
atmosphere(dt);shadow()
gearFrame(dt);wheelContact();jet.updateMatrixWorld(true);jetLocal.value.copy(jet.matrixWorld).invert()
for(let [o,s] of outerWings)o.visible=damage!==s
for(let [o,base,side] of petals){
let g=o.geometry.attributes.position,drive=failedEngine===side?0:spool
let spread=.048*(1-drive)+.148*clamp((drive-.85)/.15,0,1)
if(abs((o.userData.spread??-1)-spread)<.0006)continue
o.userData.spread=spread
for(let i=0;i<base.length;i+=3){let k=1+spread*clamp((base[i+2]-1.34)/.7,0,1);g.array[i]=k*base[i];g.array[i+1]=k*base[i+1]}
g.needsUpdate=true}
for(let i=0;i<cores.length;i++)cores[i].material.color.setScalar(variant===2?(dead?.006:.01+2.3*jetFire):.018+spool*.1+max(0,spool-.85)*8).multiply(new T.Color([0xa13317,0xff6a26,0xffac48,0xffe6ba][i%4]))
streamTerrain();bakeOcclusion();gauges=flightReadings()
if(variant===2&&cam!==2){
 let dash=flightGlass.userData.console
 dash.userData.lamps.forEach((lamp,i)=>lamp.visible=i%7<spool*7)
 let stamp=[driveLabel(),gauges.ias,liftRate.toFixed(1),gauges.rad,gauges.hdg,extension>.99?2:extension>.01?1:0,round(fuel*100)].join('/')
 if(stamp!==dash.userData.stamp){
  duneConsole(panelMap.image.getContext('2d'),gauges.hdg)
  panelMap.needsUpdate=true;dash.userData.stamp=stamp
 }
}
updatePAPI();navigation()
$('lastRun').disabled=historyFrames.length<2||dead||ready
if(audio&&!livePose)mixAudio()
if(count++%([5,12,8,4,3,2][preset])===0&&(!grounded||count===1))reflectLake();if(crash)impactCamera();drawFrame(dt);hud();if(review)reviewLabel();if(livePose){pose(livePose);gauges=flightReadings()}requestAnimationFrame(frame)}
$('boot').hidden=true
requestAnimationFrame(frame)
})().catch(e=>{document.getElementById('boot').textContent='Terrain loading failed · '+e.message;console.error(e)})
