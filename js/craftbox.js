'use strict';
// v1.0.178: the Crafting Box (in town, from the Pouch): put up to three things in, press Combine. Nothing is explained: a
// combination that works is used up and written into "Recipes found" (localStorage emberdeep_box); one that doesn't changes
// nothing and costs nothing, so experimenting is free. Recipes (BOX_RECIPES, each is also the hint text once found):
//   three of one rune -> the next rune up         three different gems -> one gem of the best quality, a random kind
//   three Sparks -> a Crown, three Crowns -> a Shard, three Cinders -> a Star-Iron
//   a unique + two Tears of Fate -> the unique's stat values rolled again (not Ancient ones)
//   v1.0.185: three unlocked rares -> one new rare (lowest item level and tier of the three; stones come back)
//   a rare + two Sparks -> the same stats with new values (same stat tiers, not corrupted ones)
//   two of one gem + a Shard -> that gem one quality up (the Shard stands in for the third gem)
const BOX_KEY='emberdeep_box',CUR_UP={spark:'crown',crown:'shard',cinder:'star'};
let BOXF={},boxSlots=[];
const BOX_RECIPES={rune:'Three of one rune make the next rune',gem:'Three different gems make one gem of the best quality',cur:'Three Sparks, Crowns or Cinders make the next currency up',uq:'A unique and two Tears of Fate roll its stats again (not Ancient ones)',
  rare3:'Three rares (not locked) make one new rare, as low as the lowest of them',rareroll:'A rare and two Sparks roll its stat values again (same stats)',gemshard:'Two of one gem and a Shard make that gem one quality up'};
function loadBox(){try{const o=JSON.parse(localStorage.getItem(BOX_KEY));if(o&&typeof o==='object')BOXF=o;}catch(e){}}
const boxKey=s=>s.t==='i'?'i':s.t==='r'?'r:'+s.r:s.t==='g'?'g:'+s.g+':'+s.q:'c:'+s.k;
const boxName=s=>s.t==='i'?s.it.name:s.t==='r'?RUNES[s.r].name+' Rune':s.t==='g'?stoneName(s):CURS[s.k].name;
const boxHave=s=>{const c=G.char;return s.t==='r'?pouchOf(c)[stoneKey({r:s.r})]||0:s.t==='g'?pouchOf(c)[stoneKey(s)]||0:s.t==='c'?curCount(s.k):1;};
const boxUsed=s=>boxSlots.filter(x=>s.t==='i'?x.it===s.it:boxKey(x)===boxKey(s)).length;
// What the three slots make, or null: {id, text, run()}.
function boxResult(S){const c=G.char,n=S.length;if(n!==3)return null;const T=t=>S.filter(s=>s.t===t);
  const R=T('r');if(R.length===3&&R.every(s=>s.r===R[0].r)){const i=RUNE_KEYS.indexOf(R[0].r);if(i>=0&&i<RUNE_KEYS.length-1)return {id:'rune',text:'a '+RUNES[RUNE_KEYS[i+1]].name+' Rune',run:()=>{pouchTake(c,{r:R[0].r},3);pouchAdd(c,{r:RUNE_KEYS[i+1]});}};}
  const G3=T('g');if(G3.length===3&&new Set(G3.map(s=>s.g)).size===3){const q=Math.max(...G3.map(s=>s.q)),g=pick(GEM_KEYS);return {id:'gem',text:'a '+stoneName({g,q}),run:()=>{for(const s of G3)pouchTake(c,{g:s.g,q:s.q});pouchAdd(c,{g,q});}};}
  const C=T('c');if(C.length===3&&C.every(s=>s.k===C[0].k)&&CUR_UP[C[0].k])return {id:'cur',text:'a '+CURS[CUR_UP[C[0].k]].name,run:()=>{curAdd(C[0].k,-3);curAdd(CUR_UP[C[0].k],1);}};
  const I=T('i'),Te=C.filter(s=>s.k==='tear');if(I.length===1&&Te.length===2&&I[0].it.rarity===3&&!I[0].it.anc){const it=I[0].it;return {id:'uq',text:it.name+' with new stat values',run:()=>{curAdd('tear',-2);
    for(const a of it.affs)if(a.k!=='skill'){const r=rollAff(a.k,affLvl(it.ilvl,it.tier),1,null);if(r&&r.v!=null)a.v=r.v;}}};}
  if(I.length===3&&I.every(s=>s.it.rarity===2&&!s.it.lock))return {id:'rare3',text:'a new rare',run:()=>{const old=I.map(s=>s.it),T3=old.map(o=>o.tier).filter(Boolean);
    for(const o of old){returnStones(c,o);c.bag.splice(c.bag.indexOf(o),1);}
    DROP_R=2;c.bag.push(genItem(Math.min(...old.map(o=>o.ilvl)),c.cls,0,undefined,2,undefined,T3.length?Math.min(...T3):undefined));}};
  if(I.length===1&&C.length===2&&C.every(s=>s.k==='spark')&&I[0].it.rarity===2&&!I[0].it.corrupt){const it=I[0].it;return {id:'rareroll',text:it.name+' with new stat values',run:()=>{curAdd('spark',-2);
    const L=affLvl(it.ilvl,it.tier);for(const a of it.affs)if(a.k!=='skill')a.v=a.t&&tiered(a.k)?tierVal(a.k,L,a.t):rollAff(a.k,L).v;}};}
  if(G3.length===2&&G3[0].g===G3[1].g&&G3[0].q===G3[1].q&&G3[0].q<5&&C.length===1&&C[0].k==='shard'){const {g,q}=G3[0];return {id:'gemshard',text:'a '+stoneName({g,q:q+1}),run:()=>{pouchTake(c,{g,q},2);curAdd('shard',-1);pouchAdd(c,{g,q:q+1});}};}
  return null;}
function boxCombine(){const r=boxResult(boxSlots);if(!r){playSfx('craft_fail');toast('Nothing happens','Nothing was used up');return;}
  r.run();if(!BOXF[r.id]){BOXF[r.id]=1;toast('New recipe found!',BOX_RECIPES[r.id]);}else toast('Combined',r.text);
  storeSafe(BOX_KEY,JSON.stringify(BOXF));boxSlots=[];refreshStats();saveChar();renderBox();craftSfx();}
function boxPool(){const c=G.char,out=[];for(const k of RUNE_KEYS)if(pouchOf(c)[stoneKey({r:k})]>0)out.push({t:'r',r:k});
  for(const k in pouchOf(c)){const m=/^(\w+):(\d)$/.exec(k);if(m&&GEMS[m[1]]&&pouchOf(c)[k]>0)out.push({t:'g',g:m[1],q:+m[2]});}
  for(const k of CUR_KEYS)if(curCount(k)>0)out.push({t:'c',k});
  for(const it of c.bag)if(it&&(it.rarity===3||it.rarity===2&&it.slot!=='charm'))out.push({t:'i',it});return out;}
function renderBox(){const c=G.char;
  $('boxSlots').innerHTML=[0,1,2].map(i=>`<div class="cell" data-s="${i}" style="min-width:90px;min-height:44px;text-align:center">${boxSlots[i]?esc(boxName(boxSlots[i])):'<span class="fdim">empty</span>'}</div>`).join('');
  $('boxSlots').querySelectorAll('[data-s]').forEach(el=>el.onclick=()=>{boxSlots.splice(+el.dataset.s,1);renderBox();});
  const pool=boxPool();$('boxPool').innerHTML=pool.length?pool.map((s,i)=>`<div class="btn sm" data-p="${i}">${esc(boxName(s))}${s.t==='i'&&s.it.lock?' 🔒':''}${s.t==='i'?'':' ×'+(boxHave(s)-boxUsed(s))}</div>`).join(' '):'<span class="fdim">Nothing to combine yet: gems, runes, currency, rares and uniques you carry show up here.</span>';
  $('boxPool').querySelectorAll('[data-p]').forEach(el=>el.onclick=()=>{const s=pool[+el.dataset.p];if(boxSlots.length>=3||boxUsed(s)>=boxHave(s))return;boxSlots.push(s);renderBox();});
  $('boxRecipes').innerHTML=Object.keys(BOX_RECIPES).map(k=>`<div class="fdim" style="color:${BOXF[k]?'#8fe08a':'#8a7a62'}">${BOXF[k]?'✔ '+BOX_RECIPES[k]:'○ ??? (not found yet)'}</div>`).join('');
  $('boxGo').classList.toggle('dis',boxSlots.length!==3);}
function openBox(){if(!G.char||!G.inTown){toast('Only in town','The box needs a quiet place');return;}boxSlots=[];$('boxOv').classList.remove('hidden');renderBox();setPause();}
tap('boxBtn',openBox);tap('boxGo',boxCombine);tap('boxClose',()=>{$('boxOv').classList.add('hidden');boxSlots=[];setPause();});
