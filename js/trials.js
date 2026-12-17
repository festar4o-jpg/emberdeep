'use strict';
// Ember Trials (v1.0.261). Act bosses drop Trial Keys (one tier per difficulty, endgame: Endless bosses after Hell); a
// key opens a trial from a town's Waystone. A trial is a map run (c.mapRun with trial: tier; sigils.js, like a Rift):
// five rooms with traps and monsters, then a zone boss. Until the boss falls, all damage takes Honour (r.hon) instead
// of Life; at 0 the hero is thrown back to town, alive. The first clear of each tier is a path point (pathtree.js).
// Each hero keeps c.trials = {fl: their level when trials arrived, keys: [4], done: [4]}.
// Hooks (marked "trials.js" there): recap.js (Honour), pathtree.js, game.js, zones.js, sigils.js, maps.js, portal.js,
// waystone.js, ui.js, render.js, items.js (migrateChar).
const TRIALS=[{name:'Trial of Cinders',col:'#d9a441'},{name:'Trial of Nightmares',col:'#b070ff'},{name:'Trial of Hell',col:'#ff4a3a'},{name:'Trial of the Depths',col:'#7ab8ff'}];
const TRIAL_PD=[18,40,65,80],TRIAL_ACT=[2,3,4,5],TRIAL_HON=2.5; // power depth, the act it looks like, Honour as a multiple of max Life
const TRIAL_HIT=0.15,TRIAL_POIS=0.025; // a spike or vent hit, and each 0.4s in poison, as a share of max Life
function trialsOf(c){if(!c.trials||typeof c.trials!=='object')c.trials={fl:c.lvl||1,keys:[],done:[]}; // no record: a hero from before trials
  const T=c.trials;T.fl=T.fl|0;for(const k of ['keys','done']){const a=Array.isArray(T[k])?T[k]:[];T[k]=TRIALS.map((_,i)=>Math.max(0,a[i]|0));}return T;}
const fixTrials=trialsOf;
// Path points: perk levels reached before trials existed keep their ASC_PER, later ones give 1, each beaten tier gives 1.
function trialPts(c){const T=trialsOf(c);
  return Math.min(ASC_PER*SUB_PERK_LVLS.length,SUB_PERK_LVLS.reduce((a,l)=>a+(c.lvl<l?0:l<=T.fl?ASC_PER:1),0)+T.done.filter(n=>n>0).length);}
const trialRun=()=>{const r=G.char&&G.char.mapRun;return r&&r.trial!=null?r:null;};
const trialOn=()=>{const r=trialRun();return r&&!r.done&&G.zone==='map'&&!G.inTown?r:null;};
function trialKeyDrop(){const c=G.char,t=G.depth>25&&(c.diffDone||0)>=DIFF_N?3:Math.min(2,diffHere());
  trialsOf(c).keys[t]++;toast('🗝 Trial Key',`${TRIALS[t].name}: open it at a town's Waystone`);playSfx('chime');}
function startTrial(t){const c=G.char,T=trialsOf(c);if(!G.inTown||!TRIALS[t]||!T.keys[t])return false;
  if(c.mapRun&&c.mapRun.lives>0&&!c.mapRun.done){toast("Can't start a trial",'Finish or abandon your open map first');return false;}
  if(c.mapRun)endMap('done');
  const AZ=actZones(TRIAL_ACT[t]),src=AZ.find((z,i)=>i>=2&&ZONES[z].boss)||'a1z4',hon=Math.round(G.stats.life*TRIAL_HON);
  T.keys[t]--;c.mapRun={trial:t,sig:{id:++ITEM_ID,tier:1,rarity:0,mods:[]},src,boss:ZONES[src].boss,su:[],lives:1,done:false,town:G.depth,hon,honMax:hon,broken:false};
  regMapZone(c.mapRun);if(c.zst)delete c.zst.map;closeWay();startZone('map','fresh');playSfx('portal');
  if(typeof hint==='function')hint('trial',TRIALS[t].name,'Every hit takes Honour instead of Life. If your Honour runs out, the trial is over, but your hero is safe. Watch the floor for traps.');
  return true;}
const trialZone=(Z,r)=>Object.assign({},Z,{name:TRIALS[r.trial].name,sub:'Ember Trial · five rooms, then the Warden',map:true,trial:true,parent:null,side:null,next:null,gate:'boss',key:null,captive:null,hoard:0,arch:null,boss:r.boss,su:[]});
// Seven rooms in a U: the start, five trap rooms, the boss.
const TRIAL_CELLS=[[0,0],[1,0],[2,0],[3,0],[3,1],[2,1],[1,1]];
function genTrial(Z){const g=newGrid(1),cs=15,W=13;G.road=null;
  const rooms=TRIAL_CELLS.map(([gx,gy])=>{const x=2+gx*cs,y=15+gy*cs;for(let j=y;j<y+W;j++)for(let i=x;i<x+W;i++)g[j*MW+i]=0;return {x,y,w:W,h:W,cx:x+6,cy:y+6};});
  for(let k=1;k<rooms.length;k++){const a=rooms[k-1],b=rooms[k];
    for(let s=Math.min(a.cx,b.cx);s<=Math.max(a.cx,b.cx);s++)for(let u=Math.min(a.cy,b.cy);u<=Math.max(a.cy,b.cy);u++)for(const o of [-1,0,1])g[a.cy===b.cy?(u+o)*MW+s:u*MW+s+o]=0;}
  G.zoneTheme=Z.theme;G.rooms=rooms;const at=r=>({x:(r.cx+0.5)*TILE,y:(r.cy+0.5)*TILE}),last=rooms[rooms.length-1];
  G.zStart=at(rooms[0]);G.portal=Object.assign(at(last),{active:false,zone:true});G.sidePortal=null;G.enemies=[];G.boss=null;
  const depth=Z.depth;
  rooms.slice(1,-1).forEach((r,n)=>{for(let k=0;k<2;k++){const elite=k===0&&n%2===1,affs=elite?rollAffixes(depth):null,p=at(r);
    rollPack(depth,elite).forEach((type,m)=>{let x=p.x+rand(-170,170),y=p.y+rand(-170,170);if(blockedAt(x,y,ETYPES[type].r)){x=p.x;y=p.y;}G.enemies.push(makeEnemy(type,x,y,depth,elite&&m<4,n*2+k+1,affs));});}});
  const q=at(last),b=makeZoneBoss(Z.boss,q.x,q.y-60,depth);G.enemies.push(b);G.zboss=b;
  Object.assign(G.p,G.zStart);G.explored=new Uint8Array(MW*MH);G.flow=new Int16Array(MW*MH);G.flowTile=-1;renderMap();}
// ---------- Honour ----------
// recap.js recapTake, the one place damage comes off the hero: true when Honour took it.
function trialTake(p,d){const r=trialOn();if(!r)return false;
  if(!r.broken){r.hon=Math.max(0,r.hon-Math.round(d));if(r.hon<=0)r.broken=true;}return true;}
function trialFail(t,s){const c=G.char,p=G.p,r=trialRun();if(!r)return;const town=r.town;endMap('trial');
  clearPlayerAils(p);p.dead=false;p.hp=G.stats.life;startTown(town);toast(t,s);}
let trialQuit=0;
// Pause menu > Town (waystone.js): leaving needs a second tap, and spends the key.
function trialLeave(){if(!trialOn())return false;
  if(Date.now()-trialQuit>4000){trialQuit=Date.now();setPause();toast('Give up the trial?','The key is spent. Tap Town again to leave');}else{trialQuit=0;trialFail('Trial abandoned','');}return true;}
function trialDone(e){const c=G.char,r=c.mapRun;if(r.done)return;r.done=true;G.portal.active=true;
  const T=trialsOf(c),first=!T.done[r.trial],was=trialPts(c);T.done[r.trial]=1;recipeSync();
  const d=PD(),at=()=>[e.x+rand(-50,50),e.y+rand(-50,50)],act=dropAct(d);
  for(let i=0,n=first?3:2;i<n;i++)dropItem(...at(),rollDrop(c,d+2,3,first&&i===0?3:2,{act,top:true}));
  dropGold(e.x,e.y,d*(first?120:60));
  toast('Trial complete!',(trialPts(c)>was?'+1 path point · ':'')+'take the portal home');playSfx('levelup');saveChar();}
// ---------- traps ----------
let trapFor=null,trapList=[];
function trialTraps(){if(trapFor===G.rooms)return trapList;trapFor=G.rooms;trapList=[];
  G.rooms.slice(1,-1).forEach((R,n)=>{const k=['spike','vent','pois'][n%3];
    const P=k==='pois'?[[3.5,3.5],[9.5,9.5],[9.5,3.5]]:[[3.5,3.5],[9.5,3.5],[3.5,9.5],[9.5,9.5]];
    P.forEach(([a,b],i)=>trapList.push({k,x:(R.x+a)*TILE,y:(R.y+b)*TILE,r:k==='spike'?58:k==='vent'?66:72,off:i*0.7,hit:-1}));});
  return trapList;}
// cycle: [period, warning starts, live starts]
const TRAP_CYC={spike:[2.6,1.5,2.1],vent:[3.4,2,2.9]};
function trialTick(dt){const r=trialRun();if(!r||r.done||G.zone!=='map'||G.inTown)return;
  if(r.broken)return trialFail('Your Honour is broken','The trial is over. Your hero is unharmed');
  const p=G.p;r.poisT=(r.poisT||0)-dt;
  for(const t of trialTraps()){if(Math.hypot(p.x-t.x,p.y-t.y)>t.r)continue;
    if(t.k==='pois'){if(r.poisT<=0){r.poisT=0.4;burnPlayer(G.stats.life*TRIAL_POIS*resMul('pres'),'#9fe04a',true,'Poison floor','pres');}continue;}
    const [per,,live]=TRAP_CYC[t.k],u=G.time+t.off,n=Math.floor(u/per);
    if(u%per>=live&&t.hit!==n&&!p.dodge){t.hit=n;dmgPlayer(G.stats.life*TRIAL_HIT,null,t.k==='vent'?'fres':null,t.k==='vent'?'Fire vent':'Spike trap');}}}
function drawTrialFloor(onScreen){if(!trialOn())return;ctx.save();
  for(const t of trialTraps()){if(!onScreen(t.x,t.y,t.r))continue;const C=TRAP_CYC[t.k],u=C?(G.time+t.off)%C[0]:0,live=C&&u>=C[2],warn=C&&!live&&u>=C[1];
    ctx.beginPath();ctx.arc(t.x,t.y,t.r,0,TAU);
    ctx.fillStyle=t.k==='pois'?'#8fd040':t.k==='vent'?'#ff6a1a':'#c0b8a8';ctx.globalAlpha=t.k==='pois'?0.24+0.06*Math.sin(G.time*3+t.x):live?0.5:warn?0.22:0.08;ctx.fill();
    ctx.globalAlpha=warn||live?0.9:0.4;ctx.strokeStyle=warn||live?'#ff4a2a':ctx.fillStyle;ctx.lineWidth=2;ctx.stroke();
    if(warn){ctx.beginPath();ctx.arc(t.x,t.y,t.r*(u-C[1])/(C[2]-C[1]),0,TAU);ctx.stroke();}
    if(t.k==='spike'){const h=live?20:warn?6:2;ctx.globalAlpha=1;ctx.fillStyle=live?'#e8e4da':'#6a6258';
      for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){if(a*a+b*b>5)continue;const x=t.x+a*22,y=t.y+b*22;ctx.beginPath();ctx.moveTo(x-5,y);ctx.lineTo(x,y-h);ctx.lineTo(x+5,y);ctx.fill();}}}
  ctx.restore();}
function trialHud(){const r=trialRun();return `🗝 ${TRIALS[r.trial].name} · Lv ${areaLvl(PD())} · ${r.done?'Complete: take the portal home':`Honour ${r.hon} / ${r.honMax}`}`;}
// ---------- the Waystone's row (waystone.js) ----------
function trialWayHtml(c){if(!G.inTown)return '';const T=trialsOf(c);
  return `<div class="wayrow"><div class="wayn" style="color:#ffb347">🗝 Ember Trials <span class="fdim">(keys drop from act bosses · the first clear of each is a path point)</span></div><div class="wayb">`+
    TRIALS.map((X,t)=>`<div class="btn sm${T.keys[t]?'':' dis'}" data-trial="${t}" style="color:${X.col}">${T.done[t]?'✓ ':''}${X.name} · 🗝${T.keys[t]}</div>`).join('')+'</div></div>';}
function trialWayBind(box){box.querySelectorAll('[data-trial]').forEach(el=>el.onclick=()=>startTrial(+el.dataset.trial));}
