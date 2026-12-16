import {defaultBindings,readBindings} from './bindings.mjs?v=bindings-1';
export function defaultSettings(desktop=true){return {bindings:defaultBindings(),sensitivity:.002,fov:76,shake:.45,bob:.25,effects:.65,ambience:.3,music:0,hitmarkers:true,simple:true,invertY:false,quality:desktop?'high':'balanced'};}
export function readSettings(raw,desktop=true){const out=defaultSettings(desktop);let saved;try{saved=JSON.parse(raw||'{}');}catch{return out;}if(!saved||typeof saved!=='object'||Array.isArray(saved))return out;
 for(const [key,min,max]of [['sensitivity',.0005,.005],['fov',60,100],['shake',0,1],['bob',0,1],['effects',0,1],['ambience',0,1],['music',0,1]])if(typeof saved[key]==='number'&&Number.isFinite(saved[key]))out[key]=Math.max(min,Math.min(max,saved[key]));
 for(const key of ['hitmarkers','simple','invertY'])if(typeof saved[key]==='boolean')out[key]=saved[key];
 out.bindings=readBindings(saved.bindings);if(['balanced','high','ultra'].includes(saved.quality))out.quality=saved.quality;return out;
}
export function lookPitch(pitch,delta,sensitivity,inverted=false){return Math.max(-1.25,Math.min(1.25,pitch-delta*sensitivity*(inverted?-1:1)));}
