// Explicit mission links take precedence over mode links; legacy names remain valid.
export function resolveMode(search=''){
 const p=new URLSearchParams(search),mission=p.get('mission')?.toLowerCase(),mode=p.get('mode')?.toLowerCase();
 if(mission==='ledger')return 'tactical';
 if(mission==='free')return 'roam';
 return ({siege:'siege',showdown:'siege','1v1':'duel','3v3':'teams',duel:'duel',teams:'teams',roam:'roam',free:'roam',tactical:'tactical',ledger:'tactical'})[mode]||'tactical';
}
