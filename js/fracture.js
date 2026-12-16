'use strict';
// Fracturing (PoE2 style): one stat on a rare locked forever (a.fz on the stat; it.lock is something else: a favourite).
// Nothing rerolls, replaces or removes a locked stat; Star-Iron may still raise it. Tune here.
const FZ_MIN=4,FZ_FOUND=1/40,FZ_DROP={su:0.03,zboss:0.08},FZ_DROP_BOSS=0.25,FZ_BOSS_ACT=3;
CURS.hammer={name:'Fracturing Hammer',ic:'⚒️',col:'#9fe8ff',w:0,hammer:1,desc:`Locks one random stat of a rare with ${FZ_MIN} or more stats, forever`};CUR_KEYS.push('hammer');
const fzOf=it=>(it&&it.affs||[]).find(a=>a.fz)||null;
const fzFree=it=>it.affs.filter(a=>a.k!=='skill'&&!a.fz);
function hammerBlock(it){if(!curEditable(it)||it.slot==='charm'||it.rarity!==2)return 'Only rare (yellow) gear';
  if(fzOf(it))return 'This item already has a locked stat';
  return statCount(it)<FZ_MIN?`Needs ${FZ_MIN} or more stats`:null;}
function hammerUse(it,anchor){const a=anchor?omBest(fzFree(it)):pick(fzFree(it));a.fz=1;return 'Locked forever: '+affText(a,1,it.cls)+(a.t?` (T${a.t})`:'');}
// n stats in all: the kept ones as they are, the rest rolled new (never the same stat twice).
function fzReroll(it,keep,n,roll,keys,p,q){const out=keep.filter(a=>a.k!=='skill'),have=new Set(out.map(a=>a.k)),kp=out.filter(a=>isPre(a.k)).length;
  const P=affPool(it).filter(k=>!have.has(k)),m=Math.max(0,n-out.length);
  for(const k of m?keys(P,m,p-kp,q-(out.length-kp)):[]){let a=roll(k);for(let t=0;t<30&&out.some(b=>b.k===a.k);t++)a=roll(k);if(!out.some(b=>b.k===a.k))out.push(a);}
  return out;}
function fzCinder(it,extra){const keep=[fzOf(it)].concat(extra?[extra]:[]).filter(Boolean);
  it.affs=fzReroll(it,keep,Math.max(rerollN(it),3),k=>newAff(it,k),(P,m,p,q)=>keysWithCat(it,P,m,p,q),MAX_PRE,MAX_SUF);
  if(Math.random()<0.3)it.affs.push({k:'skill',s:rndSkill(it.cls),v:1});}
// items.js rollDrop: now and then a yellow is found already fractured.
function fzFound(it){if(!it||it.rarity!==2||it.slot==='charm'||it.rb||fzOf(it)||Math.random()>=FZ_FOUND)return;const L=fzFree(it);if(L.length)pick(L).fz=1;}
// game.js killEnemy
function dropHammer(e,kind){const ch=kind==='boss'?(actIdx(PD())>=FZ_BOSS_ACT-1?FZ_DROP_BOSS:0):FZ_DROP[kind]||0;
  if(!ch||Math.random()>=ch)return;G.loot.push({x:e.x,y:e.y,cur:'hammer',t:0});playSfx('rune');}
