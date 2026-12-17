'use strict';
// Blacksmith (town): crafting with gold plus materials that salvaging now yields.
//   Reforge      a rare: reroll all of its stats; with a stat chosen, that one is kept (costs 50% more)
//   Enchant      a magic, rare or unique item: reroll one chosen stat into a different one
//   Hone         a magic, rare or unique item: the chosen stat keeps its kind and gets a new number (can be worse)
//   Quality      a white or blue item with base damage or armor: make it Superior (+15% base stats, once)
//   Add Socket   an item with no sockets (that can hold them): give it one. Expensive.
//   Upgrade Base a white item (sockets and Superior kept): same archetype, one tier higher, up to Tier V.
//                A unique can do this once, at a much higher price.
//   Add Stat     a white, magic or rare item with under 4 stats (a 5th and 6th only drop): roll 3 new stats and pick one to add
//   Remove Stat  a white, magic or rare item: take off the chosen stat
// Stat crafts (Add, Remove, Enchant, Hone, Reforge) on white, magic and rare items are limited: twice the item's
// base tier (Tier III = 6 crafts), rings and amulets by their act. Upgrade a white base first for more crafts.
// The stat count sets the rarity: 0 white, 1-2 magic, 3-6 rare.
// Charms and Runebinds can't be smithed.
// Salvage materials, one per rarity: white → Iron Scrap, magic → Arcane Dust, rare → Rare Crystal,
// unique and Runebind → Primal Shard. Items from later acts give more.
const MATS={scrap:{name:'Iron Scrap',ic:'🔩',from:'white items',use:'Quality, Add Socket, Upgrade Base'},dust:{name:'Arcane Dust',ic:'✨',from:'blue items and charms',use:'Enchant, Reforge, Add Socket, Upgrade Base'},
  essence:{name:'Rare Crystal',ic:'💠',from:'yellow items and grand charms',use:'Reforge, Enchant a rare, Add Socket, Upgrade Base'},primal:{name:'Primal Shard',ic:'🔶',from:'uniques, set items and Runebinds',use:'Enchant a unique, Upgrade Base to Tier IV–V'}};
const MAT_KEYS=Object.keys(MATS);
// Old saves had essence (magic tier) and shard (rare tier); the shard key marks that format.
const matsOf=c=>{const m=c.mats&&typeof c.mats==='object'?c.mats:(c.mats={});
  if('shard' in m){const e=m.essence,sh=m.shard;delete m.shard;m.dust=(+m.dust||0)+(+e||0);m.essence=+sh||0;}
  for(const k of MAT_KEYS)if(!(m[k]>=0))m[k]=0;return m;};
const matText=m=>MAT_KEYS.filter(k=>m[k]).map(k=>`${m[k]}${MATS[k].ic}`).join(' ');
// v1.0.50: about 40% as many items drop as before, so white, blue and yellow items give 2.5x the materials (5 instead of 2),
// keeping the materials per act (and so the smith's costs) where they were.
// v1.0.99: rares, magic items, uniques and set items drop less often (items.js DROP_RAR), so each gives more.
const RARITY_MAT=['scrap','dust','essence','primal','primal','primal'],RARITY_MAT_N=[5,6,8,3,3,3];
// Act the item comes from (1..5, endless items count as act 5), and the yield multiplier: x1 in Act 1 up to x3 in Act 5.
const itemAct=it=>clamp(Math.floor(((it.ilvl||1)-1)/5)+1,1,5);
const salvageMul=it=>1+0.5*(itemAct(it)-1);
// What salvaging an item gives besides gold (charms give dust, grand charms also essence). Fixed, so previews are exact.
function salvageMats(it){const mul=salvageMul(it)*(it.anc?2:1); // items.js: Ancient salvage gives double
  if(it.slot==='charm')return it.size==='grand'?{dust:Math.round(2*mul),essence:Math.round(mul)}:{dust:Math.round(mul)};
  const k=RARITY_MAT[it.rarity];return k?{[k]:Math.round(RARITY_MAT_N[it.rarity]*mul)}:{};}
// Auto-salvage on pickup (loot filter option): plain white items only; socketed whites are Runebind bases and are kept.
const autoSalvages=(c,it)=>!!(c.filter&&c.filter.autoSalv)&&it.rarity===0&&!it.bq&&it.slot!=='charm'&&!it.sockets&&!it.lock;
function autoSalvage(c,it){const gold=salvageValue(it);c.gold+=gold;return {gold,mats:grantSalvage(c,it)};}
function grantSalvage(c,it){shardSalvage(it); /* lootworth.js */const g=salvageMats(it),m=matsOf(c);for(const k in g)m[k]+=g[k];return g;}
function addMats(a,b){for(const k in b)a[k]=(a[k]||0)+b[k];return a;}

// ---------- operations ----------
// Material costs grow with the item's act by the same multiplier as salvage yields, so crafting on
// Act 5 gear costs Act 5 materials. Sized from a full clear of one act (5 depths), salvaging about
// half of the drops: that pays for roughly 4 Qualities, 5 blue Enchants, 3 Reforges and 1-2 Add Sockets.
const matCost=(it,m)=>{const mul=salvageMul(it),o={};for(const k in m)o[k]=Math.round(m[k]*mul);return o;};
// v1.0.51: gold prices lowered about 25-30% (materials unchanged: salvage yields were raised with the drop change).
const SMITH_OPS={
  reforge:{name:'Reforge',desc:(it,keep)=>keep!=null&&it.affs[keep]?'Reroll every stat except the chosen one (+50% cost)':'Reroll every stat of a rare (tap a stat first to keep it)',
    cost:(it,keep)=>{const k=keep!=null&&it.affs&&it.affs[keep]&&!it.affs[keep].fz?REFORGE_KEEP:1,o={gold:Math.round((30+it.ilvl*9)*k)},m=matCost(it,{essence:4,dust:4});for(const x in m)o[x]=Math.round(m[x]*k);return o;}},
  enchant:{name:'Enchant',desc:'Reroll the chosen stat into a different one',cost:it=>({gold:20+it.ilvl*6,...matCost(it,{dust:5,...(it.rarity===3||it.rarity===5?{primal:1}:it.rarity===2?{essence:2}:{})})})},
  hone:{name:'Hone',desc:'Same stat, new number (it can come out lower)',cost:it=>({gold:15+it.ilvl*4,...matCost(it,{dust:3,...(it.rarity===3||it.rarity===5?{primal:1}:it.rarity===2?{essence:1}:{})})})},
  quality:{name:'Quality',desc:'Superior: +15% base damage or armor',cost:it=>({gold:15+it.ilvl*4,...matCost(it,{scrap:8})})},
  socket:{name:'Add Socket',desc:'Give an item without sockets one socket',cost:it=>({gold:100+it.ilvl*20,...matCost(it,{scrap:10,dust:10,essence:5})})},
  add:{name:'Add Stat',desc:it=>it.addOpts&&it.addOpts.length?'Pick the stat you rolled (already paid)':'Roll 3 new stats, pick one to add',cost:it=>it.addOpts&&it.addOpts.length?{gold:0}:addPrice(it)},
  remove:{name:'Remove Stat',desc:'Take off the chosen stat',cost:it=>({gold:15+it.ilvl*4,...matCost(it,{scrap:4,dust:3})})},
  upbase:{name:'Upgrade Base',desc:it=>it.tier>=1&&it.tier<5?`Same ${baseKindName(it)}, Tier ${TIER_NAME[it.tier-1]} → ${TIER_NAME[it.tier]}: stronger base stats`:'Raise the base one tier',cost:it=>upbaseCost(it)}
};
// ---------- stat crafts ----------
const MAX_STATS=MAX_PRE+MAX_SUF,ADD_OPTS=3,CRAFT_OPS=new Set(['add','remove','enchant','hone','reforge']),REFORGE_KEEP=1.5;
const craftLimited=it=>it.rarity>=0&&it.rarity<=2&&it.slot!=='charm';
const craftMax=it=>2*(it.tier||itemAct(it));
const craftsLeft=it=>Math.max(0,craftMax(it)-(it.crafts||0));
const statCount=it=>it.affs.filter(a=>a.k!=='skill').length;
// Rarity and name follow the stats: 0 white, 1-2 magic (prefix/suffix name), 3+ rare (a rare keeps its name).
function restat(it){const was=it.rarity,n=it.affs.length;it.rarity=n>=3?2:n?1:0;
  const plain=String(it.base||'').replace(/^Superior /,''),sup=it.sup?'Superior ':'';
  if(it.rarity===0){it.base=sup+plain;it.name=it.base;delete it.addOpts;delete it.addRr;return;}
  it.base=plain;
  if(it.rarity===1){const st=it.affs.filter(a=>a.k!=='skill'),a0=st[0]&&AFF[st[0].k],a1=st[1]&&AFF[st[1].k];it.name=sup+(a0?a0.pre+' ':'')+plain+(a1?' '+a1.suf:'');}
  else if(was!==2)it.name=sup+pick(RARE_A)+' '+pick(RARE_B[it.slot]);}
// Stats Add Stat can roll: the item's pool minus what it already has.
// Stats Add Stat can roll: not already on the item, with an open prefix or suffix slot for the rarity it will have (items.js).
const addPool=it=>{const have=new Set(it.affs.map(a=>a.k)),r=statCount(it)+1>=3?2:1;return affPool(it).filter(k=>!have.has(k)&&(k==='resist'?!RES_KEYS.every(x=>have.has(x)):true)&&affFits(it,k,r));};
const smithT=it=>it.rarity<=2?{il:it.ilvl}:null; // tiers on white, magic and rare crafts (uniques keep their old way)
const rollAddOpts=it=>addPool(it).sort(()=>Math.random()-0.5).slice(0,ADD_OPTS).map(k=>rollAff(k,affLvl(it.ilvl,it.tier),1,{il:it.ilvl},it.cls));
// v1.0.182: new options for a pending Add Stat. No craft used; each reroll of the same offer costs 50% more (it.addRr).
const REROLL_STEP=1.5;
const addPrice=it=>({gold:20+it.ilvl*7,...matCost(it,{dust:4,...(statCount(it)>=2?{essence:3}:{})})});
function rerollCost(it){const m=REROLL_STEP**(it.addRr||0),o=addPrice(it);for(const k in o)o[k]=Math.round(o[k]*m);return o;}
function rerollAdd(it){const c=G.char;if(it.corrupt||!it.addOpts||!it.addOpts.length||statCount(it)>=ADD_MAX||!addPool(it).length)return false;
  const cost=rerollCost(it);if(!canPay(c,cost))return false;pay(c,cost);it.addRr=(it.addRr||0)+1;it.addOpts=rollAddOpts(it);saveChar();return true;}
// Picks one of the rolled options (free: Add Stat already paid). Returns true on success.
function chooseAdd(it,i){const o=it.addOpts&&it.addOpts[i];if(!o||statCount(it)>=ADD_MAX)return false;
  it.affs.push(o.t?{k:o.k,v:o.v,t:o.t}:{k:o.k,v:o.v});delete it.addOpts;delete it.addRr;restat(it);refreshStats();saveChar();return true;}
// ---------- Upgrade Base ----------
// Cost of the step to the next tier; Tier IV and V need Primal Shards. A unique or set item pays 3x gold, 2x materials and 5 more Primal Shards.
const UPBASE_STEP={2:{gold:175,scrap:15,dust:6},3:{gold:500,scrap:30,dust:12,essence:4},4:{gold:1250,scrap:50,dust:20,essence:8,primal:3},5:{gold:3200,scrap:80,dust:30,essence:12,primal:6}};
function upbaseCost(it){const S=UPBASE_STEP[Math.min(5,(it.tier||1)+1)],o={...S};
  if(it.rarity===3||it.rarity===5){o.gold*=3;for(const k of MAT_KEYS)if(o[k])o[k]*=2;o.primal=(o.primal||0)+5;}return o;}
const baseKindName=it=>it.slot==='weapon'?WEAPONS[it.wt].name:it.slot==='body'?BODY[it.kind].name:it.slot==='focus'?FOCUS[it.kind].name:TYPES[it.slot].name;
// Implicits that grow with base level: how much per level (the slope of their roll), or a capped bonus.
const IMP_SLOPE={life:3.5,res:0.8,regen:0.35};
// The base one tier up, without changing the item: {tier, base, dmin, dmax, arm, imp}. Current rolls (and Superior's +15%)
// carry over as a ratio of the base formula, so a well-rolled base stays well rolled.
function upgradedBase(it){const t=it.tier,t2=t+1,b1=baseLvl(t,it.ilvl),b2=baseLvl(t2,it.ilvl),o={tier:t2};
  const plain=String(it.base||'').replace(/^(Superior |Honed |Exquisite )+/,''),sameIdx=(lists)=>{const i=Math.max(0,lists[t-1].indexOf(plain));return lists[t2-1][Math.min(i,lists[t2-1].length-1)];};
  let base;
  if(it.slot==='weapon'){const W=WEAPONS[it.wt];base=W.bases[t2-W.act];const r=(5+b2*2.4)/(5+b1*2.4);o.dmin=it.dmin*r;o.dmax=it.dmax*r;}
  else if(it.slot==='body'){base=sameIdx(BODY[it.kind].bases);o.arm=it.arm*(6+b2*3)/(6+b1*3);}
  else if(it.slot==='focus')base=sameIdx(FOCUS[it.kind].bases);
  else if(KINDS[it.slot]&&KINDS[it.slot][it.kind])base=KINDS[it.slot][it.kind].bases[t2-1];
  else base=sameIdx(BASES[it.slot]);
  if(ARM[it.slot]&&it.arm)o.arm=it.arm*(ARM[it.slot][0]+b2*ARM[it.slot][1])/(ARM[it.slot][0]+b1*ARM[it.slot][1]);
  if(it.imp)o.imp=it.imp.map(a=>{a={...a};const d=b2-b1;
    if(it.slot==='shield'&&a.k==='block')a.v+=Math.round(Math.min(8,b2*0.25)-Math.min(8,b1*0.25));
    else if(it.slot==='focus'&&a.k==='spell')a.v+=Math.round(Math.min(10,b2*0.3)-Math.min(10,b1*0.3));
    else if(IMP_SLOPE[a.k])a.v=AFF[a.k].dec?+(a.v+IMP_SLOPE[a.k]*d).toFixed(1):Math.round(a.v+IMP_SLOPE[a.k]*d*(it.slot==='belt'?0.7:1));
    return a;});
  o.base=(it.sup&&it.rarity===0?'Superior ':'')+(it.bq?BASE_Q[it.bq].name+' ':'')+base;return o;}
function applyUpgradedBase(it){const o=upgradedBase(it);Object.assign(it,o);if(it.rarity===0)it.name=it.base;if(it.rarity===3||it.rarity===5)it.tierUp=true;}
// Base stat lines before → after, for the confirmation popup.
function upbasePreview(it){const o=upgradedBase(it),rows=[['Base',`${esc(it.base)} (Tier ${TIER_NAME[it.tier-1]})`,`${esc(o.base)} (Tier ${TIER_NAME[o.tier-1]})`]];
  if(it.slot==='weapon')rows.push(['Damage',`${Math.round(it.dmin)}–${Math.round(it.dmax)}`,`${Math.round(o.dmin)}–${Math.round(o.dmax)}`]);
  if(it.arm)rows.push(['Armor',Math.round(it.arm),Math.round(o.arm)]);
  (it.imp||[]).forEach((a,i)=>{if(a.k!=='skill'&&o.imp[i].v!==a.v)rows.push(['',esc(affText(spdA(a,G.char.cls),1,it.cls)),esc(affText(spdA(o.imp[i],G.char.cls),1,it.cls))]);});
  return rows;}
// Why an operation can't be done on this item (or null if it can), ignoring cost.
function smithBlock(op,it,affIdx){if(it.corrupt)return 'Corrupted: it can\'t be changed';
  if(it.slot==='charm')return 'Charms cannot be smithed';
  if(it.rarity===4)return 'Runebinds cannot be changed';
  if(CRAFT_OPS.has(op)&&craftLimited(it)&&!(op==='add'&&it.addOpts&&it.addOpts.length)&&!craftsLeft(it))return `No crafts left (${craftMax(it)} on ${it.tier?'a Tier '+TIER_NAME[it.tier-1]+' base':'Act '+itemAct(it)+' jewelry'})`;
  if(['remove','enchant','hone'].includes(op)&&affIdx!=null&&it.affs[affIdx]&&it.affs[affIdx].fz)return 'Fractured: this stat is locked forever';
  if(op==='add'){if(!craftLimited(it))return 'Only white, magic and rare items';if(statCount(it)>=ADD_MAX)return `Adding stops at ${ADD_MAX} stats: a 5th and 6th only come from drops`;return addPool(it).length?null:'No stats left to add';}
  if(op==='remove'){if(!craftLimited(it))return 'Only white, magic and rare items';if(!it.affs.length)return 'No stats to remove';return affIdx==null||!it.affs[affIdx]?'Tap a stat above to choose it':null;}
  if(op==='reforge')return it.rarity===2?null:'Only rares can be reforged';
  if(op==='enchant'){if(!it.affs.length)return 'Only magic, rare and unique items have stats to enchant';return affIdx==null||!it.affs[affIdx]?'Tap a stat above to choose it':null;}
  if(op==='hone'){if(!it.affs.length)return 'Only magic, rare and unique items have stats to hone';if(affIdx==null||!it.affs[affIdx])return 'Tap a stat above to choose it';return it.affs[affIdx].k==='skill'?'A +1 skill stat has no number to change':null;}
  if(op==='quality'){if(it.rarity>1)return 'Only white and blue items';if(it.sup)return 'Already Superior';return it.slot==='weapon'||it.arm?null:'Has no base damage or armor';}
  if(op==='socket'){if(it.sockets)return 'Only items without sockets';return maxSockets(it)?null:'This item type cannot hold sockets';}
  if(op==='upbase'){if(![0,3,5].includes(it.rarity))return 'Only white items (socketed too), uniques and set items';if(!TIERED.has(it.slot)||!it.tier)return 'Rings and amulets have no base tier';
    if(it.tier>=5)return 'Already Tier V';if(it.rarity!==0&&it.tierUp)return 'Uniques and set items can only be upgraded one tier';return null;}
  return 'Unknown';
}
function canPay(c,cost){const m=matsOf(c);return c.gold>=cost.gold&&MAT_KEYS.every(k=>!cost[k]||m[k]>=cost[k]);}
function pay(c,cost){const m=matsOf(c);c.gold-=cost.gold;for(const k of MAT_KEYS)if(cost[k])m[k]-=cost[k];}
const affPool=it=>(TYPES[it.slot].pool?TYPES[it.slot].pool.concat(esPool(it)):AFF_KEYS).filter(k=>affCls(k,it.cls)&&(!AFF[k].myth||it.myth));
// Runs an operation if allowed and affordable. Returns true on success.
function smith(op,it,affIdx){const c=G.char;if(smithBlock(op,it,affIdx))return false;if(op==='add'&&it.addOpts&&it.addOpts.length)return false;
  const cost=SMITH_OPS[op].cost(it,affIdx);if(!canPay(c,cost)){playSfx('craft_fail');return false;}pay(c,cost);
  const rm=it.rarity===3?1.3:1;if(CRAFT_OPS.has(op)&&craftLimited(it))it.crafts=(it.crafts||0)+1;
  if(op==='add')it.addOpts=rollAddOpts(it);
  else if(op==='remove'){it.affs.splice(affIdx,1);restat(it);}
  else   if(op==='reforge')reforgeAffs(it,affIdx,rm);
  else if(op==='hone'){const a=it.affs[affIdx];it.affs[affIdx]=rollAff(a.k,affLvl(it.ilvl,it.tier),rm,smithT(it));}
  else if(op==='enchant'){const have=new Set(it.affs.map(a=>a.k)),old=it.affs[affIdx].k,same=k=>old==='skill'||isPre(k)===isPre(old),opts=affPool(it).filter(k=>!have.has(k)&&same(k)); // a prefix stays a prefix
    it.affs[affIdx]=opts.length?rollAff(pick(opts),affLvl(it.ilvl,it.tier),rm,smithT(it),it.cls):rollAff(old==='skill'?pick(affPool(it)):old,affLvl(it.ilvl,it.tier),rm,smithT(it),it.cls);
    if(it.rarity===1)restat(it);}
  else if(op==='quality'){it.sup=true;if(it.slot==='weapon'){it.dmin*=1.15;it.dmax*=1.15;}if(it.arm)it.arm*=1.15;it.name='Superior '+it.name;if(it.rarity===0)it.base='Superior '+it.base;}
  else if(op==='socket')it.sockets=1;
  else if(op==='upbase')applyUpgradedBase(it);
  refreshStats();saveChar();if(op==='add')playSfx('hammer');else craftSfx(); /* Add Stat: the chime comes when one is picked */return true;}

// Reforge: every stat rerolled; a kept stat (keep = its index) stays as it is, in its place, and the new stats
// fill the prefix/suffix room it leaves (never the same stat twice). A kept +1 skill means no second one.
function reforgeAffs(it,keep,rm){const K=keep!=null?it.affs[keep]:null,L=affLvl(it.ilvl,it.tier),T=smithT(it),n=rerollN(it);
  const F=fzOf(it);
  if(F){const keep2=K&&K!==F?[F,K]:[F];it.affs=fzReroll(it,keep2,Math.max(n,3),k=>rollAff(k,L,rm,T,it.cls),pickAffKeys,MAX_PRE,MAX_SUF);
    if(K&&K.k==='skill')it.affs.push(K);else if(Math.random()<0.3)it.affs.push({k:'skill',s:rndSkill(it.cls),v:1});return;}
  if(!K){it.affs=pickAffKeys(affPool(it),n,MAX_PRE,MAX_SUF).map(k=>rollAff(k,L,rm,T,it.cls));if(Math.random()<0.3)it.affs.push({k:'skill',s:rndSkill(it.cls),v:1});return;}
  const sk=K.k==='skill',pre=!sk&&isPre(K.k),pool=affPool(it).filter(k=>k!==K.k);
  const out=[];for(const k of pickAffKeys(pool,sk?n:n-1,MAX_PRE-(pre?1:0),MAX_SUF-(!sk&&!pre?1:0))){let a=rollAff(k,L,rm,T,it.cls);
    for(let t=0;t<12&&(a.k===K.k||out.some(b=>b.k===a.k));t++)a=rollAff(k,L,rm,T,it.cls); // 'resist' / 'skdmg' pick a kind when rolled
    if(a.k!==K.k&&!out.some(b=>b.k===a.k))out.push(a);}
  if(!sk&&Math.random()<0.3)out.push({k:'skill',s:rndSkill(it.cls),v:1});
  out.splice(Math.min(keep,out.length),0,K);it.affs=out;}

// ---------- salvage ----------
// Locked (favorite) items are never salvaged: not one by one, not in bulk.
const isLocked=it=>!!(it&&it.lock);
function toggleLock(it){if(it.lock)delete it.lock;else it.lock=true;saveChar();return !!it.lock;}
// Salvages one bag item: gold, materials, and any socketed gems/runes go back to the pouch.
function salvageItem(c,it){const i=c.bag.indexOf(it);if(i<0||isLocked(it))return null;c.bag.splice(i,1);returnStones(c,it);playSfx('hammer');
  const gold=salvageValue(it);c.gold+=gold;return {gold,mats:grantSalvage(c,it)};}
// Bag items the bulk button for a rarity takes. Locked items, charms and socketed items (Runebind bases, gems inside) are kept.
const bulkSalvageItems=(c,r)=>c.bag.filter(it=>it.rarity===r&&it.slot!=='charm'&&!it.sockets&&!isLocked(it)&&!fzOf(it));
// What a bulk salvage would give, without doing it.
function bulkSalvagePreview(c,r){const items=bulkSalvageItems(c,r),mats={};let gold=0;
  for(const it of items){gold+=salvageValue(it);addMats(mats,salvageMats(it));}
  const rest=c.bag.filter(it=>it.rarity===r&&it.slot!=='charm'&&!items.includes(it));
  return {items,gold,mats,kept:rest.length,locked:rest.filter(isLocked).length};}
function bulkSalvage(c,r){const {items}=bulkSalvagePreview(c,r),mats={};let gold=0;
  for(const it of items){const g=salvageItem(c,it);gold+=g.gold;addMats(mats,g.mats);}
  if(items.length)saveChar();return {n:items.length,gold,mats};}
const BULK=[{r:0,label:'white'},{r:1,label:'blue'},{r:2,label:'yellow'}];
// ---------- multi-select salvage (v1.0.50) ----------
// The Salvage tab has three tap modes: Inspect (one item, as before), Select (tap items to pick several) and Lock (tap
// to lock/unlock). Quick buttons add to the selection; they never take locked items, charms, uniques, set items or
// Runebinds (those can still be tapped in by hand, except locked ones). The rarity buttons leave socketed items out
// (they have their own button), since a socketed white is a Runebind base.
let salvMode='one';const salvPick=new Set();
const autoPickable=it=>it.slot!=='charm'&&!isLocked(it)&&it.rarity<=2&&!fzOf(it);
// a weapon or off-hand of another kind than what is worn may be for another build, so it is never "worse"
const otherKind=(c,it)=>{if(it.slot==='weapon'){const w=c.w2||{},h=[c.equip.mainhand,c.equip.offhand,w.mainhand,w.offhand].filter(o=>o&&o.slot==='weapon');return h.length>0&&!h.some(o=>WEAPON_KIND[o.wt]===WEAPON_KIND[it.wt]);}
  const o=c.equip.offhand;return ['shield','focus','quiver'].includes(it.slot)&&!(o&&o.slot===it.slot);};
const worseThanWorn=(c,it)=>{if(it.slot==='charm'||otherKind(c,it))return false;if(!fitsFor(c,it).length)return true;return power(calcStats(c,it))<power(calcStats(c))*0.999;};
const QUICK=[{k:'r0',label:'Normal',col:RCOL[0],f:(c,it)=>it.rarity===0&&!it.sockets},{k:'r1',label:'Magic',col:RCOL[1],f:(c,it)=>it.rarity===1&&!it.sockets},
  {k:'r2',label:'Rare',col:RCOL[2],f:(c,it)=>it.rarity===2&&!it.sockets},{k:'sock',label:'With sockets',col:'#9a8a70',f:(c,it)=>!!it.sockets},
  {k:'uq',label:'Uniques & sets',col:RCOL[3],all:1,f:(c,it)=>(it.rarity===3||it.rarity===5)&&it.slot!=='charm'&&!isLocked(it)&&!it.anc&&!it.sockets&&!fzOf(it)},
  {k:'worse',label:'Worse than worn',col:'#c06050',f:worseThanWorn}];
const quickItems=(c,k)=>{const Q=QUICK.find(q=>q.k===k);return Q?c.bag.filter(it=>(Q.all||autoPickable(it))&&Q.f(c,it)):[];};
function quickPick(c,k){for(const it of quickItems(c,k))salvPick.add(it);}
function togglePick(it){if(salvPick.has(it))salvPick.delete(it);else if(!isLocked(it))salvPick.add(it);}
// Drops picks that left the bag or got locked; returns the picked bag items in bag order.
function pickedItems(c){for(const it of [...salvPick])if(!c.bag.includes(it)||isLocked(it))salvPick.delete(it);return c.bag.filter(it=>salvPick.has(it));}
function pickPreview(c){const items=pickedItems(c),mats={},by=[0,0,0,0,0,0];let gold=0,stones=0;
  for(const it of items){gold+=salvageValue(it);addMats(mats,salvageMats(it));by[it.rarity]++;if(!it.rb)stones+=(it.socketed||[]).length;}
  return {items,gold,mats,by,stones};}
function salvagePicked(c){const items=pickedItems(c),mats={};let gold=0,n=0;
  for(const it of items){const g=salvageItem(c,it);if(!g)continue;n++;gold+=g.gold;addMats(mats,g.mats);}
  salvPick.clear();if(n)saveChar();return {n,gold,mats};}
function askPicked(){const c=G.char,p=pickPreview(c);if(!p.items.length)return;
  const parts=p.by.map((n,r)=>n?`<span style="color:${RCOL[r]}">${n} ${RNAME[r].toLowerCase()}</span>`:'').filter(Boolean).join(', ');
  askSmith(`<h3>Salvage ${p.items.length} item${p.items.length>1?'s':''}?</h3><p>${parts} will be destroyed. You get:</p>
    <div class="card">${[`<div>🪙 ${p.gold} gold</div>`].concat(MAT_KEYS.filter(k=>p.mats[k]).map(k=>`<div>${MATS[k].ic} ${p.mats[k]} ${MATS[k].name}</div>`)).join('')}</div>
    ${p.stones?`<p class="fdim">${p.stones} gem${p.stones>1?'s':''}/rune${p.stones>1?'s':''} in their sockets go back to your pouch.</p>`:''}
    ${p.by[3]||p.by[5]||p.by[4]?'<p style="color:#e0a050">Includes uniques, set items or Runebinds you picked by hand.</p>':''}`,'Salvage',()=>{
    const r=salvagePicked(G.char);if(r.n)toast(`Salvaged ${r.n} item${r.n>1?'s':''}`,`+${r.gold} gold ${matText(r.mats)}`);smithSel=null;renderSmith();});}
function setSalvMode(m){salvMode=m;if(m!=='pick')salvPick.clear();smithSel=null;renderSmith();}
function renderSalvageBar(){const c=G.char,el=$('smithBulk');
  let h=`<div class="row smmodes">${[['one','👆 Inspect'],['pick','☑ Select'],['lock','🔒 Lock']].map(([k,n])=>`<div class="btn sm${salvMode===k?' on':''}" data-m="${k}">${n}</div>`).join('')}</div>`;
  if(salvMode==='pick')h+=`<div class="row smquick">${QUICK.map(q=>{const n=quickItems(c,q.k).length;return `<div class="btn sm${n?'':' dis'}" data-q="${q.k}" style="border-color:${q.col}">${q.label} (${n})</div>`;}).join('')}<div class="btn sm${salvPick.size?'':' dis'}" data-q="clear">Clear</div></div>`;
  el.innerHTML=h;
  el.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>setSalvMode(b.dataset.m));
  el.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{if(b.dataset.q==='clear')salvPick.clear();else quickPick(c,b.dataset.q);renderSmith();});}
function renderPickInfo(){const c=G.char,p=pickPreview(c);
  if(salvMode==='lock'){$('smithInfo').innerHTML=`<p class="fdim">Tap items to lock 🔒 or unlock them. Locked items are never salvaged and never picked by the quick buttons.</p>`;return;}
  $('smithInfo').innerHTML=`<p class="fdim">Tap items to pick or unpick them, or use the quick buttons (they skip 🔒 locked items, charms and Runebinds; uniques and set items have their own button).</p>${shardLine()}
    <div style="margin:8px 0"><b>${p.items.length}</b> selected${p.items.length?` · ${matLine(p.gold,p.mats)}`:''}${p.stones?` · ${p.stones} gems/runes back`:''}</div>
    <div class="row"><div class="btn sm red${p.items.length?'':' dis'}" id="smSalvPick">Salvage selected (${p.items.length})</div></div>`;
  $('smSalvPick').onclick=askPicked;}

// ---------- UI ----------
let smithSel=null,smithAff=null,smithTab='craft',smithAskFn=null;
let reshSel=null,reshSure=false; // the Gems tab: 's:<skill id>' or 'p:<support key>', and whether the first tap is done
function reshapeListHtml(c){const row=(key,ic,name,sub)=>`<div class="gemrow${key===reshSel?' on':''}" data-resh="${key}">${ic}<span><b>${name}</b><small>${sub}</small></span></div>`;
  const L=uncutLvs(c),lvs=[...new Set(L)].sort((a,b)=>a-b);
  return lvs.map(v=>row('m:'+v,'💎','Uncut gem · Lv '+v,'You have '+L.filter(x=>x===v).length+(v<MAX_RANK?' · 3 merge into one':''))).join('')
    +c.skills.map((l,id)=>l>0&&gemKeyAt(c,id)?row('s:'+id,skIcon(skDef(c,id)),skDef(c,id).name,'Skill gem · Lv '+l):'').join('')
    +supOwned(c).map(k=>row('p:'+k,SUPS[k].ic,SUPS[k].name,'Support gem')).join('');}
function reshapeInfoHtml(c){const [t,v]=(reshSel||'').split(/:(.*)/);let name,cost,why,h,note='';
  if(t==='m'&&uncutLvs(c).includes(+v)){const n=uncutLvs(c).filter(x=>x===+v).length,why=+v>=MAX_RANK?'Already the highest level':n<3?`You have ${n}. It takes 3 of the same level`:'';
    return `<div class="iname">Uncut gem · Level ${v}</div><p>${+v<MAX_RANK?`Merge 3 uncut gems of level ${v} into <b>1 of level ${+v+1}</b>. It's free.`:'This is as high as a gem goes.'}</p>${why?`<p class="fdim">${why}</p>`:''}
    <div class="btn wide${why?' dis':''}" id="reshGo">${reshSure&&!why?'Tap again to confirm':'Merge'}</div>`;}
  if(t==='s'&&c.skills[+v]>0){const id=+v;name=skDef(c,id).name+' · Level '+c.skills[id];cost=reshapeCost(c,id);why=reshapeBlock(c,id);
    h=`<p>Becomes an uncut skill gem of <b>level ${reshapeLv(c,id)}</b>.</p>`;
    note='<p class="fdim">It comes off its button, its support gems stay yours and its changes reset.</p>';}
  else if(t==='p'&&supOwned(c).includes(v)){name=SUPS[v].name;cost=RESHAPE_SUP_GOLD;why=c.gold<cost?'Not enough gold':'';
    const n=Object.values(c.sup||{}).filter(r=>r.includes(v)).length;
    h=`<p>Becomes an uncut support gem. ${n?`It comes out of ${n} ${n===1?'skill':'skills'}.`:'No skill is using it now.'}</p>`;}
  else return '<p class="fdim">Pick a gem to turn it back into an uncut gem, so you can cut something else from it.</p>';
  return `<div class="iname">${name}</div>${h}<p>Cost: <span class="${c.gold>=cost?'':'no'}">${cost}🪙</span></p>${why?`<p class="fdim">${why}</p>`:''}
    <div class="btn wide${why?' dis':''}" id="reshGo">${reshSure&&!why?'Tap again to confirm':'Reshape'}</div>${note}`;}
function reshapeTap(c){const [t,v]=(reshSel||'').split(/:(.*)/);
  if(t==='m'){if(+v>=MAX_RANK||uncutLvs(c).filter(x=>x===+v).length<3)return;
    if(!reshSure){reshSure=true;return renderSmith();}
    reshSure=false;mergeGems(c,+v);playSfx('craft_ok');toast('Gems merged',`An uncut gem of level ${+v+1}`);saveChar();return renderSmith();}
  if(t==='s'?reshapeBlock(c,+v):!supOwned(c).includes(v)||c.gold<RESHAPE_SUP_GOLD)return;
  if(!reshSure){reshSure=true;return renderSmith();}
  reshSure=false;if(!(t==='s'?reshapeGem(c,+v):reshapeSup(c,v)))return;
  reshSel=null;playSfx('craft_ok');toast('Gem reshaped','Open ✨ to cut it again');$('skDot').classList.remove('hidden');saveChar();buildSkillBar();renderSmith();}
function renderReshape(c){$('smithGrid').innerHTML=reshapeListHtml(c);
  $('smithGrid').querySelectorAll('[data-resh]').forEach(el=>el.onclick=()=>{reshSel=el.dataset.resh;reshSure=false;playSfx('click');renderSmith();});
  $('smithInfo').innerHTML=reshapeInfoHtml(c);
  const b=$('reshGo');if(b)b.onclick=()=>reshapeTap(c);}
function openSmith(){if(!G.char||G.paused||!G.inTown)return;reshSel=null;reshSure=false;salvMode='one';salvPick.clear();smithSel=null;smithAff=null;smithTab='craft';smithAskFn=null;$('smithOv').classList.remove('hidden');$('smithAsk').classList.add('hidden');renderSmith();setPause();}
function closeSmith(){$('smithOv').classList.add('hidden');$('smithAsk').classList.add('hidden');smithAskFn=null;setPause();}
function setSmithTab(t){smithTab=t;reshSel=null;reshSure=false;salvPick.clear();smithSel=null;smithAff=null;renderSmith();}
function smithItems(){const c=G.char;return smithTab==='salvage'?c.bag.slice():EQ_SLOTS.map(s=>c.equip[s]).concat(c.w2?[c.w2.mainhand,c.w2.offhand]:[]).filter(Boolean).concat(c.bag.filter(it=>it.slot!=='charm'));}
function costHtml(cost){const c=G.char,m=matsOf(c);return `<span class="${c.gold>=cost.gold?'':'no'}">${cost.gold}🪙</span>`+MAT_KEYS.filter(k=>cost[k]).map(k=>` <span class="${m[k]>=cost[k]?'':'no'}">${cost[k]}${MATS[k].ic}</span>`).join('');}
const matLine=(gold,m)=>`+${gold}🪙`+MAT_KEYS.filter(k=>m[k]).map(k=>` &nbsp;+${m[k]} ${MATS[k].ic} ${MATS[k].name}`).join('');
const MAT_HELP=`🔩 Iron Scrap (white), ✨ Arcane Dust (blue), 💠 Rare Crystal (yellow), 🔶 Primal Shard (unique and Runebind). Items from later acts give more: up to x3 in Act 5.`;
function renderSmith(){
  const c=G.char,m=matsOf(c),items=smithItems();
  $('smithTabs').innerHTML=[['craft',pic('smith')+' Craft'],['salvage',pic('update')+' Salvage'],['gems','💎 Gems']].map(([k,n])=>`<div class="tab${k===smithTab?' on':''}" data-t="${k}">${n}</div>`).join('');
  $('smithTabs').querySelectorAll('[data-t]').forEach(el=>el.onclick=()=>setSmithTab(el.dataset.t));
  $('smithMats').innerHTML=`🪙 <b style="color:var(--gold);font-weight:normal">${c.gold}</b> &nbsp; `+MAT_KEYS.map(k=>`<span title="${MATS[k].name}">${MATS[k].ic} ${m[k]}</span>`).join(' &nbsp; ');
  $('smithGrid').classList.toggle('reshgrid',smithTab==='gems');
  if(smithTab==='gems'){$('smithBulk').classList.add('hidden');return renderReshape(c);}
  if(smithSel&&!items.includes(smithSel)){smithSel=null;smithAff=null;}
  const multi=smithTab==='salvage'&&salvMode!=='one';if(multi)pickedItems(c);
  $('smithGrid').innerHTML=items.length?items.map(it=>cellHtml(it).replace('class="cell','class="cell'+(it===smithSel&&!multi?' sel':'')+(multi&&salvPick.has(it)?' pick':''))).join(''):'<p class="fdim" style="grid-column:1/-1">Your bag is empty.</p>';
  [...$('smithGrid').children].forEach((el,i)=>{if(items[i])el.onclick=()=>{const it=items[i];
    if(multi&&salvMode==='pick')togglePick(it);else if(multi){toggleLock(it);salvPick.delete(it);}else{smithSel=it;smithAff=null;}renderSmith();};});
  $('smithBulk').classList.toggle('hidden',smithTab!=='salvage');
  if(smithTab==='salvage'){renderSalvageBar();return multi?renderPickInfo():renderSalvageInfo();}
  const it=smithSel;
  if(!it){$('smithInfo').innerHTML=`<p class="fdim">Pick an item (worn or in your bag). Salvage items in the Salvage tab for ${MAT_HELP}</p>`;return;}
  // the item in the same card as everywhere else (ui.js tipCard), its stats tappable to choose one (Remove, Enchant)
  let h=tipCard(it,c,null,{pick:1,sel:smithAff});
  if(craftLimited(it))h+=`<div class="isub" style="margin:2px 2px 6px">⚒ Stat crafts left: <b style="color:${craftsLeft(it)?'var(--gold)':'#e07a5a'}">${craftsLeft(it)}/${craftMax(it)}</b>${it.rarity===0&&it.tier&&it.tier<5&&!it.crafts?' · Upgrade Base first for more':''}${it.affs.length?' · tap a stat to choose it (tap again to clear)':''}</div>`;
  h+='<div class="smops">'+Object.entries(SMITH_OPS).map(([k,O])=>{const why=smithBlock(k,it,smithAff),cost=O.cost(it,smithAff),ok=!why&&canPay(c,cost);
    return `<div class="smop"><div class="btn sm${ok?'':' dis'}" data-op="${k}">${O.name}</div><div><div>${esc(typeof O.desc==='function'?O.desc(it,smithAff):O.desc)}</div><div class="fdim">${why?esc(why):costHtml(cost)}</div></div></div>`;}).join('')+'</div>';
  $('smithInfo').innerHTML=h;
  $('smithInfo').querySelectorAll('[data-a]').forEach(el=>el.onclick=()=>{const a=+el.dataset.a;smithAff=smithAff===a?null:a;renderSmith();});
  $('smithInfo').querySelectorAll('[data-op]').forEach(el=>el.onclick=()=>{const op=el.dataset.op;
    if(op==='upbase')return askUpbase(it);
    if(op==='add'){if(it.addOpts&&it.addOpts.length)return askAdd(it);if(smith('add',it)){renderSmith();askAdd(it);}return;}
    if(op==='remove'){if(smith('remove',it,smithAff)){toast('Stat removed',it.name);smithAff=null;renderSmith();}return;}
    const kept=it.affs[smithAff];
    if(smith(op,it,smithAff)){toast(SMITH_OPS[op].name,it.name);if(op==='reforge'&&kept)smithAff=it.affs.indexOf(kept); /* a shorter reroll can move the kept stat */if(op!=='enchant'&&op!=='hone'&&op!=='reforge')smithAff=null;renderSmith();}});
}
function renderSalvageInfo(){const c=G.char,it=smithSel;
  if(!it){$('smithInfo').innerHTML=`<p class="fdim">Tap a bag item to salvage it, or switch to ☑ Select to salvage several at once. Salvaging gives gold and ${MAT_HELP}</p>`;return;}
  const g=salvageMats(it),stones=(it.socketed||[]).length&&!it.rb;
  $('smithInfo').innerHTML=`<div class="iname" style="color:${itCol(it)}">${esc(it.name)}</div><div class="isub">${RNAME[it.rarity]} ${typeLabel(it)} · Item level ${it.ilvl} · Act ${itemAct(it)} (x${salvageMul(it)})</div>
    <div style="margin:8px 0">${matLine(salvageValue(it),g)}</div>${stones?'<div class="fdim">Its gems and runes go back to your pouch.</div>':''}
    ${isLocked(it)?'<div class="fdim">🔒 Locked: unlock it to salvage.</div>':''}
    <div class="row"><div class="btn sm bi i-${isLocked(it)?'unlock':'lock'}" id="smLock">${isLocked(it)?'Unlock':'Lock'}</div><div class="btn sm red${isLocked(it)?' dis':''}" id="smSalv">Salvage</div></div>`;
  $('smLock').onclick=()=>{toggleLock(it);renderSmith();};
  $('smSalv').onclick=()=>{const r=salvageItem(c,it);if(!r)return;toast('Salvaged',`+${r.gold} gold ${matText(r.mats)}`);smithSel=null;saveChar();renderSmith();};}
// Confirmation popup (bulk salvage, Upgrade Base): smithAskFn holds what to do on confirm.
function askSmith(html,yes,fn){smithAskFn=fn;$('smithAskNo').classList.remove('hidden');$('smithAskBody').innerHTML=html;$('smithAskYes').textContent=yes;$('smithAsk').classList.remove('hidden');}
function askUpbase(it){const c=G.char;if(smithBlock('upbase',it))return;const cost=upbaseCost(it);if(!canPay(c,cost))return;
  askSmith(`<h3 style="color:${itCol(it)}">Upgrade ${esc(it.name)}?</h3>
    <table class="upcmp">${upbasePreview(it).map(([a,b,n])=>`<tr><td class="fdim">${a}</td><td>${b}</td><td>→</td><td class="up2">${n}</td></tr>`).join('')}</table>
    <p class="fdim">Stats, sockets${it.sup?', Superior':''} and +${it.upg||0} upgrades stay.${it.rarity===3||it.rarity===5?' Uniques and set items can only do this once.':''}</p><p>Cost: ${costHtml(cost)}</p>`,'Upgrade',()=>{
    if(smith('upbase',it)){toast('Base upgraded',`${it.name} · Tier ${TIER_NAME[it.tier-1]}`);renderSmith();}});}
// Add Stat: pick one of the rolled stats. Already paid, so there is no cancel; closing keeps the options for later.
function askAdd(it){if(!it.addOpts||!it.addOpts.length)return;const cls=it.cls||G.char.cls;
  askSmith(`<h3>Add a stat to ${esc(it.name)}</h3><p class="fdim">Pick one. ${it.affs.length+1>=3&&it.rarity<2?'It becomes a Rare.':!it.affs.length?'It becomes Magic.':''}</p>
    <div class="smops">${it.addOpts.map((a,i)=>`<div class="btn sm" data-add="${i}">${esc(affText(a,affMul(it),cls))}${tierTag(a)}</div>`).join('')}</div>
    <div class="bi i-dice btn sm${canPay(G.char,rerollCost(it))&&!it.corrupt?'':' dis'}" data-reroll="1">Reroll all three</div><div class="fdim">${costHtml(rerollCost(it))} · uses no craft</div>`,'Later',()=>{});
  $('smithAskNo').classList.add('hidden');
  $('smithAskBody').querySelectorAll('[data-add]').forEach(el=>el.onclick=()=>{if(chooseAdd(it,+el.dataset.add)){playSfx('craft_ok');toast('Stat added',it.name);cancelBulk();renderSmith();}});
  $('smithAskBody').querySelectorAll('[data-reroll]').forEach(el=>el.onclick=()=>{if(rerollAdd(it)){playSfx('hammer');renderSmith();askAdd(it);}});}
// Confirmation popup for a bulk salvage: what goes and what you get.
function askBulk(r){const c=G.char,p=bulkSalvagePreview(c,r);if(!p.items.length)return;
  const html=`<h3 style="color:${RCOL[r]}">Salvage all ${BULK[r].label}?</h3>
    <p>${p.items.length} ${RNAME[r].toLowerCase()} item${p.items.length>1?'s':''} will be destroyed. You get:</p>
    <div class="card" style="border-color:${RCOL[r]}">${[`<div>🪙 ${p.gold} gold</div>`].concat(MAT_KEYS.filter(k=>p.mats[k]).map(k=>`<div>${MATS[k].ic} ${p.mats[k]} ${MATS[k].name}</div>`)).join('')}</div>
    ${p.kept?`<p class="fdim">${p.kept} kept: ${[p.locked&&`${p.locked} locked`,p.kept-p.locked&&`${p.kept-p.locked} socketed`].filter(Boolean).join(', ')}.</p>`:''}`;
  askSmith(html,'Salvage',()=>{const res=bulkSalvage(G.char,r);if(res.n)toast(`Salvaged ${res.n} items`,`+${res.gold} gold ${matText(res.mats)}`);smithSel=null;renderSmith();});}
function confirmBulk(){const fn=smithAskFn;$('smithAsk').classList.add('hidden');smithAskFn=null;if(fn)fn();}
function cancelBulk(){$('smithAsk').classList.add('hidden');smithAskFn=null;}
tapNow('smithBtn',openSmith);
tap('smithClose',closeSmith);
tap('smithAskYes',confirmBulk);
tap('smithAskNo',cancelBulk);
