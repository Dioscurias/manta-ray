export const TUNING={maxSpeed:28,acceleration:9,braking:16,gravity:18,laps:2};
export const STATS = [
 {top:.97, accel:1.1, turn:2.7, grip:1.25, endurance:.9, recovery:1},
 {top:1.08, accel:1.25, turn:2, grip:.9, endurance:.7, recovery:.9},
 {top:1, accel:1, turn:2.2, grip:1, endurance:1, recovery:1},
 {top:.95, accel:.85, turn:2.1, grip:1, endurance:1.5, recovery:1.3}
];
const GAITS = [
 {name:'WALK', limit:.30, drain:-.12},
 {name:'TROT', limit:.57, drain:-.05},
 {name:'CANTER', limit:.86, drain:.012},
 {name:'GALLOP', limit:Infinity, drain:.055}
];
const SURFACES = {
 road:{speed:1.05, grip:1.1}, grass:{speed:.85, grip:1},
 sand:{speed:.85, grip:.8}, mud:{speed:.7, grip:.6}
};
export const CHARACTERS=[
 {name:'June Vale',role:'THE COURIER',description:'Violet stars. A plumed hat. Always a flourish ahead.',coat:0x7a2fd0,shirt:0xe8dfc9,hat:0x39342b,skin:0xad7354,hair:0x30241e,horse:0x8e6750,width:.92,face:.94,hatWidth:.9},
 {name:'Cole Mercer',role:'THE RANCH HAND',description:'Rust checks. A black stetson. No wasted motion.',coat:0xc4532b,shirt:0xb3a18a,hat:0xa38b67,skin:0xb38a67,hair:0x6a6256,horse:0x4a3a30,width:1.12,face:1.07,hatWidth:1.12},
 {name:'Ada Sterling',role:'THE CONTENDER',description:'Teal stripes. A tall ivory crown. A precise racing line.',coat:0x19b5b0,shirt:0xe8dfd0,hat:0x2d3030,skin:0x8d5c42,hair:0x211c1b,horse:0xb7aca0,width:.95,face:.95,hatWidth:.94},
 {name:'Silas Reed',role:'THE WAYFARER',description:'Pink argyle. Cobalt scarf. Still chasing the horizon.',coat:0xff4fa0,shirt:0xbaa58a,hat:0x51433a,skin:0xc49a76,hair:0x48372d,horse:0x6d665e,width:1.02,face:1.02,hatWidth:1.04}
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=(s,l)=>(s%l+l)%l;
export const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function terrainHeight(x,z){return Math.sin(x*.012)*1.8+Math.sin(z*.016)*1.2;}
export function createTrack(){
 const controls=[[0,0],[0,-105],[80,-170],[190,-150],[255,-75],[265,25],[225,105],[150,155],[130,220],[25,250],[-85,215],[-145,135],[-135,55],[0,70]];
 const samples=[];let length=0;
 for(let i=0;i<controls.length;i++)for(let j=0;j<40;j++){
  const p0=controls[(i+controls.length-1)%controls.length],p1=controls[i],p2=controls[(i+1)%controls.length],p3=controls[(i+2)%controls.length],u=j/40;
  const cat=k=>.5*((2*p1[k])+(-p0[k]+p2[k])*u+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*u*u+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*u*u*u);
  const p={x:cat(0),z:cat(1),s:0};if(samples.length)length+=Math.hypot(p.x-samples.at(-1).x,p.z-samples.at(-1).z);p.s=length;samples.push(p);
 }
 length+=Math.hypot(samples.at(-1).x-samples[0].x,samples.at(-1).z-samples[0].z);samples.push({...samples[0],s:length});
 function at(distance){const s=wrap(distance,length);let low=0,high=samples.length-1;while(high-low>1){const mid=(low+high)>>1;if(samples[mid].s>s)high=mid;else low=mid;}const a=samples[low],b=samples[high],f=(s-a.s)/(b.s-a.s),x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f,dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);return {x,z,y:terrainHeight(x,z),s,tx:dx/n,tz:dz/n,nx:-dz/n,nz:dx/n,heading:Math.atan2(-dx,-dz),width:s/length>.28&&s/length<.49?15:24};}
 function nearest(x,z){let best=null,d=Infinity;for(let i=0;i<samples.length-1;i++){const a=samples[i],b=samples[i+1],dx=b.x-a.x,dz=b.z-a.z,f=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1),px=a.x+f*dx,pz=a.z+f*dz,dd=(x-px)**2+(z-pz)**2;if(dd<d){d=dd;best={...at(a.s+f*(b.s-a.s)),distance:Math.sqrt(dd),offset:((x-px)*-dz+(z-pz)*dx)/Math.hypot(dx,dz)};}}return best;}
 const gates=Array.from({length:24},(_,i)=>({...at(i*length/24),index:i,stageEnd:i%8===0}));
 const obstacles=[{s:length*.16,width:24,height:.85,type:'fence'},{s:length*.71,width:24,height:.85,type:'fence'},{s:length*.42,width:15,height:.7,type:'gap'}];
 // The short ranch line cuts the inside of a bend; gates remain mandatory.
 const shortcut={start:at(length*.55),end:at(length*.61),width:9};
 return {samples,length,at,nearest,gates,obstacles,shortcut};
}
export function createRacer(t,index,character=index%4){const p=t.at(-8-Math.floor(index/2)*6),lane=(index%2?1:-1)*3;return {id:index,character,x:p.x+p.nx*lane,z:p.z+p.nz*lane,y:0,vy:0,heading:p.heading,speed:0,turn:0,stride:0,drive:0,stamina:1,exhausted:false,spurTime:0,spurCooldown:0,spurHeld:false,boosting:false,draft:0,vx:0,vz:0,gait:"WALK",stumble:0,stage:0,nextGate:1,lap:0,finish:0,progress:0,jumpHeld:false,impact:0,landed:0,penalty:0,offroad:false};}
function planeCross(a,b,g,width){const da=(a.x-g.x)*g.tx+(a.z-g.z)*g.tz,db=(b.x-g.x)*g.tx+(b.z-g.z)*g.tz;if(da>=0||db<0)return false;const f=-da/(db-da),x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f;return Math.abs((x-g.x)*g.nx+(z-g.z)*g.nz)<width/2;}
export function crossCheckpoints(r,a,b,t){const g=t.gates[r.nextGate];if(!planeCross(a,b,g,g.width+16))return false;if(g.stageEnd){r.stamina=Math.min(1,r.stamina+.24);r.stage++;}if(r.nextGate===0)r.lap++;r.nextGate=(r.nextGate+1)%t.gates.length;return true;}
export function obstacleHit(a,b,height,obstacles,t){return obstacles.find(o=>height<o.height&&planeCross(a,b,o.s===undefined?o:t.at(o.s),o.width))||null;}
export function recoverRacer(r,t){const p=t.gates[(r.nextGate+t.gates.length-1)%t.gates.length];r.x=p.x;r.z=p.z;r.heading=p.heading;r.y=r.vy=r.speed=r.turn=0;r.drive=r.vx=r.vz=r.spurTime=0;r.penalty+=3;r.recovering=3;r.impact=.7;}
function lineDistance(x,z,a,b){const dx=b.x-a.x,dz=b.z-a.z,f=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a.x-dx*f,z-a.z-dz*f);}
export function stepRacer(r,input,dt,t,obstacles=t.obstacles,tuning=TUNING,assisted=false){
 if(r.recovering>0){
  r.recovering=Math.max(0,r.recovering-dt);
  r.boosting=false;
  return;
 }
 const stats=STATS[r.character];
 const road=t.nearest(r.x,r.z);
 const shortcut=lineDistance(r.x,r.z,t.shortcut.start,t.shortcut.end)<t.shortcut.width/2;
 r.offroad=road.distance>road.width/2+1&&!shortcut;
 const sector=road.s/t.length;
 r.surface=shortcut?'mud':r.offroad?(sector>.28&&sector<.49?'sand':'grass'):'road';
 const surface=SURFACES[r.surface];
 r.impact=Math.max(0,r.impact-dt);
 r.landed=Math.max(0,r.landed-dt);
 r.stumble=Math.max(0,r.stumble-dt);
 r.spurTime=Math.max(0,r.spurTime-dt);
 r.spurCooldown=Math.max(0,r.spurCooldown-dt);

 const throttle=input.throttle ?? (input.brake?-1:input.accelerate?1:0);
 const driveRate=throttle>0?.55*throttle:throttle<0?1.4*throttle:-.35;
 r.drive=clamp(r.drive+(r.stumble>0?-1:driveRate)*dt,0,1);
 const cap=r.exhausted?.5:r.stamina<.2?.6+2*r.stamina:1;
 r.drive=Math.min(r.drive,cap);
 if(input.boost&&!r.spurHeld&&r.spurCooldown===0&&!r.exhausted&&r.stamina>.15&&r.y===0&&r.stumble===0){
  r.spurTime=1.6;
  r.spurCooldown=4.5;
  r.stamina-=.14;
  r.drive=1;
 }
 r.spurHeld=!!input.boost;
 r.boosting=r.spurTime>0;
 const gait=GAITS.find(g=>r.drive<g.limit);
 r.gait=gait.name;
 if(r.y===0){
  const rate=gait.drain<0?-gait.drain*stats.recovery:
   -gait.drain*(assisted?.8:1)*(r.boosting?1.6:1)*(1-.35*r.draft)/stats.endurance;
  r.stamina=clamp(r.stamina+rate*dt,0,1);
 }
 if(r.stamina===0)r.exhausted=true;
 if(r.stamina>=.25)r.exhausted=false;

 const fx=-Math.sin(r.heading),fz=-Math.cos(r.heading);
 const slope=(terrainHeight(r.x+2*fx,r.z+2*fz)-terrainHeight(r.x,r.z))/2;
 const top=tuning.maxSpeed*stats.top*surface.speed*(r.boosting?1.32:1)*
  (1+.1*r.draft)*(r.catchUp??1)*clamp(1-1.1*slope,.6,1.2);
 const acceleration=tuning.acceleration*stats.accel*surface.grip*(r.boosting?2:1);
 r.speed+=clamp(r.drive*top-r.speed,-tuning.braking*dt,acceleration*dt);
 const grounded=r.y===0;
 const speedFraction=clamp(r.speed/(tuning.maxSpeed*stats.top),0,1.35);
 let steer=clamp(input.steer||0,-1,1);
 if(assisted&&grounded&&steer===0&&r.speed>4&&!shortcut){
  const lookAhead=10+r.speed*.6;
  const ahead=t.at(road.s+lookAhead);
  const desired=Math.atan2(r.x-ahead.x,r.z-ahead.z);
  if(Math.abs(angleDelta(road.heading,r.heading))<1.15)
   steer=clamp(angleDelta(desired,r.heading)*2,-.55,.55);
 }
 const traction=stats.grip*surface.grip;
 // A tighter turn comes from planting the next stride and shedding forward speed.
 if(grounded)r.stride=(r.stride+r.speed*dt/10)%1;
 const plant=.85+.15*Math.cos(r.stride*2*Math.PI);
 const turnLimit=stats.turn/(1+1.8*speedFraction**2);
 const turn=grounded?steer*turnLimit*surface.grip*plant:0;
 r.turn+=(turn-r.turn)*(1-Math.exp(-(grounded?14:24)*dt));
 r.heading+=r.turn*dt;
 if(grounded)r.speed=Math.max(0,r.speed-Math.abs(r.turn)*speedFraction*3.5*dt);

 if(input.jump&&!r.jumpHeld&&r.y===0&&r.speed>3&&r.stumble===0){
  r.vy=5.2+.1*r.speed;
 }
 r.jumpHeld=!!input.jump;
 r.vy-=tuning.gravity*dt;
 r.y+=r.vy*dt;
 if(r.y<0){
  if(r.vy<-3)r.landed=.25;
  r.y=r.vy=0;
 }
 if(grounded||r.y===0){
  const forwardX=-Math.sin(r.heading),forwardZ=-Math.cos(r.heading);
  const forwardSpeed=r.vx*forwardX+r.vz*forwardZ;
  const lateralSpeed=r.vx*forwardZ-r.vz*forwardX;
  const push=1-Math.exp(-10*traction*dt);
  const hold=Math.exp(-7*traction*plant*dt);
  const forward=forwardSpeed+(r.speed-forwardSpeed)*push;
  r.vx=forwardX*forward+forwardZ*lateralSpeed*hold;
  r.vz=forwardZ*forward-forwardX*lateralSpeed*hold;
 }
 const old={x:r.x,z:r.z};
 r.x+=r.vx*dt;
 r.z+=r.vz*dt;
 for(const solid of t.solids||[]){let enter=0,exit=1;const c=Math.cos(solid.heading||0),s=Math.sin(solid.heading||0),local=p=>({x:(p.x-solid.x)*c-(p.z-solid.z)*s,z:(p.x-solid.x)*s+(p.z-solid.z)*c}),aLocal=local(old),bLocal=local(r);for(const [axis,size]of [['x','w'],['z','d']]){const delta=bLocal[axis]-aLocal[axis],min=-solid[size]/2-.75,max=solid[size]/2+.75;if(Math.abs(delta)<1e-9){if(aLocal[axis]<min||aLocal[axis]>max){enter=2;break;}}else{const a=(min-aLocal[axis])/delta,b=(max-aLocal[axis])/delta;enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));}}if(enter<=exit&&enter<=1){const f=Math.max(0,enter-.01);r.x=old.x+(r.x-old.x)*f;r.z=old.z+(r.z-old.z)*f;r.speed*=.2;r.vx=r.vz=0;r.impact=.8;}}
 const hit=obstacleHit(old,r,r.y,t.shortcutObstacle?[...obstacles,t.shortcutObstacle]:obstacles,t);if(hit&&r.impact===0){
  const retainedSpeed=assisted?.7:.3;
  r.speed*=retainedSpeed;
  r.vx*=retainedSpeed;
  r.vz*=retainedSpeed;
  r.impact=.8;
  r.stumble=assisted?.25:.9;
 }
 crossCheckpoints(r,old,r,t);
 const current=t.nearest(r.x,r.z),last=(r.nextGate+23)%24,base=t.gates[last].s,within=wrap(current.s-base,t.length);r.progress=r.lap*t.length+base+(within>t.length/2?0:Math.min(within,t.length/24));
 r.stuck=r.drive>.3&&r.speed<1?(r.stuck??0)+dt:0;
 if(current.distance>65||r.stuck>4){recoverRacer(r,t);r.stuck=0;}
}
export function aiInput(r,t,riders){
 const near=t.nearest(r.x,r.z);
 const gate=t.gates[r.nextGate];
 const passedGate=wrap(near.s-gate.s,t.length);
 const missed=passedGate>8&&passedGate<t.length/2;
 const look=9+r.speed*.65;
 const p=t.at(missed?gate.s-12:near.s+look);
 let lane=Math.sin(near.s*.012+r.id*2)*2.4;
 for(const other of riders){
  if(other===r||other.finish)continue;
  const dx=other.x-r.x,dz=other.z-r.z;
  const ahead=dx*near.tx+dz*near.tz;
  const side=dx*near.nx+dz*near.nz;
  if(ahead>0&&ahead<12&&Math.abs(side)<3&&other.speed<r.speed+1)
   lane+=(side>=0?-1:1)*3*(1-ahead/12);
 }
 lane=missed?0:clamp(lane,-near.width*.25,near.width*.25);
 const target={x:p.x+p.nx*lane,z:p.z+p.nz*lane};
 const desired=Math.atan2(-(target.x-r.x),-(target.z-r.z));
 const delta=angleDelta(desired,r.heading);
 const bend=Math.abs(angleDelta(t.at(near.s+35).heading,near.heading));
 const obstacle=t.obstacles.find(o=>{
  const distance=wrap(o.s-near.s,t.length);
  return distance>0&&distance<Math.max(3,r.speed*.34);
 });
 if(r.stamina<.22)r.resting=true;
 if(r.stamina>.52)r.resting=false;
 const targetDrive=r.resting?.54:missed||Math.abs(delta)>.5?.48:bend>.75?.72:1;
 const throttle=clamp((targetDrive-r.drive)*8,-1,1);
 return {
  accelerate:true, throttle, steer:clamp(delta*2,-1,1),
  boost:!r.resting&&r.spurCooldown===0&&r.stamina>.65&&r.speed>12&&bend<.48&&Math.abs(delta)<.16,
  jump:!!obstacle&&r.y===0
 };
}
export function createRace(t,character=0,tuning={...TUNING}){
 return {phase:'selection',countdown:3,time:0,
  riders:Array.from({length:6},(_,i)=>createRacer(t,i,i===0?character:i%4)),
  tuning,selected:character};
}
function updateDraft(r,riders,dt){
 let shelter=0;
 for(const other of riders){
  if(other===r||other.finish||r.speed<11)continue;
  const dx=other.x-r.x,dz=other.z-r.z;
  const ahead=-dx*Math.sin(r.heading)-dz*Math.cos(r.heading);
  const side=Math.abs(dx*Math.cos(r.heading)-dz*Math.sin(r.heading));
  if(ahead>1.5&&ahead<14&&side<2.2)shelter=Math.max(shelter,(1-ahead/14)*(1-side/2.2));
 }
 r.draft+=(shelter-r.draft)*(1-Math.exp(-4*dt));
}
function resolveContacts(riders){
 for(let i=0;i<riders.length;i++)for(let j=i+1;j<riders.length;j++){
  const a=riders[i],b=riders[j];
  if(a.finish||b.finish||a.recovering>0||b.recovering>0||Math.abs(a.y-b.y)>1.2)continue;
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
  if(d>=1.8)continue;
  const nx=d?dx/d:1,nz=d?dz/d:0,push=(1.8-d)/2;
  a.x-=nx*push;a.z-=nz*push;b.x+=nx*push;b.z+=nz*push;
  const closing=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
  if(closing<=0)continue;
  a.vx-=nx*closing*.5;a.vz-=nz*closing*.5;
  b.vx+=nx*closing*.5;b.vz+=nz*closing*.5;
  const aFaces=-Math.sin(a.heading)*nx-Math.cos(a.heading)*nz;
  const bFaces=Math.sin(b.heading)*nx+Math.cos(b.heading)*nz;
  const [rear,front]=aFaces>=bFaces?[a,b]:[b,a];
  rear.speed=Math.max(0,rear.speed-closing*.4);
  front.speed+=closing*.1;
  if(closing>7)rear.stumble=Math.max(rear.stumble,.5);
 }
}
export function stepRace(m,input,dt,t){
 if(!['countdown','racing'].includes(m.phase)||dt<=0)return;
 const steps=Math.ceil(dt/(1/90)),h=dt/steps;
 for(let j=0;j<steps;j++){
  if(m.phase==='countdown'){
   const player=m.riders[0],pressed=!m.preview&&input.accelerate;
   if(pressed&&!player.launchHeld&&m.countdown<=.6)player.perfectStart=true;
   player.launchHeld=pressed;
   m.countdown-=h;
   if(m.countdown<=0){
    m.phase='racing';
    if(player.perfectStart){player.spurTime=1.2;player.drive=1;}
    for(const rival of m.riders.slice(1))if(m.preview&&rival.id%2===0){
     rival.spurTime=1.2;
     rival.drive=1;
    }
   }
   continue;
  }
  m.time+=h;
  const leader=Math.max(...m.riders.map(r=>r.progress));
  for(const r of m.riders){
   if(r.finish)continue;
   updateDraft(r,m.riders,h);
   const player=r.id===0;
   const assisted=player&&!m.preview;
   const gap=leader-r.progress;
   r.catchUp=m.preview?1+clamp(gap/500,0,.04):
    player?1+clamp(gap/350,0,.1):.93+clamp(gap/500,0,.04);
   stepRacer(r,player?input:aiInput(r,t,m.riders),h,t,t.obstacles,m.tuning,assisted);
   if(r.lap>=m.tuning.laps){r.finish=m.time;r.speed=0;r.boosting=false;}
  }
  resolveContacts(m.riders);
  if(m.riders[0].finish){m.phase='results';break;}
 }
}
export function raceOrder(m){return [...m.riders].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:a.finish?-1:b.finish?1:b.progress-a.progress);}
export function formatTime(time){return `${Math.floor(time/60)}:${(time%60).toFixed(2).padStart(5,'0')}`;}
