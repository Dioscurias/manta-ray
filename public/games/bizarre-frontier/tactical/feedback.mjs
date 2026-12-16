export function recordDefeat(enemy,mission){if(enemy.health>0||enemy.state==='dead')return false;enemy.state='dead';enemy.fall=0;mission.kills++;return true;}
export function deathPose(progress,dt,id){const t=Math.min(1,Math.max(0,progress)+Math.max(0,dt)*2.4),ease=Math.sin(t*Math.PI/2);return {progress:t,roll:ease*(id%2?1:-1)*Math.PI/2,height:ease*.16,arms:t*.45};}
