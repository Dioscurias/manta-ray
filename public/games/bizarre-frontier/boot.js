// Keep recovery independent of the game module and its asset dependencies.
(() => {
 const panel=document.createElement('section');panel.id='startup-recovery';panel.hidden=true;panel.setAttribute('role','alert');
 const card=document.createElement('div'),title=document.createElement('h1'),message=document.createElement('p'),retry=document.createElement('button'),wait=document.createElement('button'),credits=document.createElement('a');
 retry.textContent='RETRY LOADING';retry.onclick=()=>location.reload();wait.textContent='KEEP WAITING';wait.onclick=()=>{panel.hidden=true;};credits.textContent='Asset credits';credits.href='assets/CREDITS.md';credits.target='_blank';card.append(title,message,retry,wait,credits);panel.append(card);document.body.append(panel);
 let settled=false;
 function show(heading,description,canWait=false){title.textContent=heading;message.textContent=description;wait.hidden=!canWait;panel.hidden=false;}
 const slow=setTimeout(()=>{if(!settled)show('Taking longer than usual','The game is still loading its world. You can keep waiting or retry on a faster connection.',true);},45000);
 import('./racing/game.mjs?v=forgiving-race-1').then(()=>{settled=true;clearTimeout(slow);panel.hidden=true;}).catch(error=>{settled=true;clearTimeout(slow);console.error('Bizarre Frontier startup failed:',error);const webgl=/webgl|context|hardware acceleration/i.test(String(error?.message||''));show(webgl?'Graphics could not start':'The frontier could not load',webgl?'Enable browser hardware acceleration, then retry. A browser with WebGL support is required.':'A game file or asset could not be loaded. Check your connection and retry. Your saved race settings are kept.');});
 document.getElementById('world').addEventListener('webglcontextlost',event=>{event.preventDefault();show('Graphics connection lost','The browser released the graphics context. Retry to restart the game. Your saved race settings are kept.');});
})();
