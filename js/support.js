'use strict';
// Support gems (PoE2 style): gems plugged into a skill on the skill screen. Hero data: c.sup {skill id: [gem key or null, x3]}.
// A gem sits in one skill at a time. Hooks: game.js hitEnemy (supDmgMul, supHit), skillmods.js modCost (supCost),
// arctree.js (screen, reset, save cleanup). Numbers are starting guesses.
// cost: x the skill's cost (a skill that costs nothing deals SUP_FREE_MUL damage instead); dmg: x damage; hit: on each hit.
const SUPS={
  ember:{name:'Ember',ic:'🔥',t:'Hits Ignite',cost:1.25,hit:(e,d)=>igniteHit(e,d)},
  frost:{name:'Frost',ic:'❄️',t:'Hits Chill, sometimes building up to a Freeze',cost:1.25,hit:e=>chillHit(e,CHILL_SLOW,CHILL_DUR,Math.random()>=0.35)},
  storm:{name:'Storm',ic:'⚡',t:'Hits Shock',cost:1.25,hit:e=>shockHit(e,1)},
  venom:{name:'Venom',ic:'☠️',t:'Hits Poison',cost:1.25,hit:(e,d)=>poisonHit(e,d)},
  leech:{name:'Leech',ic:'🩸',t:'Hits heal you for 1% of your Life (4 times a second at most)',dmg:()=>0.85,price:'15% less damage',
    hit:()=>{if(G.time<(G.p.leechAt||0))return;G.p.leechAt=G.time+0.25;healPlayer(G.stats.life*0.01,true);}},
  execute:{name:'Execute',ic:'💀',t:'50% more damage to enemies below 30% Life',dmg:e=>e.hp<e.maxHp*0.3?1.5:0.85,price:'15% less damage to the rest'},
  chain:{name:'Chain',ic:'⛓️',t:'Hits jump to 2 more enemies for 60% damage (4 times a second at most)',dmg:()=>0.75,price:'25% less damage',hit:(e,d,mult)=>supChain(e,mult)},
  split:{name:'Split',ic:'🔱',t:'2 extra projectiles',dmg:()=>0.7,price:'30% less damage',fits:(c,id)=>SKILLS[c.cls][id].shape==='shot'||inSkills(SUP_SHOTS,c,id)},
  echo:{name:'Echo',ic:'🔁',t:'The skill happens a second time',cd:1.5,price:'50% longer cooldown',fits:(c,id)=>SKILLS[c.cls][id].shape!=='det'&&!inSkills(SUP_NO_ECHO,c,id)},
  spread:{name:'Spread',ic:'💫',t:'40% bigger area',cost:1.3,area:1.4,fits:supIsArea},
  focus:{name:'Focus',ic:'🎯',t:'30% more damage',dmg:()=>1.3,area:0.7,price:'30% smaller area',fits:supIsArea},
  haste:{name:'Haste',ic:'⏩',t:'25% shorter cooldown',cd:0.75,dmg:()=>0.8,price:'20% less damage'}
};
// which skills (by id) throw projectiles when cast, can't happen twice, and have an area that Spread and Focus change
const SUP_SHOTS={warden:[7],arcanist:[0,1,5,12,17,20],ranger:[0,1,5]};
const SUP_NO_ECHO={warden:[1,2,6,11],arcanist:[7,11,15,21],ranger:[3,6,8]}; // leaps, dashes, the spin, pets, detonations
const SUP_AREA={warden:[1,2,4],arcanist:[1,2,10,13,14,16,18,19],ranger:[2,4,7]},SUP_AREA_SHAPES=['nova','strike','zone','cone'];
function inSkills(L,c,id){return (L[c.cls]||[]).includes(id);}
function supIsArea(c,id){return SUP_AREA_SHAPES.includes(SKILLS[c.cls][id].shape)||inSkills(SUP_AREA,c,id);}
const SUP_FREE_MUL=0.85,SUP_SLOT3_RANK=10,SUP_NONE={warden:[3,8]}; // War Cry, Battle Banner: they don't hit
const supOk=(c,id)=>c.skills[id]>0&&!(SUP_NONE[c.cls]||[]).includes(id);
const supFits=(c,id,k)=>supOk(c,id)&&(!SUPS[k].fits||SUPS[k].fits(c,id));
const supSlots=(c,id)=>!supOk(c,id)?0:c.skills[id]>=SUP_SLOT3_RANK?3:2;
// Gems a hero owns: c.supOwn. Until the free first pick (c.supFree) every gem is on offer.
const supOwned=c=>c.supFree?c.supOwn:Object.keys(SUPS);
const SUP_DROP={normal:0.002,elite:0.04,su:0.2,zboss:0.2,boss:0.5}; // chance per kill of a gem the hero doesn't have yet
function dropSupport(kind){const c=G.char,own=c.supOwn||(c.supOwn=[]),left=Object.keys(SUPS).filter(k=>!own.includes(k));
  if(!left.length||Math.random()>=(SUP_DROP[kind]||0))return;
  const k=pick(left);own.push(k);toast(`Support gem found: ${SUPS[k].ic} ${SUPS[k].name}`,'Open ✨ to put it in a skill',true);saveChar();}
function supOf(c,id){const row=c&&c.sup&&c.sup[id];return row?row.slice(0,supSlots(c,id)).filter(Boolean):[];}
function supSet(c,id,slot,k){if(!(slot>=0&&slot<supSlots(c,id))||k!==null&&!(supOwned(c).includes(k)&&supFits(c,id,k)))return false;
  if(k&&!c.supFree){c.supFree=true;c.supOwn=[...new Set((c.supOwn||[]).concat(k))];}
  const S=c.sup||(c.sup={});if(k)for(const o in S)S[o]=S[o].map(x=>x===k?null:x);
  (S[id]||(S[id]=[null,null,null]))[slot]=k;return true;}
function supFix(c){c.supFree=c.supFree===true;c.supOwn=[...new Set(Array.isArray(c.supOwn)?c.supOwn:[])].filter(k=>Object.hasOwn(SUPS,k));
  const S=c.sup&&typeof c.sup==='object'&&!Array.isArray(c.sup)?c.sup:{},out={},seen=new Set();
  for(const id in S){if(!Array.isArray(S[id])||!SKILLS[c.cls][id])continue;
    const row=[0,1,2].map(n=>{const k=S[id][n];if(!Object.hasOwn(SUPS,k)||seen.has(k)||!c.supOwn.includes(k)||SUPS[k].fits&&!SUPS[k].fits(c,id))return null;seen.add(k);return k;});
    if(row.some(Boolean))out[id]=row;}
  c.sup=out;}
function supCost(c,id,cost){for(const k of supOf(c,id))cost*=SUPS[k].cost||1;return cost;}
function supDmgMul(e,opts){const c=G.char;if(G.sk==null||!c||!c.sup||opts.dot)return 1;let m=1;
  for(const k of supOf(c,G.sk)){const g=SUPS[k];if(g.dmg)m*=g.dmg(e);if(g.cost&&!SKILLS[c.cls][G.sk].cost)m*=SUP_FREE_MUL;}
  return m;}
function supHit(e,d,opts,mult){const c=G.char;if(G.sk==null||!c||!c.sup||opts.dot||opts.splashed)return;
  for(const k of supOf(c,G.sk))if(SUPS[k].hit)SUPS[k].hit(e,d,mult,opts);}
function supChain(e,mult){const p=G.p,at=p.chainAt||(p.chainAt={}),sk=G.sk;if(G.supJump||G.time<(at[sk]||0))return;
  at[sk]=G.time+0.25;G.supJump=true;const hit=new Set([e]);let from=e;
  try{for(let n=0;n<2;n++){const o=nearest(from.x,from.y,220,hit);if(!o)break;hit.add(o);G.fx.push({type:'bolt',pts:[{x:from.x,y:from.y},{x:o.x,y:o.y}],t:0,max:0.18});hitEnemy(o,mult*0.6,{chained:true});from=o;}}
  finally{G.supJump=false;}}
function supArea(id){const c=G.char;if(id==null||!c||!c.sup)return 1;let m=1;for(const k of supOf(c,id))m*=SUPS[k].area||1;return m;}
function supCd(c,id){let m=1;for(const k of supOf(c,id))m*=SUPS[k].cd||1;return m;}
// One cast of skill id (skills.js tryCast, with G.sk set): Split copies the middle projectile to both sides, Echo casts again.
function supCast(id,sk,r,again){const c=G.char,g=supOf(c,id),before=G.proj.length;sk.cast(r);
  if(g.includes('split')){const mine=G.proj.slice(before).filter(q=>q.from==='p'&&q.sk===id),q=mine[mine.length>>1];
    if(q)for(const a of [-0.45,0.45]){const s=Math.sin(a),o=Math.cos(a);G.proj.push(Object.assign({},q,{vx:q.vx*o-q.vy*s,vy:q.vx*s+q.vy*o,hits:q.hits&&new Set(q.hits)}));}}
  if(!again&&g.includes('echo'))G.delayed.push({sk:id,t:0.35,fn:()=>{const p=G.p;if(p.dead||!nearest(p.x,p.y,c.cls==='arcanist'&&id===3?340:600))return; /* no target: some skills would refund their cost */
    supCast(id,sk,r,true);floatText(p.x,p.y-p.r-24,'Echo!','#c48bff',false);}});}
// ---------- on the skill screen ----------
let supOpen=null; // "id:slot" while that slot's gem list is showing
function supPrice(c,id,g){return g.price||(SKILLS[c.cls][id].cost?`${Math.round(g.cost*100-100)}% more ${CLASSES[c.cls].res} cost`:`${Math.round(100-SUP_FREE_MUL*100)}% less damage`);}
function supRowHtml(c,id){if(!supOk(c,id))return '';
  const n=supSlots(c,id),row=(c.sup&&c.sup[id])||[],cost=SKILLS[c.cls][id].cost,now=Math.round(supCost(c,id,cost));
  let h=`<div class="arcput"><small>Gems:</small>${[0,1,2].map(s=>{if(s>=n)return `<span class="mod lk">🔒 rank ${SUP_SLOT3_RANK}</span>`;
    const g=SUPS[row[s]];return `<span class="mod${g?' on':''}${supOpen===id+':'+s?' prev':''}" data-sup="${id}:${s}">${g?g.ic+' '+g.name:'＋ Empty'}</span>`;}).join('')}</div>`;
  if(cost&&now!==cost)h+=`<div class="modt">With gems: costs ${now} ${CLASSES[c.cls].res}</div>`;
  for(let s=0;s<n;s++)if(supOpen===id+':'+s){
    h+=`<div class="modt">${c.supFree?`${c.supOwn.length} of ${Object.keys(SUPS).length} gems found. More drop from monsters, most from bosses.`:'Your first gem is free: pick the one you want to keep. The rest drop from monsters.'}</div>`;
    h+=supOwned(c).filter(k=>supFits(c,id,k)).map(k=>{const g=SUPS[k],at=Object.keys(c.sup||{}).find(o=>c.sup[o].includes(k));
      return `<div class="modt suppick" data-gem="${id}:${s}:${k}"><b>${g.ic} ${g.name}</b>: ${g.t}. <i>${supPrice(c,id,g)}${at!=null&&+at!==id?` · now in ${SKILLS[c.cls][at].name}`:''}</i></div>`;}).join('');
    if(row[s])h+=`<div class="modt suppick" data-gem="${id}:${s}:"><b>Take the gem out</b></div>`;}
  return h;}
function supBind(c,box,done){
  box.querySelectorAll('[data-sup]').forEach(b=>b.onclick=()=>{supOpen=supOpen===b.dataset.sup?null:b.dataset.sup;playSfx('click');renderSkills();});
  box.querySelectorAll('[data-gem]').forEach(b=>b.onclick=()=>{const [id,s,k]=b.dataset.gem.split(':');if(supSet(c,+id,+s,k||null)){supOpen=null;playSfx('click');done();}});}
