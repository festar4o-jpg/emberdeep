'use strict';
// v1.0.273: the Recipe Book at the Crafting Bench, better white bases, and Ember Memory (undo the last craft).
// Recipes are learned once for every hero (CREC_KEY, part of the backups). boss: act boss index, trial: trial index,
// ev: map event key. add: one stat from these keys · re: reroll the prefixes ('p') or suffixes ('s') · op: special.
const CREC_KEY='emberdeep_craftrecipes';
const RECIPES={
  fire:{name:'Add Fire Resistance',boss:0,add:['fres'],cost:{shard:2}},
  cold:{name:'Add Cold Resistance',boss:1,add:['cres'],cost:{shard:2}},
  light:{name:'Add Lightning Resistance',boss:2,add:['lres'],cost:{shard:2}},
  poison:{name:'Add Poison Resistance',boss:3,add:['pres'],cost:{shard:2}},
  life:{name:'Add Life',boss:4,add:['life'],cost:{shard:2,tear:1}},
  suffix:{name:'Reroll only suffixes',trial:0,re:'s',cost:{cinder:2}},
  prefix:{name:'Reroll only prefixes',trial:1,re:'p',cost:{cinder:2}},
  speed:{name:'Add a speed stat',trial:2,add:['aspd','cspd','move','cdr'],cost:{shard:3,tear:1}},
  raise:{name:'Raise the worst stat one tier',trial:3,op:'raise',cost:{star:1,tear:2}},
  attack:{name:'Add an attack stat',ev:'breach',add:['dmg','crit','critd','spell'],cost:{shard:3}},
  defence:{name:'Add a defence',ev:'fog',add:['armor','block','evade','life'],cost:{shard:2}},
  values:{name:'Reroll the numbers of the worst stat',ev:'rites',op:'values',cost:{tear:2}},
  strip:{name:'Remove the worst stat',ev:'relics',op:'strip',cost:{ash:2}}};
const crecFrom=r=>r.boss!=null?`Beat the Act ${r.boss+1} boss`:r.trial!=null?`Finish Ember Trial ${r.trial+1}`:`Finish the map event ${({breach:'Ember Breach',fog:'Ash Fog',rites:'Blood Rites',relics:'Buried Relics'})[r.ev]}`;
let CREC=null;
function crecSet(){if(!CREC){CREC=new Set();try{for(const k of JSON.parse(localStorage.getItem(CREC_KEY))||[])if(RECIPES[k])CREC.add(k);}catch(e){}}return CREC;}
const craftRecKnown=k=>crecSet().has(k);
function recipeLearn(k,quiet){if(!RECIPES[k]||crecSet().has(k))return;CREC.add(k);storeSafe(CREC_KEY,JSON.stringify([...CREC]));backupSoon();
  if(!quiet)toast('Recipe learned',RECIPES[k].name+' · at the Crafting Bench');}
// Learns whatever any hero has already earned (also heroes from before the Recipe Book).
function recipeSync(){const L=SAVES.concat(G.char&&!SAVES.includes(G.char)?[G.char]:[]);
  for(const k in RECIPES){const r=RECIPES[k];if(craftRecKnown(k))continue;
    if(L.some(c=>r.boss!=null?(c.pasBoss||0)>>r.boss&1:r.trial!=null?c.trials&&c.trials.done&&c.trials.done[r.trial]:c.atlas&&c.atlas.ev&&c.atlas.ev[r.ev]||atlasOf(c).ev&&atlasOf(c).ev[r.ev]))recipeLearn(k);}}
const crecGold=it=>100+it.ilvl*25;
// The stat a recipe changes: the worst tier it may touch, or null.
function crecWorst(it,f=()=>true){const L=tieredAffs(it).filter(a=>!a.fz&&f(a));return L.length?L.reduce((b,a)=>a.t>b.t?a:b):null;}
function recipeBlock(k,it){const r=RECIPES[k],c=G.char;
  if(!it||!curEditable(it)||isCharm(it))return 'Only white, magic and rare gear';if(it.corrupt)return 'Corrupted: it can\'t be changed';
  if(r.add){if(statCount(it)>=ADD_MAX)return `Adding stops at ${ADD_MAX} stats`;
    const rar=statCount(it)+1>=3?2:1,P=curAddPool(it,rar);if(!r.add.some(x=>(P.includes(x)||RES_KEYS.includes(x)&&P.includes('resist'))&&affFits(it,x,rar)&&!it.affs.some(a=>a.k===x)))return 'This item has it already, or no room for it';}
  else if(r.re){if(it.rarity!==2)return 'Only rare items';if(!fzFree(it).some(a=>isPre(a.k)===(r.re==='p')))return r.re==='p'?'It has no prefix to reroll':'It has no suffix to reroll';}
  else if(r.op==='raise'){if(!crecWorst(it,a=>a.t>bestTierFor(it)))return 'No stat can go up a tier';}
  else if(r.op==='values'){if(!crecWorst(it))return 'No stat to reroll';}
  else if(!fzFree(it).length)return 'No stat to remove';
  const short=Object.entries(r.cost).filter(([q,n])=>curCount(q)<n).map(([q,n])=>`${n} ${CURS[q].name}`);
  if(c.gold<crecGold(it))short.push(crecGold(it)+' gold');
  return short.length?'Need '+short.join(', '):null;}
function useRecipe(k,it){if(!craftRecKnown(k)||recipeBlock(k,it))return null;const r=RECIPES[k],before=memOf(it);let msg='';
  if(r.add){const rar=statCount(it)+1>=3?2:1,P=curAddPool(it,rar),x=pick(r.add.filter(x=>(P.includes(x)||RES_KEYS.includes(x)&&P.includes('resist'))&&affFits(it,x,rar)&&!it.affs.some(a=>a.k===x))),a=newAff(Object.assign({},it,{cat:null}),x);
    it.affs.push(a);msg='Added '+affText(a,1,it.cls)+(a.t?` (T${a.t})`:'');}
  else if(r.re){const pre=r.re==='p',out=fzFree(it).filter(a=>isPre(a.k)===pre),keep=it.affs.filter(a=>!out.includes(a)),have=new Set(keep.map(a=>a.k));
    const keys=pickAffKeys(affPool(it).filter(x=>x!=='resist'&&isPre(x)===pre&&!have.has(x)).concat(!pre?RES_KEYS.filter(x=>!have.has(x)):[]),out.length,pre?out.length:0,pre?0:out.length);
    it.affs=keep.concat(keys.map(x=>newAff(Object.assign({},it,{cat:null}),x)));msg=pre?'Prefixes rerolled':'Suffixes rerolled';}
  else if(r.op==='raise'){const a=crecWorst(it,a=>a.t>bestTierFor(it));a.t--;a.v=reTier(it,a);msg=`${affText(a,1,it.cls)} rose to T${a.t}`;}
  else if(r.op==='values'){const a=crecWorst(it);a.v=reTier(it,a);msg='Now '+affText(a,1,it.cls);}
  else{const a=crecWorst(it)||fzFree(it)[0];it.affs.splice(it.affs.indexOf(a),1);msg='Removed '+affText(a,1,it.cls);}
  G.char.gold-=crecGold(it);for(const q in r.cost){CUR[q]-=r.cost[q];if(!CUR[q])delete CUR[q];}storeCur();
  delete it.addOpts;restat(it);memSet(it,before);craftSfx();return msg;}
// ---------- Ember Memory ----------
CURS.memory={name:'Ember Memory',ic:'⟲',col:'#ffa070',w:0.6,desc:'Undoes the last craft on an item: it goes back exactly as it was. One step, and not on corrupted items'};CUR_KEYS.push('memory');
const memSig=it=>JSON.stringify(['rarity','affs','imp','sockets','socketed','q','upg','sup','ilvl','tier','corrupt','sunfire','base'].map(k=>it[k]??null));
const memOf=it=>JSON.stringify(Object.assign({},it,{mem:undefined}));
function memSet(it,before){it.mem={was:before,sig:memSig(it)};}
function memBlock(it){return !it||!it.mem?'Nothing to undo: craft on it first':it.mem.sig!==memSig(it)?'This item has changed since its last craft':null;}
function memUse(it){const was=JSON.parse(it.mem.was);for(const k of Object.keys(it))delete it[k];Object.assign(it,was);return 'Back as it was before the last craft';}
// ---------- better bases: Honed from Nightmare, Exquisite in Hell ----------
const BASE_Q=[null,{name:'Honed',il:4,base:1.1,imp:1.35},{name:'Exquisite',il:8,base:1.2,imp:1.7}];
function applyBaseQ(it,q){const B=BASE_Q[q];it.bq=q;it.ilvl+=B.il;
  if(it.dmin){it.dmin*=B.base;it.dmax*=B.base;}if(it.arm)it.arm*=B.base;
  if(it.imp)it.imp=it.imp.map(a=>a.k==='skill'?a:Object.assign({},a,{v:AFF[a.k]&&AFF[a.k].dec?+(a.v*B.imp).toFixed(1):Math.round(a.v*B.imp)}));
  if(!it.name);/* a new drop: genItem names it from the base */else if(it.rarity===0)it.name=B.name+' '+it.name;else if(it.rarity===1)it.name=it.name.replace(it.base,B.name+' '+it.base);
  it.base=B.name+' '+it.base;}
function rollBaseQ(it){if(it.rarity>2||it.myth||!TIERED.has(it.slot))return;const d=diffHere();if(!d)return;
  const r=Math.random();if(d>=2&&r<0.1)applyBaseQ(it,2);else if(r<(d>=2?0.25:0.15))applyBaseQ(it,1);}
// What the bench says about a white or magic base, or null. keep: worth holding on to.
function baseWorth(it){if(!it||!it.tier||it.rarity>1||it.slot==='charm'||it.rb)return null;const why=[];
  if(it.myth)why.push('Mythic base');if(it.bq)why.push(BASE_Q[it.bq].name+' base');if(it.sup)why.push('Superior');
  if(it.sockets&&it.sockets>=maxSockets(it))why.push('full sockets');
  if(it.ilvl>=TIER_MIN_IL[1])why.push('can roll the very best stats (T1)');else if(it.tier===5&&it.ilvl>=TIER_MIN_IL[2])why.push('can roll T2 stats');
  if(fzOf(it))why.push('a fractured stat');
  return why.length?{keep:true,text:'★ Worth keeping: '+why.join(', ')}:{keep:false,text:'Plain base: better ones drop in Nightmare, Hell and maps'};}
// ---------- the bench screen (currency.js renderBench) ----------
function recipeHtml(it){const known=Object.keys(RECIPES).filter(craftRecKnown),rest=Object.keys(RECIPES).filter(k=>!craftRecKnown(k));
  let h=`<h4 style="margin:14px 0 6px;color:#f2d04a">📖 Recipe Book <span class="fdim">${known.length}/${known.length+rest.length}</span></h4>`;
  h+=known.map(k=>{const r=RECIPES[k],why=it?recipeBlock(k,it):null,price=Object.entries(r.cost).map(([q,n])=>`${n}× <span style="color:${CURS[q].col}">${CURS[q].ic}</span> ${CURS[q].name}`).join(', ');
    return `<div class="slot${it&&!why?' cur-ok':' unk'}" data-rec="${k}"><div class="ic">📜</div><div class="info"><b>${r.name}</b><div>${price}${it?` + ${crecGold(it)} gold`:' + gold'}</div>${why?`<div class="fdim">${esc(why)}</div>`:''}</div></div>`;}).join('');
  if(rest.length)h+=`<details><summary class="fdim">${rest.length} still to learn</summary>${rest.map(k=>`<div class="slot unk"><div class="ic">🔒</div><div class="info"><b>${RECIPES[k].name}</b><div class="fdim">${crecFrom(RECIPES[k])}</div></div></div>`).join('')}</details>`;
  return h;}
function recipeBind(el,it){el.querySelectorAll('[data-rec]').forEach(b=>b.onclick=()=>{const k=b.dataset.rec,msg=useRecipe(k,it);if(!msg)return;
  toast(RECIPES[k].name,msg);refreshStats();renderInv();saveChar();renderBench();});}
