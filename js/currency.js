'use strict';
// Crafting currencies (v1.0.61, PoE2 style): small consumables that drop from monsters (more from champions and bosses,
// and more in harder content: maps.js DIFFS loot.cur) and change one item. They live in one pouch shared by every hero
// (CUR_KEY, part of the save backups). No craft limit: each use costs a drop. They work on white, magic and rare gear;
// uniques, set items, Runebinds and unique charms can't be changed by them. Charms (v1.0.62): Shard, Cinder, Tear,
// Void Ash and Star-Iron work on them, up to the size's most stats (charms.js CHARM max); a charm keeps at least one stat. Every new stat rolls a tier for the item's level
// (items.js affix tiers) and must fit an open prefix or suffix slot. The Blacksmith's crafts stay as they were.
// Use (v1.0.77): only at the Crafting Bench in town (pick an item, then a currency); the inventory's ✦ Currency button
// just shows the pouch.
const CUR_KEY='emberdeep_currency';
// w: drop weight (Star-Iron is the rare one) · use: which items it works on.
const CURS={
  spark:{name:'Spark of Awakening',ic:'✦',col:'#9ab0ff',w:30,desc:'A white item becomes magic, with 1–2 random stats'},
  crown:{name:'Crown of Ascension',ic:'♛',col:'#f2d04a',w:13,desc:'A magic item becomes rare, gaining random stats until it has 3'},
  shard:{name:'Shard of Accretion',ic:'◆',col:'#c8e0ff',w:9,desc:'Adds one random stat to a magic or rare item with a free prefix or suffix'},
  cinder:{name:'Cinder of Unmaking',ic:'✹',col:'#ff8a4a',w:12,desc:'Rerolls every stat of a rare item'},
  tear:{name:'Tear of Fate',ic:'💧',col:'#7fe0ff',w:9,desc:'Rerolls the values of every stat, keeping their tiers'},
  ash:{name:'Void Ash',ic:'◌',col:'#a090c8',w:8,desc:'Removes one random stat'},
  star:{name:'Star-Iron',ic:'★',col:'#ffb347',w:2,desc:'Raises one random stat by one tier (as far as the item level allows)'},
  // v1.0.63: sockets and quality
  awl:{name:"Delver's Awl",ic:'⊙',col:'#d8c8a8',w:4,desc:'Adds one socket (up to the most the item can hold)'},
  spindle:{name:'Socket Spindle',ic:'◎',col:'#b8a888',w:3,desc:'Rerolls the number of sockets (empty sockets only)'},
  whet:{name:'Whetstone',ic:'▰',col:'#c8d0d8',w:6,desc:'+5% quality: more base damage or armor, up to 20% (Superior counts as 15%)'},
  // catalysts: put one on an item; the next Spark, Crown, Shard or Cinder on it uses it up
  precision:{name:'Catalyst of Precision',ic:'❖',col:'#ffd27a',w:1.5,cat:1,desc:'Next craft: new stats roll only T1–T3'},
  flame:{name:'Catalyst of Flame',ic:'♨',col:'#ff9a3a',w:1.5,cat:['fres'],desc:'Next craft: one new stat is Fire Resistance'},
  frost:{name:'Catalyst of Frost',ic:'❄',col:'#9fd8ff',w:1.5,cat:['cres'],desc:'Next craft: one new stat is Cold Resistance'},
  storm:{name:'Catalyst of Storms',ic:'ϟ',col:'#ffe45a',w:1.5,cat:['lres'],desc:'Next craft: one new stat is Lightning Resistance'},
  venom:{name:'Catalyst of Venom',ic:'☣',col:'#9fe04a',w:1.5,cat:['pres'],desc:'Next craft: one new stat is Poison Resistance'},
  bulwark:{name:'Catalyst of the Bulwark',ic:'⛨',col:'#c8b088',w:2,cat:['life','armor','block'],desc:'Next craft: one new stat is a defence (Life, Armor or Block)'},
  haste:{name:'Catalyst of Haste',ic:'➶',col:'#a8e0c0',w:2,cat:['aspd','cspd','move','cdr'],desc:'Next craft: one new stat is a speed (Attack or Cast, Move or Cooldown)'},
  fury:{name:'Catalyst of Fury',ic:'⚔',col:'#ff6a5a',w:2,cat:['dmg','crit','critd'],desc:'Next craft: one new stat is an attack stat (Damage, Crit, Crit Damage)'},
  corrupt:{name:'Abyssal Ember',ic:'✺',col:'#d0303a',w:1.2,desc:'Corrupts an item: a gamble that can make it stronger (or change nothing); a corrupted item can never be changed again'},
  crucible:{name:'Sunfire Crucible',ic:'☀',col:'#ffcc55',w:0,desc:'Burns +1 to All Skills into a white, magic or rare item, once (only the Hollow Sun drops it)'},
  arcana:{name:'Catalyst of Arcana',ic:'✧',col:'#c8a0ff',w:1.5,cat:['spell'],desc:'Next craft: one new stat is Spell Damage (Arcanist gear)'}
};
const CRAFTS_ADD=new Set(['spark','crown','shard','cinder']); // the crafts a catalyst works on
const CUR_KEYS=Object.keys(CURS);
let CUR={};
const CUR_NOW=()=>CUR; // (tests: CUR is a let)
function loadCur(){CUR={};try{const o=JSON.parse(localStorage.getItem(CUR_KEY));if(o&&typeof o==='object')for(const k of CUR_KEYS)if(o[k]>0)CUR[k]=Math.floor(o[k]);}catch(e){}}
function storeCur(){storeSafe(CUR_KEY,JSON.stringify(CUR));backupSoon();} // core.js: frees old backups when full
const curCount=k=>CUR[k]||0;
function curAdd(k,n=1){if(!CURS[k])return;CUR[k]=curCount(k)+n;storeCur();}
// ---------- what each one does ----------
const curEditable=it=>!!it&&it.rarity<=2&&!it.rb&&!it.uc;
const isCharm=it=>it.slot==='charm';
// A charm's stat count (its grand skill not counted) and the room it has.
const charmStats=it=>it.affs.filter(a=>a.k!=='skill').length;
const tieredAffs=it=>it.affs.filter(a=>a.t&&tiered(a.k));
// The best tier a stat can reach on this item (item level gates T1-T3: items.js TIER_MIN_IL).
const bestTierFor=it=>{for(let t=1;t<=TIER_N;t++)if(it.ilvl>=TIER_MIN_IL[t])return t;return TIER_N;};
// Stats that can be added keeping the item's rarity (magic 1 + 1, rare 3 + 3), not already on it.
function curAddPool(it,rar=it.rarity){const have=new Set(it.affs.map(a=>a.k)),fresh=k=>!have.has(k)&&(k!=='resist'||!RES_KEYS.every(x=>have.has(x)));
  if(isCharm(it))return charmStats(it)<CHARM[it.size].max?charmPool(it,it.cls).filter(fresh):[];
  return affPool(it).filter(k=>fresh(k)&&affFits(it,k,rar));}
// The catalyst on the item: tiers T1-T3 (precision) and/or a stat group one new stat must come from.
const catT=it=>it.cat==='precision'?{il:it.ilvl,worst:3}:{il:it.ilvl};
const newAff=(it,k)=>isCharm(it)?(it.cat==='precision'?rollAff(k,it.ilvl,charmRm(it,k),{il:it.ilvl,worst:3},it.cls):charmAff(it,k)):rollAff(k,affLvl(it.ilvl,it.tier),1,catT(it),it.cls);
// A stat from the catalyst's group that can go on the item ('resist' in a pool allows each element), or null.
function catPick(it,pool){const C=it.cat&&CURS[it.cat],g=C&&Array.isArray(C.cat)?C.cat:null;if(!g)return null;
  const ok=g.filter(k=>pool.includes(k)||RES_KEYS.includes(k)&&pool.includes('resist'));return ok.length?pick(ok):null;}
// n keys from the pool (prefix/suffix limits p/q), the catalyst's stat first when it has one.
function keysWithCat(it,pool,n,p,q){const f=catPick(it,pool);if(!f)return isCharm(it)?pool.slice().sort(()=>Math.random()-0.5).slice(0,n):pickAffKeys(pool,n,p,q);
  const rest=pool.filter(k=>k!==f&&!(RES_KEYS.includes(f)&&k==='resist'));
  return [f].concat(isCharm(it)?rest.sort(()=>Math.random()-0.5).slice(0,n-1):pickAffKeys(rest,n-1,p-(isPre(f)?1:0),q-(isPre(f)?0:1)));}
// A tier's value for stat a on this item (charms: their own level and size multiplier).
const reTier=(it,a)=>isCharm(it)?tierVal(a.k,it.ilvl,a.t,charmRm(it,a.k)):tierVal(a.k,affLvl(it.ilvl,it.tier),a.t);
// Why a currency can't be used on this item (null: it can).
const QMAX=20,qualMax=it=>QMAX-(it.sup?15:0);
// Sockets and quality also work on uniques and set items (not Runebinds or charms).
function curBlockBase(k,it){if(!it||it.slot==='charm'||it.rb)return 'Not on charms or Runebinds';
  if(k==='whet')return !(it.slot==='weapon'||it.arm)?'Has no base damage or armor':(it.q||0)>=qualMax(it)?'Already at 20% quality':null;
  const mx=maxSockets(it);if(!mx)return 'This item type cannot hold sockets';
  if(k==='awl')return (it.sockets||0)<mx?null:`Already has ${mx} sockets`;
  if(k==='spindle')return it.socketed&&it.socketed.length?'Unsocket its stones first':mx>1||!it.sockets?null:'Holds only one socket';}
function curBlock(k,it){if(k==='memory')return it&&it.corrupt?'Corrupted: it can\'t be changed':memBlock(it); /* recipes.js */if(it&&it.corrupt)return 'Corrupted: it can\'t be changed';if(k==='corrupt')return !it||it.slot==='charm'||it.rb?'Not on charms or Runebinds':null;
  if(k==='awl'||k==='spindle'||k==='whet')return curBlockBase(k,it);
  if(CURS[k]&&CURS[k].om)return omBlock(k,it);
  if(CURS[k]&&CURS[k].bone)return boneBlock(k,it);
  if(k==='hammer')return hammerBlock(it);
  if(k==='splinter')return splBlock(it); // ev-breach.js
  if(CURS[k]&&CURS[k].ess)return !curEditable(it)?'Only magic and rare gear':essBlock(k,it);
  if(k==='crucible')return !it||it.slot==='charm'||it.rarity>2||it.rb?'Only white, magic and rare gear':it.sunfire?'Already burned by a Crucible':null;
  if(!curEditable(it))return 'Only white, magic and rare gear and charms';
  if(CURS[k]&&CURS[k].cat)return it.cat===k?'Already on this item':null;
  const n=statCount(it);
  if(isCharm(it)){if(k==='spark'||k==='crown')return 'Not on charms';if(k==='shard')return curAddPool(it).length?null:`Holds at most ${CHARM[it.size].max} stat${CHARM[it.size].max>1?'s':''}`;
    if(k==='cinder')return null;if(k==='ash')return charmStats(it)>=2?null:'A charm keeps at least one stat';}
  if(k==='spark')return it.rarity===0?null:'Only white items';
  if(k==='crown')return it.rarity!==1?'Only magic items':curAddPool(it,2).length?null:'No stat can be added';
  if(k==='shard')return it.rarity<1?'Only magic and rare items':n>=ADD_MAX?`Adding stops at ${ADD_MAX} stats`:curAddPool(it).length?null:'No free prefix or suffix';
  if(k==='cinder')return it.rarity===2?null:'Only rare items';
  if(k==='tear')return it.rarity<1||!tieredAffs(it).length?'Only magic and rare items':tieredAffs(it).some(a=>!a.fz)?null:'Its only stat like that is locked';
  if(k==='ash')return it.rarity<1||!n?'No stats to remove':fzFree(it).length?null:'Its only stat is locked';
  if(k==='star')return it.rarity<1?'Only magic and rare items':tieredAffs(it).some(a=>a.t>bestTierFor(it))?null:'Every stat is already at its best tier';
  return 'Unknown';}
// Applies currency k to the item (pays one). Returns a short text of what happened, or null.
function useCur(k,it){if(curCount(k)<1||curBlock(k,it))return null;let msg='';
  if(k==='memory'){msg=memUse(it);CUR[k]--;if(!CUR[k])delete CUR[k];storeCur();playSfx('chime');return msg;}
  const before=memOf(it),cat=it.cat,om=omOn(k,it)&&(k!=='shard'||omTwo(it));
  if(CURS[k].om){it.om=k;CUR[k]--;if(!CUR[k])delete CUR[k];storeCur();playSfx('chime');return 'Waiting: it works with the next '+OMENS[CURS[k].om].orb+' on this item';}
  if(CURS[k].cat){it.cat=k;CUR[k]--;if(!CUR[k])delete CUR[k];storeCur();playSfx('chime');return 'Ready: the next Spark, Crown, Shard or Cinder on this item uses it';}
  if(k==='corrupt'){msg=corruptItem(it,om);delete it.om;CUR[k]--;if(!CUR[k])delete CUR[k];storeCur();playSfx(/nothing happened/.test(msg)?'craft_fail':'phase');return msg;}
  if(k==='splinter'){msg=splUse(it);if(msg)memSet(it,before);return msg;}
  if(CURS[k].ess)msg=essUse(k,it);
  else if(CURS[k].bone)msg=boneUse(k,it);
  else if(k==='hammer')msg=hammerUse(it,om);
  else if(k==='crucible'){it.sunfire=true;it.imp=(it.imp||[]).concat([{k:'allsk',v:1}]);msg='+1 to All Skills, burned in';}
  else if(k==='awl'){it.sockets=(it.sockets||0)+1;msg=`Now ${it.sockets} socket${it.sockets>1?'s':''}`;}
  else if(k==='spindle'){const mx=maxSockets(it),was=it.sockets||0;let n=randi(1,mx);if(mx>1)while(n===was)n=randi(1,mx);it.sockets=n;msg=`Now ${n} socket${n>1?'s':''}`;}
  else if(k==='whet'){it.q=Math.min(qualMax(it),(it.q||0)+5);msg=`Quality ${it.q+(it.sup?15:0)}%`;}
  else if(k==='spark'){const keys=keysWithCat(it,curAddPool(it,1),randi(1,2),1,1);it.affs=keys.map(x=>newAff(it,x));msg='Awakened: now magic';}
  else if(k==='crown'){const P=curAddPool(it,2);it.affs.push(newAff(it,catPick(it,P)||pick(P)));
    while(it.affs.length<3){const Q=curAddPool(it,2);if(!Q.length)break;it.affs.push(newAff(it,pick(Q)));} /* rare starts at 3 stats (smith.js restat) */msg='Ascended: now rare';}
  else if(k==='shard'){const P=curAddPool(it),a=newAff(it,catPick(it,P)||pick(P));it.affs.push(a);msg='Added '+affText(a,1,it.cls)+(a.t?` (T${a.t})`:'');
    if(om){const Q=curAddPool(it);if(Q.length){const b=newAff(it,pick(Q));it.affs.push(b);msg+=' and '+affText(b,1,it.cls)+(b.t?` (T${b.t})`:'');}}}
  else if(k==='cinder'){if(om&&omStats(it).length)omCinder(it);else if(fzOf(it))fzCinder(it);else if(isCharm(it)){const C=CHARM[it.size],sk=it.affs.filter(a=>a.k==='skill');it.affs=sk.concat(keysWithCat(it,charmPool(it,it.cls),randi(C.n[0],C.n[1]),9,9).map(x=>newAff(it,x)));}
    else it.affs=keysWithCat(it,affPool(it),rerollN(it),MAX_PRE,MAX_SUF).map(x=>newAff(it,x)).concat(Math.random()<0.3?[{k:'skill',s:rndSkill(it.cls),v:1}]:[]);msg='Every stat rerolled';}
  else if(k==='tear'){for(const a of tieredAffs(it))if(!a.fz)a.v=reTier(it,a);msg='Values rerolled, tiers kept';}
  else if(k==='ash'){const st=fzFree(it),a=om?omWorst(st):pick(st);it.affs.splice(it.affs.indexOf(a),1);msg='Removed '+affText(a,1,it.cls);}
  else if(k==='star'){const best=bestTierFor(it),a=om?omStar(it):pick(tieredAffs(it).filter(x=>x.t>best));a.t--;a.v=reTier(it,a);msg=`${affText(a,1,it.cls)} rose to T${a.t}`;}
  if(om){msg+=` · ${CURS[it.om].name} used`;delete it.om;}
  if(CRAFTS_ADD.has(k)&&cat){delete it.cat;msg+=` · ${CURS[cat].name} used`;} // a catalyst lasts one craft
  if(!['awl','spindle','whet','crucible'].includes(k)){delete it.addOpts;if(isCharm(it))it.name=charmName(it);else restat(it);}memSet(it,before);CUR[k]--;if(!CUR[k])delete CUR[k];storeCur();
  if(k==='star')playSfx('unique');else craftSfx();return msg;}
// ---------- drops ----------
// Chance per kill (normal, champion pack member, champion, zone boss, act boss: those always drop some), x DIFFS loot.cur.
const CUR_DROP={normal:0.021,elite:0.084, // v1.0.99: normal and elite 30% less
  su:0.6,zboss:1.5,boss:2.5,chest:0.8};
// Abyssal Embers drop only where Hell's rules apply: Hell, the endless depths after Nightmare, maps.
function rollCurKey(){const d=PD(),w=k=>k==='corrupt'&&diffHere()<2?0:CURS[k].w*(k==='star'?1+d/40:1);let r=Math.random()*CUR_KEYS.reduce((a,k)=>a+w(k),0);
  for(const k of CUR_KEYS){r-=w(k);if(r<0)return k;}return 'spark';}
function dropCurrency(e,kind){let n=(CUR_DROP[kind]||0)*lootHere().cur;
  for(;n>0;n--)if(n>=1||Math.random()<n){let x=e.x+rand(-30,30),y=e.y+rand(-30,30);if(blockedAt(x,y,4)){x=G.p.x;y=G.p.y;}const l={x,y,cur:rollCurKey(),t:0};G.loot.push(l);playSfx(l.cur==='star'?'rune':'chime');}}
function pickCur(l){l.taken=true;curAdd(l.cur);const C=CURS[l.cur];floatText(l.x,l.y-20,C.name,C.col,false);playSfx('pickup');}
function drawCurLoot(l,bob){const C=CURS[l.cur],x=l.x,y=l.y+bob;softShadow(x,y+8,8,3,0.8);
  ctx.fillStyle='rgba(0,0,0,.6)';ctx.beginPath();ctx.arc(x,y,9,0,TAU);ctx.fill();ctx.strokeStyle=C.col;ctx.lineWidth=1.5;ctx.stroke();
  ctx.fillStyle=C.col;ctx.font='12px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(C.ic,x,y+0.5);ctx.textBaseline='alphabetic';
  lootLabel(x,y-16,C.name,C.col,C.col,null,null,true);}
// ---------- the pouch window ----------
let curFor=null; // {it, equipped}: crafting this item; null: just looking
function openCurrency(it,equipped){curFor=it?{it,equipped}:null;renderCurrency();$('curOv').classList.remove('hidden');if(!it)setPause();}
function closeCurrency(){$('curOv').classList.add('hidden');const f=curFor;curFor=null;if(f)openItem(f.it,f.equipped);else setPause();}
function renderCurrency(){const it=curFor&&curFor.it;
  $('curSub').innerHTML=it?`Crafting <b style="color:${itCol(it)}">${esc(it.name)}</b>: tap a currency to use one.`:'Currency drops from monsters and is shared by all your heroes. Use it at the ✦ Crafting Bench in town.';
  $('curList').innerHTML=CUR_KEYS.filter(k=>!(CURS[k].ess||CURS[k].om||CURS[k].bone||CURS[k].hammer)||curCount(k)>0).map(k=>{const C=CURS[k],n=curCount(k),why=it?(n<1?'None left':curBlock(k,it)):null;
    return `<div class="slot${it&&!why?' cur-ok':''}${it&&why?' unk':''}" data-cur="${k}"><div class="ic" style="color:${C.col}">${C.ic}</div><div class="info"><b style="color:${C.col}">${C.name}</b> <span class="fdim">×${n}</span><div>${esc(C.desc)}</div>${why&&n>0?`<div class="fdim">${esc(why)}</div>`:''}</div></div>`;}).join('');
  if(it)$('curList').querySelectorAll('[data-cur]').forEach(el=>el.onclick=()=>{const k=el.dataset.cur,msg=useCur(k,it);if(!msg)return;toast(CURS[k].name,msg);refreshStats();renderInv();saveChar();renderCurrency();});}
const curAny=it=>CUR_KEYS.some(k=>curCount(k)>0&&!curBlock(k,it));
tap('curClose',closeCurrency);
tap('curBtn',()=>openCurrency(null));
// ---------- the Crafting Bench (v1.0.77): the only place to use currency, in every town ----------
// Left: every item you can craft (worn, charm pouch, bag); right: the chosen item's card and the currencies for it.
let benchSel=null;
function benchItems(){const c=G.char;return EQ_SLOTS.map(s=>c.equip[s]).concat(c.w2?[c.w2.mainhand,c.w2.offhand]:[]).filter(Boolean).concat(charmsOf(c),c.bag).filter(it=>!it.rb);}
function openBench(){if(!G.char||G.paused||!G.inTown)return;benchSel=null;recipeSync();$('benchOv').classList.remove('hidden');renderBench();setPause();}
function closeBench(){$('benchOv').classList.add('hidden');benchSel=null;setPause();}
function renderBench(){const c=G.char,items=benchItems();if(benchSel&&!items.includes(benchSel))benchSel=null;
  const have=CUR_KEYS.filter(k=>curCount(k)>0);
  $('benchCur').innerHTML=have.length?have.map(k=>`<span title="${CURS[k].name}" style="color:${CURS[k].col}">${CURS[k].ic} ${curCount(k)}</span>`).join(' &nbsp; '):'<span class="fdim">No currency yet: it drops from monsters, more in harder places.</span>';
  $('benchGrid').innerHTML=items.length?items.map(it=>{let h=cellHtml(it).replace('class="cell','class="cell'+(it===benchSel?' sel':''));const w=baseWorth(it);return w&&w.keep?h.replace(/^(<div[^>]*)>/,'$1 style="box-shadow:inset 0 0 0 2px #f2d04a">'):h;}).join(''):'<p class="fdim" style="grid-column:1/-1">Nothing to craft.</p>';
  [...$('benchGrid').children].forEach((el,i)=>{if(items[i])el.onclick=()=>{benchSel=items[i];renderBench();};});
  const it=benchSel;
  if(!it){$('benchInfo').innerHTML='<p class="fdim">Pick an item on the left. Currency is shared by all your heroes.</p>'+splForgeHtml()+recipeHtml(null);splForgeBind($('benchInfo'));return;} // ev-breach.js
  let h=tipCard(it,c);
  {const w=baseWorth(it);if(w)h+=`<p style="color:${w.keep?'#f2d04a':'#9c8b72'}">${w.text}</p>`;}
  if(it.om&&CURS[it.om])h+=`<div class="slot" data-omoff="1"><div class="ic">${CURS[it.om].ic}</div><div class="info"><b style="color:${CURS[it.om].col}">${CURS[it.om].name} is waiting</b><div>${esc(CURS[it.om].desc)}</div><div class="fdim">Tap to take it back off</div></div></div>`;
  h+=desBench(it)+leBench(it);
  const rows=CUR_KEYS.filter(k=>curCount(k)>0).map(k=>{const C=CURS[k],why=curBlock(k,it);
    return `<div class="slot${why?' unk':' cur-ok'}" data-cur="${k}"><div class="ic" style="color:${C.col}">${C.ic}</div><div class="info"><b style="color:${C.col}">${C.name}</b> <span class="fdim">×${curCount(k)}</span><div>${esc(C.desc)}</div>${why?`<div class="fdim">${esc(why)}</div>`:''}${C.bone&&!why&&desEats(it)?'<div style="color:#ff8a7a">⚠ One random stat will be eaten first</div>':''}${omNote(k,it)?`<div style="color:${CURS[it.om].col}">${esc(omNote(k,it))}</div>`:''}</div></div>`;});
  h+=recipeHtml(it)+'<h4 style="margin:14px 0 6px;color:#c890ff">✦ Currency</h4>';
  h+=rows.length?rows.join(''):'<p class="fdim">You have no currency.</p>';
  $('benchInfo').innerHTML=h;recipeBind($('benchInfo'),it);
  desBind($('benchInfo'),it);leBind($('benchInfo'),it);
  $('benchInfo').querySelectorAll('[data-omoff]').forEach(el=>el.onclick=()=>{omTakeOff(it);saveChar();renderBench();});
  $('benchInfo').querySelectorAll('[data-cur]').forEach(el=>el.onclick=()=>{const k=el.dataset.cur,msg=useCur(k,it);if(!msg)return;
    toast(CURS[k].name,msg);refreshStats();renderInv();saveChar();renderBench();});}
tap('benchClose',closeBench);
tapNow('benchBtn',openBench);
// The bench in town: a dark table with a glowing rune cloth and a few floating orbs of currency.
function drawBench(){const {x,y}=G.bench,t=G.time;
  if(propArt(ctx,'lectern',x,y+12,1.25)){const g=0.55+0.45*Math.sin(t*2.3); /* propart.js: a lectern with an open book of recipes */
    for(const [col,k] of [['#9ab0ff',0],['#ffb040',1],['#c890ff',2]]){const a=t*1.4+k/3*TAU;ctx.fillStyle=col;ctx.globalAlpha=0.85*g+0.15;ctx.beginPath();ctx.arc(x+Math.cos(a)*20,y-44+Math.sin(a)*5,3.5,0,TAU);ctx.fill();}ctx.globalAlpha=1;
    ctx.font='12px Georgia';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000';ctx.strokeText('Crafting Bench',x,y-62);ctx.fillStyle='#c890ff';ctx.fillText('Crafting Bench',x,y-62);return;}
  ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(x-34,y+10,68,7);
  ctx.fillStyle='#3a2a20';ctx.strokeStyle='#140d08';ctx.lineWidth=2;for(const o of [-26,22])ctx.fillRect(x+o,y-2,5,14);
  ctx.fillStyle='#5a4030';ctx.fillRect(x-32,y-10,64,10);ctx.strokeRect(x-32,y-10,64,10);
  ctx.fillStyle='#3a1f4f';ctx.fillRect(x-20,y-11,40,6);
  const g=0.55+0.45*Math.sin(t*2.3);ctx.strokeStyle=`rgba(210,160,255,${g})`;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y-8,4,0,TAU);ctx.moveTo(x-14,y-8);ctx.lineTo(x-8,y-8);ctx.moveTo(x+8,y-8);ctx.lineTo(x+14,y-8);ctx.stroke();
  for(const [col,k] of [['#9ab0ff',0],['#ffb040',1],['#c890ff',2]]){const a=t*1.4+k/3*TAU;ctx.fillStyle=col;ctx.globalAlpha=0.85;ctx.beginPath();ctx.arc(x+Math.cos(a)*18,y-26+Math.sin(a)*5,3.5,0,TAU);ctx.fill();}ctx.globalAlpha=1;
  ctx.font='12px Georgia';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000';ctx.strokeText('Crafting Bench',x,y-44);ctx.fillStyle='#c890ff';ctx.fillText('Crafting Bench',x,y-44);}
// ---------- corruption (v1.0.73): the Abyssal Ember ----------
// One of four outcomes, a quarter each, then the item is corrupted for good (no currency, no Blacksmith crafts; upgrades
// with gold and socketing stones still work). Magic, rare and white items: a corrupted implicit; one stat a tier up (past
// what its item level allows); every stat rerolled at T1-T3; or nothing. Uniques and set items: an extra power (uniques);
// a corrupted implicit; their stats 15-25% stronger; or nothing.
const CORRUPT_IMP={quiver:[['aspd',10],['critd',20],['evade',5]],weapon:[['skd'+0,30],['bossdmg',18],['critd',25],['aspd',10]],focus:[['spell',18],['cdr',8],['bossdmg',15]],shield:[['block',6],['dr',5],['ares',12]],
  helm:[['maxres',1],['lifepct',8],['evade',6]],body:[['maxres',2],['lifepct',10],['dr',6]],gloves:[['aspd',9],['critd',20],['bossdmg',12]],boots:[['move',8],['evade',6],['ares',12]],
  belt:[['lifepct',8],['potheal',30],['pot',1]],ring:[['ares',10],['bossdmg',12],['crit',2.5]],amulet:[['allsk',1],['lifepct',8],['ares',12]]};
function corruptItem(it,sure){it.corrupt=true;const none=()=>sure?imp():'Corrupted: nothing happened'; /* sure: Omen of Fortune */const r=Math.random(),uq=it.rarity===3||it.rarity===5;delete it.addOpts;
  const imp=()=>{const P=CORRUPT_IMP[it.slot]||CORRUPT_IMP.ring,[k0,v]=pick(P),k=k0==='skd0'?rndSkd(it.cls||G.char.cls):k0;it.imp=(it.imp||[]).concat([{k,v,corrupt:1}]);return `Corrupted: ${affText({k,v},1,it.cls||G.char.cls)}`;};
  if(uq){if(r<0.25&&it.rarity===3){const have=new Set(itemPowers(it)),cls=it.cls||G.char.cls,ks=Object.keys(UPOW).filter(k=>!have.has(k)&&(!UPOW[k].cls||UPOW[k].cls===cls||UPOW[k].cls===kin(cls)));
      if(ks.length){it.cpw=pick(ks);return `Corrupted: a new power! ${UPOW[it.cpw].t}`;}}
    if(r<0.5)return imp();if(r<0.75){for(const a of it.affs)if(a.k!=='skill'&&AFF[a.k]&&!AFF[a.k].flat||AFF[a.k]&&AFF[a.k].flat&&!['pot','block','maxres','allsk'].includes(a.k))a.v=fmtAff(a.k,a.v*rand(1.15,1.25));return 'Corrupted: its stats grew stronger';}
    return none();}
  if(r<0.25)return imp();
  if(r<0.5){const T=it.affs.filter(a=>a.t>1&&!a.fz&&tiered(a.k));if(T.length){const a=pick(T);a.t--;a.v=reTier(it,a);return `Corrupted: ${affText(a,1,it.cls)} rose to T${a.t}`;}return none();}
  if(r<0.75&&it.rarity>=1){const n=Math.max(1,it.affs.filter(a=>a.k!=='skill').length);it.affs=fzReroll(it,[fzOf(it)].filter(Boolean),n,k=>rollAff(k,affLvl(it.ilvl,it.tier),1,{il:it.ilvl,worst:3},it.cls),pickAffKeys,it.rarity===1?1:MAX_PRE,it.rarity===1?1:MAX_SUF);restat(it);return 'Corrupted: every stat rerolled at T1–T3';}
  return none();}
