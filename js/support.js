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
  split:{name:'Split',ic:'🔱',t:'2 extra projectiles',dmg:()=>0.7,price:'30% less damage'},
  echo:{name:'Echo',ic:'🔁',t:'The skill happens a second time',cd:1.5,price:'50% longer cooldown'},
  spread:{name:'Spread',ic:'💫',t:'40% bigger area',cost:1.3,area:1.4},
  focus:{name:'Focus',ic:'🎯',t:'30% more damage',dmg:()=>1.3,area:0.7,price:'30% smaller area'},
  haste:{name:'Haste',ic:'⏩',t:'25% shorter cooldown',cd:0.75,dmg:()=>0.8,price:'20% less damage'},
  brutal:{name:'Brutal Minions',ic:'👹',t:'Your minions deal 30% more damage',dmg:()=>1.3,life:0.8,price:'They have 20% less Life'},
  sturdy:{name:'Sturdy Minions',ic:'🛡️',t:'Your minions have 50% more Life',life:1.5,dmg:()=>0.85,price:'They deal 15% less damage'},
  swift:{name:'Swift Minions',ic:'💨',t:'Your minions move and attack 25% faster',spd:1.25,dmg:()=>0.85,price:'They deal 15% less damage'},
  empower:{name:'Empower',ic:'💪',t:'The buff is 25% stronger',buff:1.25,cd:1.25,price:'25% longer cooldown'},
  lasting:{name:'Lasting',ic:'⏳',t:'The skill lasts 40% longer',dur:1.4,cost:1.25},
  // curses.js
  potent:{name:'Potent',ic:'🕯️',t:'The Curse or Mark is 25% stronger',hex:1.25,cost:1.3},
  exposing:{name:'Exposing',ic:'🎭',t:'Elemental hits give 15% Exposure for 4s: the enemy resists that element less',dmg:()=>0.85,price:'15% less damage',hit:(e,d,mult,opts)=>exposeOn(e,opts.el||hitElem(),0.15,4)},
  corrupting:{name:'Corrupting',ic:'🫀',t:'Hits have a 25% chance to give a stack of Corrupted Blood',dmg:()=>0.9,price:'10% less damage',hit:(e,d)=>{if(Math.random()<0.25)cbOn(e,d*0.12);}}
};
// Which gems fit which skills is decided by tags (gemdefs.js). Slots open with the skill gem's level.
const SUP_FREE_MUL=0.85,SUP_SLOT_LVL=[1,1,5,10,15];
const supOk=(c,id)=>c.skills[id]>0&&!!gemKeyAt(c,id);
const supFits=(c,id,k)=>supOk(c,id)&&supportFitsGem(k,gemKeyAt(c,id));
const supSlots=(c,id)=>!supOk(c,id)?0:SUP_SLOT_LVL.filter(l=>c.skills[id]>=l).length;
// Gems a hero has cut: c.supOwn. Uncut ones waiting: c.uncutSup. They only come from monster drops.
const supOwned=c=>c.supOwn||(c.supOwn=[]);
const SUP_DROP={normal:0.002,elite:0.04,su:0.2,zboss:0.2,boss:0.5}; // chance per kill of an uncut support gem
function dropSupport(kind){const c=G.char;
  if(supOwned(c).length+(c.uncutSup||0)>=Object.keys(SUPS).length||Math.random()>=(SUP_DROP[kind]||0))return;
  c.uncutSup=(c.uncutSup||0)+1;toast('💎 Uncut support gem found','Open ✨, tap a support slot and choose what it becomes',true);$('skDot').classList.remove('hidden');saveChar();}
function cutSupport(c,k){const own=supOwned(c);if(!(c.uncutSup>0)||!Object.hasOwn(SUPS,k)||own.includes(k))return false;
  own.push(k);c.uncutSup--;return true;}
function supOf(c,id){const row=c&&c.sup&&c.sup[id];return row?row.slice(0,supSlots(c,id)).filter(Boolean):[];}
// The same gem can support several skills, but only once on each.
function supSet(c,id,slot,k){if(!(slot>=0&&slot<supSlots(c,id)))return false;
  const S=c.sup||(c.sup={}),row=S[id]||SUP_SLOT_LVL.map(()=>null);
  if(k!==null&&(!supOwned(c).includes(k)||!supFits(c,id,k)||row.some((x,n)=>x===k&&n!==slot)))return false;
  row[slot]=k;S[id]=row;return true;}
function supFix(c){delete c.supFree;c.uncutSup=Math.max(0,Math.floor(+c.uncutSup)||0);c.supOwn=[...new Set(Array.isArray(c.supOwn)?c.supOwn:[])].filter(k=>Object.hasOwn(SUPS,k));
  const S=c.sup&&typeof c.sup==='object'&&!Array.isArray(c.sup)?c.sup:{},out={};
  for(const id in S){const key=gemKeyAt(c,+id);if(!Array.isArray(S[id])||!key)continue;const seen=new Set();
    const row=SUP_SLOT_LVL.map((l,n)=>{const k=S[id][n];if(!Object.hasOwn(SUPS,k)||seen.has(k)||!c.supOwn.includes(k)||!supportFitsGem(k,key))return null;seen.add(k);return k;});
    if(row.some(Boolean))out[id]=row;}
  c.sup=out;}
function supCost(c,id,cost){for(const k of supOf(c,id))cost*=SUPS[k].cost||1;return cost;}
function supDmgMul(e,opts){const c=G.char;if(G.sk==null||!c||!c.sup||opts.dot)return 1;let m=1;
  for(const k of supOf(c,G.sk)){const g=SUPS[k];if(g.dmg)m*=g.dmg(e);if(g.cost&&!skDef(c,G.sk).cost)m*=SUP_FREE_MUL;}
  return m;}
function supHit(e,d,opts,mult){const c=G.char;if(G.sk==null||!c||!c.sup||opts.dot||opts.splashed)return;
  for(const k of supOf(c,G.sk))if(SUPS[k].hit)SUPS[k].hit(e,d,mult,opts);}
function supChain(e,mult){const p=G.p,at=p.chainAt||(p.chainAt={}),sk=G.sk;if(G.supJump||G.time<(at[sk]||0))return;
  at[sk]=G.time+0.25;G.supJump=true;const hit=new Set([e]);let from=e;
  try{for(let n=0;n<2;n++){const o=nearest(from.x,from.y,220,hit);if(!o)break;hit.add(o);G.fx.push({type:'bolt',pts:[{x:from.x,y:from.y},{x:o.x,y:o.y}],t:0,max:0.18});hitEnemy(o,mult*0.6,{chained:true});from=o;}}
  finally{G.supJump=false;}}
function supMul(id,f){const c=G.char;if(id==null||!c||!c.sup)return 1;let m=1;for(const k of supOf(c,id))m*=SUPS[k][f]||1;return m;}
const supArea=id=>supMul(id,'area');
function supCd(c,id){let m=1;for(const k of supOf(c,id))m*=SUPS[k].cd||1;return m;}
// The skill a pet belongs to, and that skill's minion supports ('life' or 'spd'). Their damage goes through supDmgMul.
const supPet=(w,f)=>supMul(w.kind==='skel'?w.sk:skId(w.kind==='hawk'?'hawk':'call_of_the_wild'),f);
// Lasting and Empower, on what the cast just made. Ground hazards get Lasting in game.js, with their Spread.
function supAfter(id,zones,pets){const p=G.p,d=supMul(id,'dur'),b=supMul(id,'buff');if(d===1&&b===1)return;
  for(const z of G.skz||[])if(z.sk===id&&!zones.has(z)){z.t*=d;if(z.T)z.T*=d;}
  for(const q of G.pets||[])if(q.t>0&&(q.kind==='hawk'?isSk(id,'hawk'):q.sk===id&&!pets.has(q)))q.t*=d;
  if(isSk(id,'whirlwind'))p.spin*=d;
  if(isSk(id,'war_cry')){p.buffT*=d;p.buffAmt*=b;}
  if(isSk(id,'battle_banner')&&G.banner){G.banner.t*=d;G.banner.amt*=b;G.banner.regen*=b;}
  if(isSk(id,'ice_barrier')&&p.barrier>0){p.barrier*=b;p.barrierT*=d;}}
// One cast of skill id (skills.js tryCast, with G.sk set): Split copies the middle projectile to both sides, Echo casts again.
function supCast(id,sk,r,again){const c=G.char,g=supOf(c,id),before=G.proj.length,zones=new Set(G.skz),pets=new Set(G.pets);sk.cast(r);supAfter(id,zones,pets);
  if(g.includes('split')){const mine=G.proj.slice(before).filter(q=>q.from==='p'&&q.sk===id),q=mine[mine.length>>1];
    if(q)for(const a of [-0.45,0.45]){const s=Math.sin(a),o=Math.cos(a);G.proj.push(Object.assign({},q,{vx:q.vx*o-q.vy*s,vy:q.vx*s+q.vy*o,hits:q.hits&&new Set(q.hits)}));}}
  if(!again&&g.includes('echo'))G.delayed.push({sk:id,t:0.35,fn:()=>{const p=G.p;if(p.dead||!nearest(p.x,p.y,isSk(id,'chain_lightning')?340:600))return; /* no target: some skills would refund their cost */
    supCast(id,sk,r,true);floatText(p.x,p.y-p.r-24,'Echo!','#c48bff',false);}});}
