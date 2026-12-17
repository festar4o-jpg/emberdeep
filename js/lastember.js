'use strict';
// Last Ember (v1.0.269, after PoE2's Runic Ward): a pool that only takes damage once you are down to 1 Life. It comes from
// Ember Runes, carved at the Crafting Bench into an armour piece in exchange for part of its Armour, Evasion or Energy
// Shield. Refills in town and when a boss falls. The piece keeps its stats: it.le names what is cut, and only calcStats reads it.
const LE_SHARE=0.08; // of maximum Life, per runed piece worn
const LE_CUT=0.3; // of the chosen stat, on that piece
const LE_SLOTS=['helm','body','gloves','boots'];
const leCost=it=>Math.round(300+(it.ilvl||1)*40);
const LE_NAME={armor:'Armour',evade:'Evasion',es:'Energy Shield'};
// What the piece gives of each, before any rune.
function leHas(it,cls){const t={armor:0,evade:0,es:0,pw:{},skill:Array(840).fill(0)};addItemStats(t,{[it.slot]:it},cls);
  return {armor:t.armor||0,evade:t.evade||0,es:t.es||0,share:esKind(it)?ES_BASE[esKind(it)]:0};}
const leOk=(h,k)=>k==='es'?h.es>0||h.share>0:h[k]>0;
// items.js calcStats, after addItemStats: takes the cut off. Returns how many runes count (a rune whose stat is gone from the piece does not).
function leCut(s,eq,cls){let n=0;s.leShare=0;for(const sl of LE_SLOTS){const it=eq[sl];if(!it||!it.le||!LE_NAME[it.le])continue;
  const h=leHas(it,cls);if(!leOk(h,it.le))continue;n++;s[it.le]-=h[it.le]*LE_CUT;if(it.le==='es')s.leShare+=h.share*LE_CUT;}
  return n;}
// recap.js recapTake, right after damage came off Life: below 1 Life, the ember pays.
function leTake(p){const c=G.char;if(p.hp>=1||!c||!(c.ember>0))return;
  const a=Math.min(c.ember,1-p.hp,G.stats.emberMax||0);if(!(a>0))return;c.ember-=a;p.hp+=a;
  if(G.time-(p.leMsg||-9)>1.5){p.leMsg=G.time;floatText(p.x,p.y-p.r-26,'Last Ember','#ffa040',false);burst(p.x,p.y,18,'#ff8a2a',180);}}
function leFill(){if(G.char)G.char.ember=G.stats.emberMax||0;}
// game.js, every frame: full in town, and never more than the gear worn now allows.
function leTick(){const c=G.char,m=G.stats.emberMax||0;c.ember=G.inTown?m:Math.min(c.ember||0,m);}
// ui.js tipCard
const leTip=x=>x.le&&LE_NAME[x.le]?`<span style="color:#ffa040">Ember Rune: ${Math.round(LE_CUT*100)}% of its ${LE_NAME[x.le]} for Last Ember <b>+${Math.round(LE_SHARE*100)}% of your Life</b></span>`:'';
// currency.js renderBench
function leBench(it){if(!LE_SLOTS.includes(it.slot))return '';const c=G.char,row=(attr,off,title,text)=>`<div class="slot${off?' unk':' cur-ok'}" ${attr}><div class="ic">🔥</div><div class="info"><b style="color:#ffa040">${title}</b><div>${text}</div></div></div>`;
  if(it.le)return row('data-leoff="1"',false,'Ember Rune',`Carved over its ${LE_NAME[it.le]}. Tap to take it off (free)`);
  const h=leHas(it,c.cls),cost=leCost(it),ks=Object.keys(LE_NAME).filter(k=>leOk(h,k));
  if(!ks.length)return row('',true,'Ember Rune','This piece has no Armour, Evasion or Energy Shield to trade');
  return ks.map(k=>row(`data-le="${k}"`,c.gold<cost,`Ember Rune: trade ${LE_NAME[k]}`,`This piece loses ${Math.round(LE_CUT*100)}% of its ${LE_NAME[k]}. You get Last Ember worth ${Math.round(LE_SHARE*100)}% of your Life, which takes damage for you at 1 Life. <span class="${c.gold<cost?'no':''}">${cost}🪙</span>`)).join('');}
function leCarve(it,k){const c=G.char,cost=leCost(it);if(it.le||!LE_SLOTS.includes(it.slot)||!LE_NAME[k]||!leOk(leHas(it,c.cls),k))return false;
  if(c.gold<cost){toast('Ember Rune',`It costs ${cost}🪙`);return false;}
  c.gold-=cost;it.le=k;refreshStats();if(G.inTown)leFill();saveChar();return true;}
function leBind(el,it){
  el.querySelectorAll('[data-le]').forEach(b=>b.onclick=()=>{if(leCarve(it,b.dataset.le)){toast('Ember Rune','Carved');renderInv();}renderBench();});
  el.querySelectorAll('[data-leoff]').forEach(b=>b.onclick=()=>{delete it.le;refreshStats();renderInv();saveChar();renderBench();});}
