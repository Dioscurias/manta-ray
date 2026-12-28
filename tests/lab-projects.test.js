import test from 'node:test';
import assert from 'node:assert/strict';

test('every project belongs to exactly one requested collection and token stays upcoming',async()=>{
 const {projects}=await import('../src/data/projects.ts');
 const {projectCollections,resolveRoute}=await import('../src/lab/project-model.js');
 const groups=projectCollections();
 assert.deepEqual(groups.map(g=>[g.name,g.projects.map(p=>p.slug)]),[
  ['Video Games',['speedster','bizarre-frontier','orbit-raiders','planet-wars','sleepfall','vector','frostline','redline-coast']],
  ['Intelligence Tools',['orny-ai','argus','anchorage','rev']],
  ['Blockchain',['ava','upcoming-token']]
 ]);
 assert.equal(groups.flatMap(g=>g.projects).length,projects.length);
 const token=resolveRoute('/projects/upcoming-token').project;
 assert.equal(token.status,'Coming soon');assert.equal(token.link,null);
 const {renderPage}=await import('../src/lab/pages.js');
 for(const path of ['/','/projects']){
  const html=renderPage(path);
  assert.equal((html.match(/class="project-collection"/g)||[]).length,3);
  assert.equal((html.match(/data-project-row /g)||[]).length,projects.length);
 }
});

test('seed project data is factual and absent metadata is null', async()=>{
 const {projects}=await import('../src/data/projects.ts');
 assert.deepEqual(projects.slice(0,3).map(p=>[p.code,p.name]),[['MR-001','Speedster'],['MR-004','orny.ai'],['MR-007','ARGUS']]);
 assert.equal(JSON.stringify(projects).includes('TBD'),false);
 for(const p of projects){assert.equal(p.status,p.slug==='upcoming-token'?'Coming soon':null);assert.equal(p.stage,null);assert.ok(p.description);}
 assert.ok(projects[0].image);assert.equal(projects[0].link,'/projects/speedster/play');
 {const orny=projects.find(p=>p.slug==='orny-ai');assert.equal(orny.image,null);assert.equal(orny.link,null);}
});
test('ARGUS is a geospatial intelligence project with a live external link',async()=>{
 const {projects}=await import('../src/data/projects.ts');
 const argus=projects.find(project=>project.slug==='argus');
 assert.deepEqual(argus&&{
  code:argus.code,
  name:argus.name,
  description:argus.description,
  category:argus.category,
  image:argus.image,
  link:argus.link,
 },{
  code:'MR-007',
  name:'ARGUS',
  description:'A live global intelligence map for tracking aircraft, vessels, infrastructure, and geopolitical activity.',
  category:'Geospatial intelligence',
  image:'/brand/argus.jpg',
  link:'https://argus-one-mu.vercel.app',
 });
});
test('status filtering is offered only for two or more known statuses',async()=>{
 const {projects}=await import('../src/data/projects.ts');const {FilterSegmented}=await import('../src/lab/components.js');const {filterProjects}=await import('../src/lab/project-model.js');
 assert.equal(FilterSegmented(projects),'');assert.equal(FilterSegmented([{status:'Live'}]),'');
 const list=[{status:'Live'},{status:'Beta'},{status:null}],markup=FilterSegmented(list);
 assert.match(markup,/Live/);assert.match(markup,/Beta/);assert.doesNotMatch(markup,/TBD|null/);
 assert.equal(filterProjects(list,'All').length,3);assert.equal(filterProjects(list,'Live').length,1);
});
test('one data entry creates a route and next-project relation without a registry',async()=>{
 const {projects}=await import('../src/data/projects.ts');const {projectRoutes,resolveRoute,nextProject}=await import('../src/lab/project-model.js');
 const extra={...projects[1],slug:'new-project',code:'MR-999',name:'New project'},list=[...projects,extra];
 assert.ok(projectRoutes(list).includes('/projects/new-project'));assert.equal(resolveRoute('/projects/new-project/',list).project,extra);assert.equal(nextProject(projects.at(-1),list),extra);assert.equal(nextProject(extra,list),list[0]);assert.equal(resolveRoute('/projects/missing',list).type,'not-found');assert.equal(resolveRoute('/projects/speedster/play',list).type,'play');
});
test('SEO contains factual descriptions and branded site identity schema',async()=>{
 const {projects}=await import('../src/data/projects.ts');const {pageSEO,organization,website,ogSVG,SITE_ORIGIN,seoHead}=await import('../src/lab/seo.js');
 const seo=pageSEO('/projects/anchorage');assert.equal(seo.title,'Anchorage | Manta');assert.match(seo.description,/port congestion/);assert.equal(seo.image,'/og/anchorage.png');assert.equal(pageSEO('/').title,'Manta | Games, Intelligence & Blockchain');
 assert.equal(SITE_ORIGIN,'https://manta.bet');assert.match(seoHead('/projects'),/https:\/\/manta\.bet\/projects/);
 assert.equal(organization.name,'Manta');assert.equal(organization.url,'https://manta.bet/');assert.match(organization.logo,/favicon-512\.png$/);
 assert.deepEqual(website,{'@context':'https://schema.org','@type':'WebSite',name:'Manta',url:'https://manta.bet/'});
 assert.match(seoHead('/'),/\"@type\":\"WebSite\"/);assert.doesNotMatch(seoHead('/projects'),/\"@type\":\"WebSite\"/);assert.match(ogSVG(projects[0]),/SPEEDSTER/);
});

test('homepage search metadata is descriptive and uses the apex canonical host',async()=>{
 const {pageSEO,seoHead}=await import('../src/lab/seo.js');const seo=pageSEO('/');
 assert.equal(seo.title,'Manta | Games, Intelligence & Blockchain');
 assert.match(seo.description,/Speedster/);
 assert.match(seoHead('/'),/<link rel="canonical" href="https:\/\/manta\.bet\/">/);
});
test('project components escape content and omit missing fields and empty sections',async()=>{
 const {projects}=await import('../src/data/projects.ts');const {ProjectRow,ProjectPage,StatusChip}=await import('../src/lab/components.js');
 const item={...projects[1],name:'<img src=x onerror=alert(1)>'};assert.ok(ProjectRow(item,1).includes('&lt;img'));assert.equal(ProjectRow(item,1).includes('<img src=x'),false);
 const detail=ProjectPage(projects[1],projects);assert.doesNotMatch(detail,/TBD|>Problem<|>Build<|>Result<|<dt>Status|<dt>Stack/);assert.match(detail,/manta-mark/);assert.equal(StatusChip(null),'');assert.match(StatusChip('Live'),/status-live/);
});
test('home contains only hero, project index, feature, and contact content',async()=>{
 const {renderPage}=await import('../src/lab/pages.js');const home=renderPage('/');
 assert.match(home,/hero-title/);assert.match(home,/Play Speedster/);assert.match(home,/View projects/);assert.match(home,/id="contact"/);
 assert.doesNotMatch(home,/TBD|id="pipeline"|id="lab-log"|plankton|rolling-track|Loading preview|A lab for what comes next|01 \/ The premise/);
 for(const path of ['/projects','/projects/anchorage','/about'])assert.doesNotMatch(renderPage(path),/TBD|A lab for what comes next/);
});

test('public brand output uses Manta without the former two-word name',async()=>{
 const {renderPage}=await import('../src/lab/pages.js');
 const {seoHead}=await import('../src/lab/seo.js');
 const {brand}=await import('../src/ui/brand.js');
 const {IntroDialog}=await import('../src/lab/intro.js');
 const output=[renderPage('/'),renderPage('/about'),renderPage('/projects/anchorage'),seoHead('/'),seoHead('/projects/anchorage'),brand(),IntroDialog()].join('\n');
 assert.match(output,/MANTA|Manta/);
 assert.doesNotMatch(output,/Manta Ray|MANTA RAY/);
});

test('VECTOR is playable from its game listing with local runtime assets', async()=>{
 const {renderPage}=await import('../src/lab/pages.js');
 const {existsSync}=await import('node:fs');
 assert.match(renderPage('/projects/vector'),/href="\/games\/vector\/index.html"/);
 for(const asset of ['index.html','flight.js','three.js','assets/dem_data.bin','assets/high_data.bin','assets/atlas_data.jpg']){
  assert.ok(existsSync(new URL('../public/games/vector/'+asset,import.meta.url)),asset);
 }
});

test('Frostline opens directly from its game page',async()=>{
 const {renderPage}=await import('../src/lab/pages.js');
 const {existsSync,readFileSync}=await import('node:fs');
 const {rewrites}=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url)));
 assert.match(renderPage('/projects/frostline'),/href="\/frostline"/);
 const route=rewrites.find(r=>r.source==='/frostline');
 for(const path of [route.destination,'/brand/frostline.jpg','/brand/frostline-gameplay.mp4']){
  assert.ok(existsSync(new URL('../public'+path,import.meta.url)),path);
 }
});

test('Redline Coast plays on manta.bet and has gameplay footage',async()=>{
 const {renderPage}=await import('../src/lab/pages.js');
 const {existsSync,readFileSync}=await import('node:fs');
 const {rewrites}=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url)));
 const html=renderPage('/projects/redline-coast');
 assert.match(html,/href="\/redline-coast"/);assert.match(html,/data-src="\/brand\/redline-coast-gameplay.mp4"/);
 assert.doesNotMatch(html,/redline-coast\.vercel\.app/);
 for(const source of ['/redline-coast','/redline-coast/:path*'])assert.ok(rewrites.some(r=>r.source===source),source);
 for(const path of ['/brand/redline-coast.jpg','/brand/redline-coast-gameplay.mp4'])assert.ok(existsSync(new URL('../public'+path,import.meta.url)),path);
});

test('Frostline ships every file its page and code load',async()=>{
 const {existsSync,readFileSync,statSync}=await import('node:fs');
 const at=path=>new URL('../public/games/frostline/'+path,import.meta.url);
 const page=readFileSync(at('index.html'),'utf8'),game=readFileSync(at('game.js'),'utf8');
 assert.match(page,/<base href="\/games\/frostline\/">/);
 assert.match(page,/_vercel\/insights\/script\.js/);
 const files=new Set([...(page+game).matchAll(/assets\/[\w.-]+\.(?:webp|woff2)/g)].map(m=>m[0]));
 assert.equal(files.size,8);
 for(const file of [...files,'three.js','rider.js','game.js','LICENSES.txt'])assert.ok(existsSync(at(file)),file);
 assert.ok(statSync(at('index.html')).size<60000);
});
