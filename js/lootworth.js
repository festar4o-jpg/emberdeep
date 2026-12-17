'use strict';
// v1.0.274: loot worth the time. Signature uniques for the event and Citadel bosses (act bosses have theirs in
// uniques.js BOSS_LOOT), currency shards from salvaging rares and uniques, fewer junk drops, bonus loot for hard
// maps and long events.
Object.assign(UNIQUES,{
  breachmaw:{name:"The Breachlord's Maw",type:'amulet',cls:null,act:5,boss:'breach',pw:['bloodrage','coreFlare']},
  riftgrasp:{name:'Riftgrasp',type:'gloves',cls:null,act:5,boss:'breach',pw:['ignite','stormbeat']},
  emberbreach:{name:'Breachwalkers',type:'boots',cls:null,act:5,boss:'breach',pw:['fireTrail','lastBreath']},
  mirrormask:{name:'The Reflected Face',type:'helm',cls:null,act:5,boss:'fog',pw:['veilCrit','soulHarvest']},
  fogshroud:{name:'Girdle of Grey Water',type:'belt',cls:null,act:5,boss:'fog',pw:['thornBurst','lastBreath']},
  hollowlocket:{name:'The Hollow Echo',type:'ring',cls:null,act:5,boss:'fog',pw:['ouroboros','burnAura']},
  cinderknuckles:{name:"The Warden's Cinders",type:'gloves',cls:null,act:5,boss:'ash',pw:['ignite','bloodrage']},
  ashsignet:{name:'Signet of the First Citadel',type:'ring',cls:null,act:5,boss:'ash',pw:['burnAura','coreFlare']},
  rimepath:{name:"The Sentinel's Watch",type:'boots',cls:null,act:5,boss:'frost',pw:['cometDash','stormbeat']},
  sentinelseye:{name:'Eye of the Long Cold',type:'amulet',cls:null,act:5,boss:'frost',pw:['veilCrit','thornBurst']},
  matrongrasp:{name:"The Matron's Grasp",type:'gloves',cls:null,act:5,boss:'rot',pw:['soulHarvest','potionReset']},
  rotring:{name:'Marshborn Ring',type:'ring',cls:null,act:5,boss:'rot',pw:['thornBurst','ouroboros']},
  deadstar:{name:'Heart of the Dead Star',type:'amulet',cls:null,act:5,boss:'sun',strong:1,pw:['coreFlare','ouroboros']}});
const SIG_BOSSES=[
  {k:'breach',name:'The Breachlord',where:'Map event: Ember Breach',ch:0.25},
  {k:'fog',name:'The Hollow Reflection',where:'Map event: Ash Fog',ch:0.25},
  {k:'ash',name:'The Ashen Warden',where:'Citadel on the Atlas',ch:0.45},
  {k:'frost',name:'The Rime Sentinel',where:'Citadel on the Atlas',ch:0.45},
  {k:'rot',name:'The Rotted Matron',where:'Citadel on the Atlas',ch:0.45},
  {k:'sun',name:'The Hollow Sun',where:'Pinnacle: three fragments at the Map Device',ch:1}];
const sigFor=(k,cls)=>Object.keys(UNIQUES).filter(u=>{const U=UNIQUES[u];return U.boss===k&&powOk(U.pw[0],cls)&&(!U.cls||U.cls===cls||U.cls===kin(cls));});
function sigDrop(k,e,ch){const c=G.char,ks=sigFor(k,c.cls);if(!ks.length||Math.random()>=(ch??SIG_BOSSES.find(b=>b.k===k).ch))return;
  const u=pick(ks),U=UNIQUES[u];dropItem(e.x+rand(-40,40),e.y+rand(-40,40),genItem(PD()+3,c.cls,3,U.type,3,U.wt,5,null,u));toast('Signature drop!',U.name);}
// sockets.js renderBossBook, under the act bosses
function sigBookHtml(c){return SIG_BOSSES.map(b=>`<div class="slot rb"><div class="info"><b style="color:${RCOL[3]}">${esc(b.name)}</b> <span class="fdim">${b.where} · ${Math.round(b.ch*100)}% a kill</span>
  ${sigFor(b.k,c?c.cls:'warden').map(u=>{const U=UNIQUES[u];return `<div style="color:${RCOL[3]}">${BOOK.uqs[u]?'✓ ':''}${BOOK.anc['u:'+u]?'🔸 ':''}${esc(U.name)} <span class="fdim">(${TYPES[U.type].name})</span></div><div class="fdim">✦ ${esc(UPOW[U.pw[0]].t)}</div>`;}).join('')}</div></div>`).join('');}
// ---------- currency shards: shared by every hero, like the currency pouch ----------
const SHARD_KEY='emberdeep_shards',SHARD_PER=25,SHARD_OF=[0,0,1,5,3,5]; // by rarity
function shardCount(){try{return Math.max(0,parseInt(localStorage.getItem(SHARD_KEY))||0);}catch(e){return 0;}}
function shardSet(n){storeSafe(SHARD_KEY,String(n));backupSoon();}
// smith.js grantSalvage
function shardSalvage(it){if(it.slot==='charm')return;const add=(SHARD_OF[it.rarity]||0)*(it.anc?3:1);if(!add)return;
  let n=shardCount()+add;for(;n>=SHARD_PER;n-=SHARD_PER){const k=rollCurKey();curAdd(k);toast('Your shards formed a currency',CURS[k].name);}shardSet(n);}
const shardLine=()=>`<p class="fdim" style="margin:6px 0 0">Rares and uniques also break into currency shards: <b style="color:#ffb070">${shardCount()}/${SHARD_PER}</b> to your next currency (rare 1, unique or set 5).</p>`;
// ---------- the stash: salvage what the rarity filter is showing ----------
function stashSalvItems(){if(!['2','3','5'].includes(stashF.rar))return [];const t=STASH.tabs[stashTab];
  return stashView(t).map(i=>t[i]).filter(it=>it&&it.slot!=='charm'&&!it.rb&&!isLocked(it)&&!it.anc&&!it.sockets&&!fzOf(it));}
function stashSalvage(){const c=G.char,t=STASH.tabs[stashTab],L=stashSalvItems();let gold=0;const mats={};
  for(const it of L){t[t.indexOf(it)]=null;returnStones(c,it);gold+=salvageValue(it);addMats(mats,grantSalvage(c,it));}
  c.gold+=gold;storeStash();saveChar();return {n:L.length,gold,mats};}
function stashSalvBtn(){const el=$('stashF'),L=stashSalvItems();if(!L.length||!el.insertAdjacentHTML)return;
  el.insertAdjacentHTML('beforeend',`<div class="btn sm red" id="stashSalv">♻ Salvage these (${L.length})</div>`);
  const b=$('stashSalv');if(b)b.onclick=()=>askSmith(`<h3>Salvage ${L.length} item${L.length>1?'s':''} from this tab?</h3><p>They are destroyed and become gold, materials and currency shards. Locked, Ancient, socketed and fractured items are left alone.</p>`,'Salvage',()=>{
    const r=stashSalvage();playSfx('hammer');toast(`Salvaged ${r.n} item${r.n>1?'s':''}`,`+${r.gold} gold ${matText(r.mats)}`);renderStash();});}
// ---------- fewer junk drops, better ones ----------
const JUNK_GONE=0.5,MAGIC_UP=0.15;
// game.js killEnemy: an ordinary monster's or champion's drop, or null (a plain white that stayed in the ground).
function groundDrop(c,ilvl,boost,opt){let it=rollDrop(c,ilvl,boost,0,opt);
  if(it.rarity===0&&!it.sockets&&!it.bq&&!it.myth&&!fzOf(it)&&Math.random()<JUNK_GONE)return null;
  if(it.rarity===1&&Math.random()<MAGIC_UP)it=rollDrop(c,ilvl,boost,2,opt);
  return it;}
// ---------- hard maps and long events ----------
const mapBonusN=tier=>Math.floor(tier/5);
const evBonusN=(kills,tier)=>kills<25?0:Math.min(4,Math.floor(kills/30)+Math.floor(tier/6))+0;
function evBonus(k){const c=G.char,r=c.mapRun,E=r&&r.ev&&r.ev[k];if(!E||!G.p)return;
  const n=evBonusN(E.kills||0,r.sig?r.sig.tier:1),d=PD();
  for(let i=0;i<n;i++)dropItem(G.p.x+rand(-60,60),G.p.y+rand(-60,60),rollDrop(c,d+2,3,2,{act:dropAct(d)}));
  if(n)toast('A long fight, a rich haul',`+${n} rare item${n>1?'s':''}`);}
