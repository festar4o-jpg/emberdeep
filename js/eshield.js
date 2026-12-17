'use strict';
// Energy shield (PoE2 style): a second health bar. Damage takes it before Life, except poison, and it refills after a few
// seconds without being hit; healing and potions never touch it. All the numbers are here.
const ES_BASE={robe:0.18,circlet:0.09,focus:0.07,wraps:0.03,striders:0.03}; // share of maximum Life each piece gives. Of body armour, only robes.
const ES_DELAY=3,ES_FILL=3,ES_KEYS=['es','espct','esdel'];
Object.assign(AFF,{
  es:{ps:'p',t:'+{v} Energy Shield',pre:'Shimmering',suf:'of the Veil',roll:l=>(rand(6,12)+l*3.5)*0.3},
  espct:{ps:'s',t:'+{v}% Energy Shield',pre:'Radiant',suf:'of the Halo',roll:l=>rand(10,18)+pl(l)*0.3},
  esdel:{ps:'s',t:'Energy Shield refills {v}% sooner',pre:'Restless',suf:'of Return',roll:l=>rand(10,18)+pl(l)*0.25}});
AFF_KEYS.push(...ES_KEYS);
TYPES.ring.pool.push(...ES_KEYS);
const esKind=it=>{const k=it.slot==='focus'?'focus':['body','helm','gloves','boots'].includes(it.slot)?it.kind:null;return k&&ES_BASE[k]?k:null;};
// The stats an item's kind adds to its pool (rings have them in TYPES, amulets roll anything).
const esPool=it=>esKind(it)?ES_KEYS:[];
// items.js calcStats, after the keystones: s.esMax.
function esStats(s,eq){let share=0;for(const sl of EQ_SLOTS){const k=eq[sl]&&esKind(eq[sl]);if(k)share+=ES_BASE[k];}share-=s.leShare||0; /* lastember.js: runes that traded Energy Shield away */
  let m=(s.life*share+s.es)*(1+s.espct/100);if(s.ks&&s.ks.hollow){m*=2;s.life*=0.5;}s.esMax=Math.round(m);}
const esDelay=()=>ES_DELAY/(1+(G.stats.esdel||0)/100);
// Takes d damage off the shield and returns what is left for Life. pass: the share that goes straight through (poison).
function esTake(p,d,pass=0){p.esWait=esDelay();if(!(p.es>0))return d;const a=Math.min(p.es,d*(1-pass));p.es-=a;return d-a;}
function esTick(p,dt){const m=G.stats.esMax||0;
  if(p.es==null){p.es=m;p.esWait=0;return;}
  if(G.inTown){p.es=m;p.esWait=0;return;}
  p.es=Math.min(p.es,m);if(p.dead)return;
  if(p.esWait>0){p.esWait-=dt;return;}
  p.es=Math.min(m,p.es+m/ES_FILL*dt);}
// ui.js tipCard: the piece's own shield.
const esTip=x=>{const k=esKind(x);return k?`Energy Shield <b>+${Math.round(ES_BASE[k]*100)}% of your Life</b>`:'';};
