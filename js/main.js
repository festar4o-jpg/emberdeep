'use strict';
// Main loop and boot.
// ---------- main loop ----------
let last=performance.now();
function frame(now){
  if(capSkip(now-last)){requestAnimationFrame(frame);return;} // perf.js: frame rate cap
  const gap=now-last,dt=Math.min(0.05,gap/1000);last=now;const t0=performance.now();
  const idle=G.paused||portraitBlocked(); // a menu is open, the game is paused or the phone is upright
  const slow=G.slowT>0;if(slow){G.slowT-=dt;if(G.slowT<=0)G.slowMul=0;} // an Ancient drop slows the world for half a second, Emberforged much more (fx.js dropFlash)
  if(G.hitStop>0)G.hitStop-=dt; // hit-stop: heavy blows freeze the action for a few frames (fx.js)
  else if(INTRO.on&&G.char&&G.p&&!idle)introTick(dt); // intro.js: the opening drift, the world holding still
  else if(G.char&&G.p&&!idle)update(slow?dt*(G.slowMul||0.3):dt);
  // perf.js: while idle nothing moves, so the scene behind the menu is only redrawn IDLE_DRAW_MS apart (battery)
  if(!idle||now-PERF.idleAt>=IDLE_DRAW_MS){PERF.idleAt=now;PERF.draws++;render();
    if(G.char&&G.p){updateHud();G.mmT-=idle?IDLE_DRAW_MS/1000:dt;if(G.mmT<=0){G.mmT=0.2;drawMinimap();}}}
  if(G.char&&!$('invOv').classList.contains('hidden'))drawDoll(now); // heroart.js: the hero on the character screen
  if(G.char&&!$('compOv').classList.contains('hidden'))drawCompDoll(now); // heroart.js: the sellsword on their screen
  hintTick(Math.min(1,gap/1000),idle); // hints.js
  musicTick(dt); // music.js
  padTick(); // gamepad.js
  achTick(gap/1000); // achieve.js
  perfFrame(gap,performance.now()-t0); // perf.js: FPS counter
  requestAnimationFrame(frame);
}
watchBattery();loadHints();$('hintBox').onclick=()=>nextHint(); // hints.js
startUpdates(); // updates.js: the update check
 // perf.js: Battery saver turns on by itself on low battery
migrateSaves();loadHc();loadAch();loadBox();loadStash();loadCur();loadSigils();loadEngs();loadBook();loadSettings();setupBackupUi();if(floorOn())floorLoad(); /* floorart.js: the town floors early, so the first town is painted on them */
resize();showTitle();requestAnimationFrame(frame);
$('verTxt').textContent='Emberdeep v'+GAME_VERSION;
// Debug autotest (a bot that plays and reports; see debug/autotest.js): only with ?autotest=1 in the URL. The file is not in
// sw.js FILES, so the Android app and the public site don't have it and can never run it.
if(typeof location!=='undefined'&&/[?&]autotest=1(&|$)/.test(location.search||'')){const s=document.createElement('script');s.src='debug/autotest.js';document.head.appendChild(s);}
// Debug: ?uniques=1: a button that drops the uniques with new traits and a six-stat rare (debug/uniques.js; not shipped).
if(typeof location!=='undefined'&&/[?&]uniques=1(&|$)/.test(location.search||'')){const s=document.createElement('script');s.src='debug/uniques.js';document.head.appendChild(s);}
// Debug: ?grail=1 drops an Emberforged item next to the hero (debug/grail.js; not shipped either, like the autotest).
if(typeof location!=='undefined'&&/[?&]grail=1(&|$)/.test(location.search||'')){const s=document.createElement('script');s.src='debug/grail.js';document.head.appendChild(s);}
// Debug: ?bosses=1 shows five boss buttons and stops saving (debug/bosses.js; not shipped).
if(typeof location!=='undefined'&&/[?&]bosses=1(&|$)/.test(location.search||'')){const s=document.createElement('script');s.src='debug/bosses.js';document.head.appendChild(s);}
// v1.0.121: the tap-to-start screen waits for a tap everywhere, the Android app included (the user wants it there)
// Service worker for "Add to Home Screen" and offline play (only on https or localhost).
if(typeof navigator!=='undefined'&&'serviceWorker' in navigator&&typeof location!=='undefined'&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'))
  addEventListener('load',()=>{
    // When an updated service worker takes over a page an older one was serving, reload once so no old file stays on screen.
    // (Only on title/start screens: never yank a hero out of a fight; the next launch picks the update up anyway.)
    const hadOld=!!navigator.serviceWorker.controller;let reloaded=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!hadOld||reloaded||G.char)return;reloaded=true;location.reload();});
    navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});});
/* Every panel opens at the top: when an overlay loses 'hidden', scroll it and everything inside it back to 0. */
if(typeof MutationObserver!=="undefined")new MutationObserver(ms=>ms.forEach(m=>{const o=m.target;if(o.classList.contains('overlay')&&!o.classList.contains('hidden')&&/\bhidden\b/.test(m.oldValue||''))o.querySelectorAll('*').forEach(e=>{if(e.scrollTop)e.scrollTop=0;});})).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class'],attributeOldValue:true});
// Debug: ?icons=1 puts the painted skill icons on your buttons (debug/icons.js; not shipped).
if(typeof location!=='undefined'&&/[?&]icons=1(&|$)/.test(location.search||'')){const s=document.createElement('script');s.src='debug/icons.js';document.head.appendChild(s);}
// Debug: ?art=1 adds a button that shows the newly painted monsters, shrines, chests and loot (debug/art.js; not shipped).
if(typeof location!=='undefined'&&/[?&]art=1(&|$)/.test(location.search||'')){const s=document.createElement('script');s.src='debug/art.js';document.head.appendChild(s);}
// every skill's painted icon is named by its class and place (tools/hero-art/build-icons.js)
for(const k in SKILLS)SKILLS[k].forEach((s,i)=>{s.art=k==='gravecaller'?GRAVE_ART[i]:k==='stormlancer'?LANCE_ART[i]:k==='ashenmonk'?MONK_ART[i]:k+i;});
