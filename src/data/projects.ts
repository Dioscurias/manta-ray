export type Project = {
 slug:string; code:string; name:string; description:string; category:string;
 collection:'games'|'intelligence'|'crypto';
 status:string|null; stage:string|null; image:string|null; video?:string|null;
 link:string|null; stack?:string[]; links?:{label:string;url:string}[]; featured:boolean;
};

// Add one entry here to create its tile, detail route, and social image.
// Unknown facts stay null. The renderer omits them.
export const projects:Project[] = [
 {slug:'speedster',code:'MR-001',name:'Speedster',description:'Run at superhuman speed through real city maps, Austin first.',category:'Video game',collection:'games',status:null,stage:null,image:'/brand/speedster-atlas.jpg',link:'/projects/speedster/play',featured:true},
 {slug:'orny-ai',code:'MR-004',name:'orny.ai',description:'An AI auditing tool.',category:'AI auditing',collection:'intelligence',status:null,stage:null,image:null,link:null,featured:false},
 {slug:'argus',code:'MR-007',name:'ARGUS',description:'A live global intelligence map for tracking aircraft, vessels, infrastructure, and geopolitical activity.',category:'Geospatial intelligence',collection:'intelligence',status:null,stage:null,image:'/brand/argus.jpg',link:'https://argus-one-mu.vercel.app',featured:false},
 {slug:'anchorage',code:'MR-014',name:'Anchorage',description:'Live vessel positions and port congestion across 109 ports worldwide, from Singapore and Rotterdam to Poti and Batumi.',category:'Maritime intelligence',collection:'intelligence',status:null,stage:null,image:'/brand/anchorage.jpg',link:'https://anchorage-five.vercel.app',stack:['Next.js','Postgres','AIS'],featured:false},
 {slug:'rev',code:'MR-015',name:'rev',description:'A local-first browser music studio with a session grid, arrangement, piano roll, devices and mixer.',category:'Music production',collection:'intelligence',status:null,stage:null,image:'/brand/rev.jpg',link:'https://nerse.vercel.app',stack:['TypeScript','React','Web Audio'],featured:false},
 {slug:'ava',code:'MR-016',name:'Ava',description:'A voice-first assistant for conditional USDC escrow on Solana. Say who to pay, how much to hold, and when to release it.',category:'Agentic payments',collection:'crypto',status:null,stage:null,image:'/brand/ava.jpg',link:'https://ava-puce-xi.vercel.app',stack:['Next.js','Solana','USDC'],featured:false},
 {slug:'upcoming-token',code:'MR-008',name:'Upcoming Token',description:'A token in development. More details coming soon.',category:'Token',collection:'crypto',status:'Coming soon',stage:null,image:null,link:null,featured:false},
 {slug:'bizarre-frontier',code:'MR-010',name:'Bizarre Frontier',description:'A fast frontier horse race through town, grassland, canyon and ranch, with AI rivals, jumping and powerful sprint boosts.',category:'Video game',collection:'games',status:null,stage:null,image:'/brand/bizarre-frontier.jpg',link:'/games/bizarre-frontier/index.html?mission=ledger',stack:['Three.js','Web Audio'],featured:false},
 {slug:'orbit-raiders',code:'MR-011',name:'Orbit Raiders',description:'Grapple across miniature planets and fend off enemy waves in a retro first-person shooter. Play solo or in local split-screen co-op.',category:'Video game',collection:'games',status:null,stage:null,image:'/brand/orbit-raiders-gameplay.jpg',video:'/brand/orbit-raiders-gameplay.mp4',link:'https://orbit-raiders.vercel.app',stack:['WebGL','Web Audio'],featured:false},
 {slug:'planet-wars',code:'MR-012',name:'Planet Wars',description:'A third-person jetpack shooter. Battle bots across three planets or in the flat Proving Ground arena.',category:'Video game',collection:'games',status:null,stage:null,image:'/brand/planet-wars-gameplay.jpg',video:'/brand/planet-wars-gameplay.mp4',link:'https://triplanet-arena.vercel.app',stack:['WebGL','Web Audio'],featured:false},
 {slug:'sleepfall',code:'MR-013',name:'SLEEPFALL',description:'A first-person horror game. Fall into a hole in a dream, wake up in a nightmare, and find what you need before the Skinwalker finds you.',category:'Video game',collection:'games',status:null,stage:null,image:'/brand/sleepfall-poster.jpg',video:'/brand/sleepfall-gameplay.mp4',link:'https://sleepfall.vercel.app',stack:['Three.js','WebGL','Web Audio'],featured:false}
];
