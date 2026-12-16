const fract=x=>x-Math.floor(x);const smooth=t=>t*t*(3-2*t);
function hash(x,z){return fract(Math.sin(x*127.1+z*311.7)*43758.5453);}
export function noise(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=smooth(x-ix),fz=smooth(z-iz),a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1);return (a+(b-a)*fx)*(1-fz)+(c+(d-c)*fx)*fz;}
export function ridgeHeight(x,z){const r=Math.hypot(x,z);if(r<650)return 0;const mask=smooth(Math.max(0,Math.min(1,(r-650)/650)));let f=.0015,amp=1,total=0,weight=0;const warpX=x+(noise(x*.001,z*.001)-.5)*260,warpZ=z+(noise(z*.001+9,x*.001)-.5)*260;for(let i=0;i<4;i++){const n=1-Math.abs(noise(warpX*f,warpZ*f)*2-1);total+=n*n*amp;weight+=amp;amp*=.52;f*=2.08;}const angular=.78+Math.sin(Math.atan2(z,x)*3+1)*.17;return mask*(90+total/weight*420)*angular;}
export function landscapeHeight(x,z,baseHeight){const base=baseHeight(x,z);return (Math.hypot(x,z)>=650?Math.min(65,base):base)+ridgeHeight(x,z);}
