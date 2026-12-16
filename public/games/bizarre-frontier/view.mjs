export const WORLD_EDGE=620;
export const WORLD_SAFE_EDGE=618;
export function clampToWorld(x,z){const r=Math.hypot(x,z);if(r<=WORLD_SAFE_EDGE)return {x,z};return {x:x/r*WORLD_SAFE_EDGE,z:z/r*WORLD_SAFE_EDGE};}
export function cameraPose(p,yaw,pitch,firstPerson=false,aiming=false){
 const forward={x:-Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)};
 if(firstPerson){const position={x:p.x-Math.sin(yaw)*.12,y:p.y+4.32,z:p.z-Math.cos(yaw)*.12};return {position,target:{x:position.x+forward.x*50,y:position.y+forward.y*50,z:position.z+forward.z*50},fov:aiming?45:74};}
 const d=aiming?5.8:9,shoulder=aiming?.8:1.5;
 const position={x:p.x-forward.x*d+Math.cos(yaw)*shoulder,y:p.y+4.8-forward.y*d,z:p.z-forward.z*d-Math.sin(yaw)*shoulder};
 return {position,target:{x:position.x+forward.x*50,y:position.y+forward.y*50,z:position.z+forward.z*50},fov:aiming?36:62};
}
