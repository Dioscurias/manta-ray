export const ACTIONS={w:'Forward',s:'Backward',a:'Left',d:'Right',shift:'Sprint',c:'Crouch',f:'Interact',r:'Reload',' ':'Jump / vault',h:'Map',b:'Breach',q:'Lean left',e:'Lean right',x:'Focus',z:'Brace',g:'Tactical item',i:'Inspect','1':'Repeater','2':'Revolver','3':'Shotgun'};
export const defaultBindings=()=>Object.fromEntries(Object.keys(ACTIONS).map(k=>[k,k]));
export function normalizeKey(key){key=key.toLowerCase();return ['space','spacebar'].includes(key)?' ':key;}
export function allowedKey(key){return /^[a-z0-9]$/.test(key)&&key!=='p'||[' ','shift','alt'].includes(key);}
export function rebind(bindings,action,key){key=normalizeKey(key);if(!Object.hasOwn(ACTIONS,action)||!allowedKey(key))return null;const next={...bindings},other=Object.keys(next).find(k=>next[k]===key);if(other)next[other]=next[action];next[action]=key;return next;}
export function readBindings(saved){let result=defaultBindings();if(!saved||typeof saved!=='object')return result;const values=Object.keys(ACTIONS).map(k=>saved[k]);if(values.every(v=>typeof v==='string'&&allowedKey(v))&&new Set(values).size===values.length)result=Object.fromEntries(Object.keys(ACTIONS).map(k=>[k,saved[k]]));return result;}
export function boundAction(bindings,key){key=normalizeKey(key);if(['escape','p','control','arrowup','arrowdown','arrowleft','arrowright'].includes(key))return key;return Object.keys(bindings).find(a=>bindings[a]===key)||'';}
export const keyLabel=k=>k===' '?'SPACE':k.toUpperCase();
