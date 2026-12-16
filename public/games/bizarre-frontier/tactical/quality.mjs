export const QUALITY={balanced:{label:'Balanced',pixels:1800000,dpr:1,shadow:2048,ao:false,samples:8},high:{label:'High · desktop',pixels:3700000,dpr:1.5,shadow:2048,ao:true,samples:16},ultra:{label:'Ultra · powerful desktop',pixels:5800000,dpr:2,shadow:4096,ao:true,samples:32}};
export function qualityProfile(name){return QUALITY[name]||QUALITY.high;}
export function renderScale(name,width,height,dpr=1){const q=qualityProfile(name);return Math.max(.1,Math.min(dpr,q.dpr,Math.sqrt(q.pixels/Math.max(1,width*height))));}
