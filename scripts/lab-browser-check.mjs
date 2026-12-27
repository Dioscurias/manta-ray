import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {projects} from '../src/data/projects.ts';
const base=process.env.TEST_URL||'http://127.0.0.1:5190',errors=[];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'}),page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
 const paths=['/','/projects','/about',...projects.map(p=>'/projects/'+p.slug)];
 for(const path of paths){
  const response=await page.request.get(base+path),html=await response.text();assert.equal(response.status(),200,path);assert.match(html,/application\/ld\+json/);assert.match(html,/<meta name="theme-color" content="#000000">/);assert.doesNotMatch(html,/TBD|Loading preview|A lab for what comes next|plankton|rolling-track/);
  if(path.startsWith('/projects/')){const project=projects.find(p=>path.endsWith(p.slug));assert.ok(html.includes(`<title>${project.name} | Manta</title>`));assert.ok(html.includes(project.description));}
  await page.goto(base+path);await page.locator('body > .manta-loading').waitFor({state:'hidden'});await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('.manta-hud,canvas,iframe').count(),0,'the lab never loads the game or a decorative canvas');
  assert.equal(await page.locator('body').innerText().then(text=>/TBD|Manta Lab|—/.test(text)),false);
  const nonNeutral=await page.evaluate(()=>{const check=color=>{const m=color.match(/^rgba?\(([^)]+)\)/);if(!m)return false;const [r,g,b]=m[1].split(',').map(Number);return Math.max(r,g,b)-Math.min(r,g,b)>1;};return [...document.querySelectorAll('body *')].filter(n=>n.getBoundingClientRect().width).flatMap(n=>{const s=getComputedStyle(n);return ['color','backgroundColor','borderTopColor','outlineColor'].filter(key=>check(s[key])).map(key=>n.tagName+'.'+n.className+':'+key+':'+s[key]);});});assert.deepEqual(nonNeutral,[],path+' is monochrome');
  for(const [width,height] of [[320,640],[360,800],[844,390],[1440,900],[2560,1440]]){
   await page.setViewportSize({width,height});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${path} fits ${width}`);
   const broken=await page.locator('.collection-header :is(h2,h3),.contact-section h2,.about-contact h2,.next-project strong').evaluateAll(headings=>{
    const issues=[];
    for(const heading of headings){
     if(heading.scrollWidth>heading.clientWidth+1)issues.push(heading.textContent);
     for(const text of heading.childNodes){
      if(text.nodeType!==Node.TEXT_NODE)continue;
      for(const word of text.textContent.matchAll(/\S+/g)){
       const range=new Range();
       range.setStart(text,word.index);
       range.setEnd(text,word.index+word[0].length);
       if(range.getClientRects().length>1)issues.push(word[0]);
      }
     }
    }
    return issues;
   });
   assert.deepEqual(broken,[],`${path} headings fit at ${width}px`);
  }
 }
 await page.setViewportSize({width:1440,height:900});await page.goto(base+'/');await page.locator('body > .manta-loading').waitFor({state:'hidden'});await page.evaluate(()=>document.fonts.ready);
 assert.deepEqual(await page.locator('main>section').evaluateAll(nodes=>nodes.map(n=>n.id||n.classList[0])),['site-hero','project-index','featured-project','contact']);
 assert.equal(await page.locator('[data-status-filter]').count(),0);assert.equal(await page.locator('.contact-links').count(),0);assert.equal(await page.locator('[data-project-row]').count(),projects.length);assert.equal(await page.locator('.media-mark').count(),projects.filter(p=>!p.image).length);
 assert.match(await page.locator('.metadata').first().evaluate(n=>getComputedStyle(n).fontFamily),/IBM Plex Mono/);
 assert.equal(await page.locator('.site-hero img').evaluate(n=>n.complete&&n.naturalWidth>0),true);
 assert.equal(await page.locator('[data-hero-video]').getAttribute('src'),null,'reduced motion keeps the poster');
 await page.goto(base+'/projects');await page.locator('body > .manta-loading').waitFor({state:'hidden'});
 const argusRow=page.locator('[data-project-row][href="/projects/argus"]');assert.equal(await argusRow.count(),1,'projects index includes ARGUS');assert.equal(await argusRow.locator('img[src="/brand/argus.jpg"]').evaluate(n=>n.complete&&n.naturalWidth>0),true,'ARGUS project image loads');
 await page.goto(base+'/projects/argus');await page.locator('body > .manta-loading').waitFor({state:'hidden'});
 assert.equal(await page.locator('.project-links a[href="https://argus-one-mu.vercel.app"]').textContent(),'Visit project');
 await page.screenshot({path:'/private/tmp/manta-monochrome-desktop.png'});await page.screenshot({path:'/private/tmp/manta-monochrome-full.png',fullPage:true});
 await page.setViewportSize({width:360,height:800});await page.screenshot({path:'/private/tmp/manta-monochrome-mobile.png'});await page.click('#open-navigation');await page.locator('#navigation-dialog[open]').waitFor();assert.equal(await page.locator('.mobile-navigation a').count(),3);await page.keyboard.press('Escape');assert.equal(await page.locator('#navigation-dialog').isVisible(),false);
 await page.setViewportSize({width:320,height:640});
 await page.click('#open-navigation');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overflowY),'hidden');
 const logo=await page.locator('#navigation-dialog .manta-wordmark').boundingBox();
 const close=await page.locator('#navigation-dialog [data-close-dialog]').boundingBox();
 assert.ok(logo.x+logo.width+8<=close.x,'menu logo clears the close control');
 await page.setViewportSize({width:844,height:390});
 await page.locator('#navigation-dialog').waitFor({state:'hidden'});
 assert.equal(await page.evaluate(()=>document.activeElement.closest('.site-header nav')!==null),true);
 await page.goto(base+'/about');await page.setViewportSize({width:1440,height:900});await page.screenshot({path:'/private/tmp/manta-monochrome-about.png',fullPage:true});await page.locator('.site-header nav a[href="/#contact"]').click();await page.waitForURL('**/#contact');await page.waitForFunction(()=>document.getElementById('contact').getBoundingClientRect().top<innerHeight);
 await page.goto(base+'/projects/frostline');await page.screenshot({path:'/private/tmp/manta-monochrome-project.png',fullPage:true});assert.equal(await page.locator('.project-body-section,.project-facts,.project-gallery').count(),0);
 for(const project of projects){const response=await page.request.get(base+'/og/'+project.slug+'.png');assert.equal(response.status(),200);const png=await response.body();assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),630);}
 // Simulate a cache round trip even when automation disables the browser cache.
 const restored=await browser.newPage({viewport:{width:390,height:720}});
 await restored.goto(base+'/about');
 await restored.locator('.about-copy.is-revealed').waitFor();
 assert.equal(await restored.locator('.about-contact.will-reveal').count(),1);
 await restored.evaluate(()=>{
  for(const type of ['pagehide','pageshow'])window.dispatchEvent(new PageTransitionEvent(type,{persisted:true}));
  scrollTo(0,document.body.scrollHeight);
 });
 await restored.locator('.about-contact.is-revealed').waitFor({timeout:3000});
 await restored.close();
 const film=await browser.newPage({viewport:{width:1440,height:900}});film.on('pageerror',e=>errors.push(e.message));await film.goto(base+'/#contact');await film.evaluate(()=>scrollTo(0,0));await film.locator('[data-hero-video]').waitFor();await film.waitForFunction(()=>document.querySelector('[data-hero-video]').readyState>=2,null,{timeout:20000});await film.locator('[data-hero-video].is-playing').waitFor();assert.equal(await film.locator('[data-hero-video]').evaluate(n=>n.muted&&n.loop&&n.playsInline),true);assert.deepEqual(await film.locator('[data-hero-video]').evaluate(n=>[n.videoWidth,n.videoHeight]),[3840,2160],'desktop gameplay video is native 4K');
 for(const viewport of [{width:390,height:844},{width:844,height:390}]){const phone=await browser.newPage({viewport,isMobile:true,hasTouch:true});await phone.goto(base+'/#contact');await phone.evaluate(()=>scrollTo(0,0));await phone.waitForFunction(()=>document.querySelector('[data-hero-video]')?.readyState>=2,null,{timeout:30000});assert.deepEqual(await phone.locator('[data-hero-video]').evaluate(n=>[n.videoWidth,n.videoHeight]),[1920,1080],'mobile gameplay video is Full HD');const initialTime=await phone.locator('[data-hero-video]').evaluate(n=>n.currentTime);await phone.waitForFunction(t=>document.querySelector('[data-hero-video]').currentTime>t+.1,initialTime);await phone.close();}
 await film.route('**/brand/*.mp4',route=>route.abort());await film.reload();await film.locator('body > .manta-loading').waitFor({state:'hidden'});assert.equal(await film.locator('.site-hero img').evaluate(n=>n.complete&&n.naturalWidth>0),true,'poster survives video failure');await film.close();
 assert.deepEqual(errors,[]);console.log('PASS: all lab routes, static SEO, neutral colors, five responsive sizes, cached navigation, native 4K desktop and Full HD mobile playback, poster fallback, conditional fields, reduced motion, and mobile navigation.');
}finally{await browser.close();}
