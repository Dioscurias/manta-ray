export const SIEGE_WEAPONS={revolver:0,repeater:1600,shotgun:1200};
export const SITES=[{id:'A',x:-7,z:-5},{id:'B',x:7,z:-16}];
export function createSiege(){return {round:1,score:[0,0],cash:1800,phase:'prepare',time:90,charge:null,defuse:0,kills:0,history:[],winner:null};}
export function startSiegeRound(s,weapon){const price=SIEGE_WEAPONS[weapon];if(s.phase!=='prepare'||price===undefined||s.cash<price)return false;s.cash-=price;s.phase='live';s.time=90;s.charge=null;s.defuse=0;s.kills=0;return true;}
export function plantCharge(s,site){if(s.phase!=='live'||s.charge||!SITES.some(p=>p.id===site))return false;s.charge={site,time:35};return true;}
export function finishSiegeRound(s,winner,reason){if(s.phase!=='live')return false;s.score[winner]++;s.cash=Math.min(9000,s.cash+(winner===0?2600:1400)+s.kills*200);s.history.push({round:s.round,winner,reason,time:90-s.time});s.winner=s.score[winner]>=3?winner:null;s.phase=s.winner===null?'result':'finished';return true;}
export function stepSiege(s,dt,{alive=true,enemies=3,defusing=false}={}){if(s.phase!=='live')return null;let winner=null,reason='';if(!alive){winner=1;reason='You were eliminated';}else if(!enemies){winner=0;reason='Defenders eliminated';}else if(s.charge){s.charge.time=Math.max(0,s.charge.time-dt);s.defuse=defusing?s.defuse+dt:0;if(s.charge.time===0){winner=0;reason='Charge detonated';}else if(s.defuse>=5){winner=1;reason='Charge disarmed';}}else{s.time=Math.max(0,s.time-dt);if(s.time===0){winner=1;reason='Round time expired';}}if(winner!==null){finishSiegeRound(s,winner,reason);return {winner,reason};}return null;}
export function nextSiegeRound(s){if(s.phase!=='result')return false;s.round++;s.phase='prepare';s.time=90;s.charge=null;s.defuse=0;s.kills=0;return true;}

// An armed charge is public information; player locations still require vision/hearing.
export function siegeDefenderOrder(s,position,playerVisible){
 if(!s||s.phase!=='live'||!s.charge||playerVisible)return null;
 const site=SITES.find(p=>p.id===s.charge.site);
 return {kind:Math.hypot(position.x-site.x,position.z-site.z)<1.7?'disarm':'retake',target:{x:site.x,z:site.z}};
}
