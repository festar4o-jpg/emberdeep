'use strict';
// Essences (PoE2 style): currencies that guarantee one stat, from monsters frozen in a crystal. An Essence turns a magic
// item rare with that stat at T3 or better; a Greater one tears a random stat out of a rare and puts it in at T1-T2
// (both as far as the item level allows). They live in the currency pouch and are used at the Crafting Bench.
const ESS={
  wrath:{name:'Wrath',ic:'🗡️',col:'#ff6a5a',stats:['dmg'],t:'Damage'},
  malice:{name:'Malice',ic:'🎯',col:'#ffd27a',stats:['crit'],t:'Crit Chance'},
  flesh:{name:'Flesh',ic:'❤️',col:'#ff5a8a',stats:['life'],t:'Life'},
  stone:{name:'Stone',ic:'🛡️',col:'#c8b088',stats:['armor'],t:'Armor'},
  haste:{name:'Haste',ic:'⚡',col:'#ffe45a',stats:['aspd','cspd'],t:'Attack or Cast Speed'},
  flight:{name:'Flight',ic:'👢',col:'#a8e0c0',stats:['move'],t:'Move Speed'},
  warding:{name:'Warding',ic:'🌈',col:'#c8a0ff',stats:['ares'],t:'All Resistances'},
  souls:{name:'Souls',ic:'👻',col:'#7fe8d4',stats:['spirit'],t:'Spirit'}};
const ESS_CHANCE=1/3,ESS_GREATER=0.35,ESS_GREATER_LATE=0.15,ESS_LIFE=[1.6,2.2],ESS_TIER=[[2,3],[1,2]];
for(const id in ESS)for(const g of [0,1]){const E0=ESS[id],k=(g?'gess_':'ess_')+id;
  CURS[k]={name:(g?'Greater ':'')+'Essence of '+E0.name,ic:E0.ic,col:E0.col,w:0,ess:{id,g},
    desc:g?`A rare item loses one random stat and gains ${E0.t}, at tier 1–2`:`A magic item becomes rare, with ${E0.t} at tier 3 or better`};
  CUR_KEYS.push(k);}
// The stat this essence would put on the item, or null.
function essStat(E1,it){const P=affPool(it),have=new Set(it.affs.map(a=>a.k));return ESS[E1.id].stats.find(k=>P.includes(k)&&!have.has(k))||null;}
// The stats that can be torn out to make room for k.
function essOut(it,k){return it.affs.filter(a=>a.k!=='skill'&&!a.fz&&affFits({affs:it.affs.filter(x=>x!==a)},k,2));}
function essBlock(k,it){const E1=CURS[k].ess,D=ESS[E1.id];
  if(it.slot==='charm')return 'Not on charms';
  if(E1.g?it.rarity!==2:it.rarity!==1)return E1.g?'Only rare (yellow) items':'Only magic (blue) items';
  const P=affPool(it);if(!D.stats.some(s=>P.includes(s)))return `${D.t} can't go on this kind of item`;
  const s=essStat(E1,it);if(!s)return `It already has ${D.t}`;
  if(E1.g?!essOut(it,s).length:!affFits(it,s,2))return 'No free prefix or suffix';
  return null;}
function essUse(k,it){const E1=CURS[k].ess,s=essStat(E1,it),[lo,hi]=ESS_TIER[E1.g],best=bestTierFor(it),t=Math.max(best,randi(lo,hi)),l=affLvl(it.ilvl,it.tier);
  let lost='';
  if(E1.g){const O=essOut(it,s),a=omOn(k,it)?omWorst(O):pick(O);it.affs.splice(it.affs.indexOf(a),1);lost=` · lost ${affText(a,1,it.cls)}`;}
  const n={k:s,v:tierVal(s,l,t),t};it.affs.push(n);
  while(it.affs.length<3){const have=new Set(it.affs.map(a=>a.k)),P=affPool(it).filter(x=>!have.has(x)&&x!=='resist'&&affFits(it,x,2));if(!P.length)break;it.affs.push(rollAff(pick(P),l,1,{il:it.ilvl},it.cls));}
  return `Added ${affText(n,1,it.cls)} (T${t})${lost}`;}
// ---------- the monster in the crystal ----------
function essRoll(depth){const d=powDepth(depth),p=diffHere()>0||d>25?ESS_GREATER:actIdx(d)>=3?ESS_GREATER_LATE:0;
  return (Math.random()<p?'gess_':'ess_')+pick(Object.keys(ESS));}
// encounters.js placeEncounters: q is a free spot, or null.
function placeCrystal(depth,q,always){if(!q||!always&&Math.random()>=ESS_CHANCE)return;
  const key=essRoll(depth),C=CURS[key],type=rollPack(depth,true)[0],e=makeEnemy(type,q.x,q.y,depth,true,'crystal',rollAffixes(depth));
  e.hp=e.maxHp=e.maxHp*ESS_LIFE[C.ess.g];e.ess=key;
  G.feats.push({kind:'crystal',x:q.x,y:q.y,r:26,done:false,e,label:'Break the crystal',use:breakCrystal,zdraw:drawCrystal});}
function breakCrystal(f){f.done=true;const e=f.e;e.aggro=true;e.spawnT=0.7;G.enemies.push(e);
  playSfx('shatter');playSfx('warn',0.3);burst(f.x,f.y-20,40,CURS[e.ess].col,260);G.fx.push({type:'ring',x:f.x,y:f.y,r0:10,r1:160,t:0,max:0.5,col:CURS[e.ess].col});G.shake=Math.max(G.shake,8);
  toast(CURS[e.ess].name,'Kill it and the essence is yours');}
// game.js killEnemy
function dropEssence(e){if(!e.ess)return;G.loot.push({x:e.x,y:e.y,cur:e.ess,t:0});playSfx('rune');}
function drawCrystal(f){if(!G.explored[tileIdx(f.x,f.y)])return;const C=CURS[f.e.ess],t=G.time,x=f.x,y=f.y,R=f.e.r*1.5+12,H=R*2.5;
  // painted: dyed stalagmites behind the monster and in front of its legs; until they load, the drawn shell
  const art=propDyed(ctx,'stalag3',C.col,x,y+R*0.2,H,false);
  drawEnemy(f.e);
  ctx.save();if(art){ctx.globalAlpha=0.78;propDyed(ctx,'stalag1',C.col,x-R*0.55,y+R*0.7,H*0.55,false);propDyed(ctx,'stalag4',C.col,x+R*0.6,y+R*0.75,H*0.48,true);
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.3+0.12*Math.sin(t*2.2);ctx.drawImage(sparkSprite(rgbOf(C.col)),x-R*1.5,y-H*0.95,R*3,H*1.2);ctx.globalCompositeOperation='source-over';}
  else{ctx.beginPath();ctx.moveTo(x,y+R*0.55-H);ctx.lineTo(x+R,y+R*0.55-H*0.7);ctx.lineTo(x+R,y+R*0.1);ctx.lineTo(x,y+R*0.55);ctx.lineTo(x-R,y+R*0.1);ctx.lineTo(x-R,y+R*0.55-H*0.7);ctx.closePath();
  ctx.fillStyle=C.col;ctx.globalAlpha=0.24+0.08*Math.sin(t*2.2);ctx.fill();ctx.globalAlpha=0.9;ctx.strokeStyle=C.col;ctx.lineWidth=2;ctx.stroke();
  ctx.globalAlpha=0.35;ctx.strokeStyle='#fff';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x-R*0.6,y-H*0.55);ctx.lineTo(x-R*0.2,y+R*0.55-H*0.92);ctx.moveTo(x+R*0.55,y-H*0.15);ctx.lineTo(x+R*0.75,y-H*0.4);ctx.stroke();}
  ctx.globalAlpha=1;ctx.font='12px Georgia';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000';
  const s=C.ic+' '+C.name,ty=y+R*0.55-H-8;ctx.strokeText(s,x,ty);ctx.fillStyle=C.col;ctx.fillText(s,x,ty);ctx.restore();}
