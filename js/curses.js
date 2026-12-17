'use strict';
// Curses, Marks and Heralds (v1.0.262), Exposure and Corrupted Blood.
// The nine gems belong to a seventh skill owner, 'hex' (ids 700+), so gems, supports and Spirit treat them like any
// other skill; it is hidden from loops over the classes. Defined in gemdefs.js (tags, Spirit), tuned here.
// Hooks (marked "curses.js" there): game.js (hitEnemy, killEnemy, dmgPlayer), ailments.js, ui.js (potion).
// e.cx: the curses on an enemy [{k, t: until, v}], e.mk: its mark, e.exp: Exposure {resistance key: {v, t}},
// e.cb: Corrupted Blood stacks [{dps, t}]. On the hero: p.ail.cb {n, t, tick}.
const CURSE_T=6,CX_MARK_T=10,CURSE_BOSS=0.5,EXP_MIN=-0.5,CB_MAX=10,CB_T=5,CB_HERO=0.006,CB_HERO_T=6;
const CX_COL={frailty:'#c48bff',lethargy:'#7aa0d8',flammability:'#ff7a2a'};
const cxList=e=>e.cx?(e.cx=e.cx.filter(q=>q.t>G.time)):[];
const cxVal=(e,k)=>{const q=e.cx&&e.cx.find(q=>q.k===k&&q.t>G.time);return q?q.v*(isBossE(e)?CURSE_BOSS:1):0;};
const cxMul=e=>1+cxVal(e,'frailty'); // damage taken
const cxMoveMul=e=>1-cxVal(e,'lethargy');
const curseMax=()=>1+(G.stats.curses||0)+(hasPw('twinCurse')?1:0);
const cxPower=id=>(1+(G.stats.curseEff||0)/100)*supMul(id,'hex');
// The share of a hit of element el that enemy e absorbs: its resistance after penetration, less its Exposure.
function cxRes(e,el){const k=RES_OF_EL[el];if(!k)return 0;const r=pasRes(e.res&&e.res[k]||0),x=e.exp&&e.exp[k];
  const ex=Math.max(x&&x.t>G.time?x.v:0,k==='fres'?cxVal(e,'flammability'):0);return ex?Math.max(EXP_MIN,r-ex):r;}
function exposeOn(e,el,v,t){const k=RES_OF_EL[el];if(!k||e.dead)return;const X=e.exp||(e.exp={}),o=X[k];X[k]={v:o&&o.t>G.time?Math.max(o.v,v):v,t:G.time+t};}
function curseCast(k,v){const id=G.sk,a=aimPoint(440),R=130*supArea(id)*(1+(G.stats.area||0)/100),t=G.time+CURSE_T*supMul(id,'dur');
  arcRing(a.x,a.y,R,CX_COL[k]);burst(a.x,a.y,22,CX_COL[k],200);
  for(const e of G.enemies){if(e.dead||e.hidden||Math.hypot(e.x-a.x,e.y-a.y)>=R+e.r)continue;
    const L=cxList(e).filter(q=>q.k!==k);L.push({k,t,v:v*cxPower(id)});e.cx=L.slice(-curseMax());aggroPack(e);
    floatText(e.x,e.y-e.r-24,'Cursed',CX_COL[k],false);}}
function markCast(k,r){const id=G.sk,a=aimPoint(520),e=a.e;if(!e){floatText(G.p.x,G.p.y-G.p.r-24,'No target','#9c8b72',false);return;}
  for(const o of G.enemies)if(o.mk&&o.mk.k===k)o.mk=null;
  e.mk={k,r,sk:id,t:G.time+CX_MARK_T*supMul(id,'dur'),p:cxPower(id)};aggroPack(e);floatText(e.x,e.y-e.r-24,'Marked','#ffd36b',false);}
function markPop(e,m){const x=e.x,y=e.y,w=(a,b)=>wmul(a,b,m.r)*m.p;
  if(m.k==='leeching_mark'){healPlayer(G.stats.life*w(0.1,0.008));burst(x,y,20,'#e04060',200);return;}
  G.delayed.push({sk:m.sk,t:0.12,fn:()=>{
    if(m.k==='explosive_mark'){aoe(x,y,110,w(1.6,0.2),{});fxExplosion(x,y,110);return;}
    const hit=new Set([e]);let from={x,y};
    for(let n=0;n<4;n++){const o=nearest(from.x,from.y,240,hit);if(!o)break;hit.add(o);G.fx.push({type:'bolt',pts:[{x:from.x,y:from.y},{x:o.x,y:o.y}],t:0,max:0.18});from={x:o.x,y:o.y};hitEnemy(o,w(1,0.12),{});}}});}
// Heralds: switched on with Spirit, they go off where an enemy dies. A herald's own kills never set heralds off.
let cxHeralding=false;
function heraldKill(e){if(cxHeralding)return;const c=G.char,x=e.x,y=e.y;
  for(const id of spiritActive(c)){const k=gemKeyAt(c,id);if(!k||!k.startsWith('herald_'))continue;
    const at=G.p.heraldAt||(G.p.heraldAt={});if(G.time<(at[k]||0)&&G.time>(at[k]||0)-1)continue;at[k]=G.time+0.25; // one per herald each quarter second
    const r=rk(id),m=1+(G.stats.heraldDmg||0)/100;
    G.delayed.push({sk:id,t:0.12,fn:()=>{cxHeralding=true;try{
      if(k==='herald_of_ash'){aoe(x,y,95,wmul(0.5,0.065,r)*m,{ign:true});fxExplosion(x,y,85);}
      else if(k==='herald_of_ice'){aoe(x,y,110,wmul(0.45,0.055,r)*m,{});arcRing(x,y,112,'#bfe8ff');burst(x,y,20,'#dff4ff',220);}
      else{const d=rollDmg(wmul(0.12,0.015,r)*m*supMul(id,'hex')).d;arcRing(x,y,125,'#c0203a');
        for(const o of G.enemies)if(o!==e&&!o.dead&&!o.hidden&&Math.hypot(o.x-x,o.y-y)<125+o.r){cbOn(o,d);cbOn(o,d);}}
    }finally{cxHeralding=false;}}});}}
function cxKill(e){const m=e.mk;e.mk=null;if(m&&m.t>G.time)markPop(e,m);heraldKill(e);}
// ---------- Corrupted Blood ----------
function cbOn(e,dps){if(e.dead)return;const L=e.cb||(e.cb=[]);L.push({dps:dps*pasAilMul()*(1-(e.dr||0)),t:CB_T});if(L.length>CB_MAX)L.shift();}
// per frame for an enemy (ailments.js ailTick); true when it killed it
function cbTick(e,dt){if(!e.cb||!e.cb.length)return false;let dps=0;for(const q of e.cb){q.t-=dt;if(q.t>0)dps+=q.dps;}e.cb=e.cb.filter(q=>q.t>0);
  const b=dps*dt;e.hp-=b;bossGate(e);e.cbAcc=(e.cbAcc||0)+b;e.cbTick=(e.cbTick||0)-dt;
  if(e.cbTick<=0&&e.cbAcc>=1){e.cbTick=0.6;floatText(e.x+rand(-6,6),e.y-e.r-6,Math.round(e.cbAcc),'#c0203a',false);e.cbAcc=0;}
  return e.hp<=0;}
function cbOnPlayer(){const p=G.p;if(p.dead)return;const A=pAil(p);if(!A.cb){A.cb={n:0,t:0,tick:0.5};floatText(p.x,p.y-p.r-30,'Corrupted Blood! A potion clears it','#ff4a5a',true);}
  A.cb.n=Math.min(CB_MAX,A.cb.n+1);A.cb.t=CB_HERO_T;}
function cbPlayerTick(p,dt){const B=p.ail&&p.ail.cb;if(!B)return;B.t-=dt;B.tick-=dt;
  if(B.tick<=0){B.tick+=0.5;burnPlayer(G.stats.life*CB_HERO*B.n*0.5,'#c0203a',false,'Corrupted Blood');}
  if(B.t<=0)p.ail.cb=null;}
// ---------- the nine skills ----------
{
  const P=v=>Math.round(v*100)+'%',S=[
    ['Frailty','gravecaller6',{cd:6,cost:20,sfx:'warcry'},r=>`Curse an area for ${CURSE_T}s: Cursed enemies take ${P(wmul(0.15,0.01,r))} more damage from you. Half as strong on bosses. Costs 20 Mana.`,r=>curseCast('frailty',wmul(0.15,0.01,r))],
    ['Lethargy','gravecaller4',{cd:6,cost:20,sfx:'nova'},r=>`Curse an area for ${CURSE_T}s: Cursed enemies move ${P(wmul(0.25,0.01,r))} slower. Half as strong on bosses. Costs 20 Mana.`,r=>curseCast('lethargy',wmul(0.25,0.01,r))],
    ['Flammability','arcanist11',{cd:6,cost:20,sfx:'fireball'},r=>`Curse an area for ${CURSE_T}s with Fire Exposure: Cursed enemies have ${P(wmul(0.2,0.01,r))} less Fire resistance. Half as strong on bosses. Costs 20 Mana.`,r=>curseCast('flammability',wmul(0.2,0.01,r))],
    ['Explosive Mark','arcanist25',{cd:3,cost:12,sfx:'fireball'},r=>`Mark one enemy for ${CX_MARK_T}s. When it dies it explodes for ${P(wmul(1.6,0.2,r))} damage to everything around it. Costs 12 Mana.`,r=>markCast('explosive_mark',r)],
    ['Leeching Mark','warden26',{cd:3,cost:12,sfx:'stab'},r=>`Mark one enemy for ${CX_MARK_T}s. When it dies you heal ${P(wmul(0.1,0.008,r))} of your Life. Costs 12 Mana.`,r=>markCast('leeching_mark',r)],
    ['Storm Mark','arcanist14',{cd:3,cost:12,sfx:'chain'},r=>`Mark one enemy for ${CX_MARK_T}s. When it dies lightning jumps to 4 enemies for ${P(wmul(1,0.12,r))} damage each. Costs 12 Mana.`,r=>markCast('storm_mark',r)],
    ['Herald of Ash','ashenmonk5',{cd:0,cost:0},r=>`When you kill an enemy, it bursts into flame for ${P(wmul(0.5,0.065,r))} damage to enemies nearby and Ignites them.`,()=>{}],
    ['Herald of Ice','arcanist2',{cd:0,cost:0},r=>`When you kill an enemy, it shatters for ${P(wmul(0.45,0.055,r))} Frost damage to enemies nearby and Chills them.`,()=>{}],
    ['Herald of Blood','warden10',{cd:0,cost:0},r=>`When you kill an enemy, enemies nearby get 2 stacks of Corrupted Blood, each dealing ${P(wmul(0.12,0.015,r))} damage a second for ${CB_T}s. Up to ${CB_MAX} stacks.`,()=>{}]];
  const hide=(o,v)=>Object.defineProperty(o,'hex',{value:v}); // not enumerable
  hide(SKILLS,S.map(([name,art,o,desc,cast])=>Object.assign({name,art,desc,cast},o)));
  hide(TREES,{elem:['arcane','cold','fire','fire','blood','light','fire','cold','blood'],conv:{},ch:S.map(()=>[]),basic:[],psk:{},br:{}});
  hide(CLASSES,{name:'Any class',res:'Mana'}); // gemui.js swaps "Mana" for the hero's own resource
}
