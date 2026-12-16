import {segmentHit} from './sim.mjs';
// The exact finite segment shown by the tracer resolves both player and cover hits.
export function resolveEnemyShot(origin,end,player,crouched,objects){
 const h=crouched?1.05:1.75,body={x:player.x,z:player.z,w:.46,d:.46,y:player.y||0,h,blocking:true,destroyed:false},hit=segmentHit(origin,end,body);let wall=null;
 for(const o of objects){const t=segmentHit(origin,end,o);if(t!==null&&(wall===null||t<wall.t))wall={t,object:o};}
 const playerHit=hit!==null&&(!wall||hit<wall.t),t=playerHit?hit:wall?.t??1;
 return {hit:playerHit,object:playerHit?null:wall?.object??null,point:{x:origin.x+(end.x-origin.x)*t,y:origin.y+(end.y-origin.y)*t,z:origin.z+(end.z-origin.z)*t}};
}
