'use strict';
// Desecration (PoE2 style): a bone buries a hidden stat in a rare item; revealing it at the Crafting Bench offers three
// (five with the Omen of the Grave) and one is kept. it.des: {b: bone, opts: the offered choices once seen, st: the kept one}.
// It lives outside it.affs, so orbs never reroll or remove it. Choices: lists of [stat, lowest, highest]. Tune here.
const BONES={
  fang:{name:'Fang',ic:'🦷',col:'#e8dcc0',slots:['weapon','shield','quiver','focus'],on:'weapons, shields, quivers and focuses',pool:[
    [['dmg',30,45],['lifepct',-10,-10]],[['bossdmg',25,35]],[['lpk',15,30],['dmg',12,18]],[['critd',45,60],['lifepct',-8,-8]],[['loh',8,14],['dmg',15,20]],[['allsk',1,1]]]},
  rib:{name:'Rib',ic:'🦴',col:'#d8c8a0',slots:['helm','body','gloves','belt','boots'],on:'helms, body armor, gloves, belts and boots',pool:[
    [['maxres',2,2]],[['dr',6,8]],[['move',8,12],['lifepct',6,9]],[['lifepct',14,18],['move',-5,-5]],[['maxres',1,1],['ares',10,15]],[['spirit',25,35],['evade',4,6]]]},
  skull:{name:'Skull',ic:'💀',col:'#c8a0ff',slots:['ring','amulet'],on:'rings and amulets',pool:[
    [['allsk',1,1]],[['bossdmg',15,20],['spirit',15,25]],[['crit',3,5],['critd',25,35]],[['dmg',20,28],['lifepct',-10,-10]],[['cdr',8,12],['res',20,30]],[['ares',15,22],['lifepct',5,8]]]}};
const BONE_DROP={elite:0.03,su:0.15,zboss:0.4},DES_EAT=4,DES_N=3,DES_N_OMEN=5,DES_COL='#c890ff';
for(const id in BONES){const B=BONES[id];CURS['bone_'+id]={name:B.name+' Bone',ic:B.ic,col:B.col,w:0,bone:id,
  desc:`Buries a hidden stat in a rare item (${B.on}). Reveal it here and pick 1 of ${DES_N}`};CUR_KEYS.push('bone_'+id);}
function boneBlock(k,it){const B=BONES[CURS[k].bone];
  if(!curEditable(it)||it.slot==='charm'||it.rarity!==2)return 'Only rare (yellow) gear';
  if(!B.slots.includes(it.slot))return 'Only on '+B.on;
  return it.des?'This item already has a buried stat':null;}
const desEats=it=>it.affs.filter(a=>a.k!=='skill').length>=DES_EAT;
function boneUse(k,it){let lost='';
  if(desEats(it)){const a=pick(it.affs.filter(a=>a.k!=='skill'));it.affs.splice(it.affs.indexOf(a),1);lost=` · it ate ${affText(a,1,it.cls)}`;}
  it.des={b:CURS[k].bone};return 'Something is buried in it now'+lost;}
const desLine=(st,cls)=>st.map(([k,v])=>v<0?affText({k,v:-v},1,cls).replace('+','-'):affText({k,v},1,cls)) /* affText rounds a negative up to 1 */.join(', ');
// Rolls the choices the first time only, and saves them at once: closing the game doesn't reroll them.
function desReveal(it){const d=it.des;if(!d||d.st||d.opts)return;let n=DES_N;
  if(it.om==='om_grave'){n=DES_N_OMEN;delete it.om;}
  const P=shuffle(BONES[d.b].pool.slice());
  d.opts=P.slice(0,n).map(o=>o.map(([k,a,b])=>[k,randi(a,b)]));playSfx('phase');saveChar();}
function desTake(it,i){const d=it.des;if(!d||!d.opts||!d.opts[i])return;d.st=d.opts[i];delete d.opts;playSfx('unique');refreshStats();saveChar();}
// items.js addItemStats
function desStats(s,it,cls){if(!it.des||!it.des.st)return;
  for(const [k,v] of it.des.st){if(k==='allsk')s.skill=s.skill.map(x=>x+v);else s[spdKey(k,cls)]+=v*statCut(k);}}
// ui.js tipCard
function desTip(x,cls){const d=x.des;if(!d||!BONES[d.b])return '';
  const t=d.st?desLine(d.st,cls):d.opts?'<i>Its choices are waiting at the Crafting Bench</i>':'<i>Something is buried here… reveal it at the Crafting Bench</i>';
  return `<div class="trule"></div><div class="tl"><span class="tt" style="color:${DES_COL}">☠️ ${t}</span></div>`;}
// currency.js renderBench: the Reveal button, or the choices.
function desBench(it){const d=it.des;if(!d||d.st)return '';
  if(!d.opts)return `<div class="slot cur-ok" data-des="reveal"><div class="ic">☠️</div><div class="info"><b style="color:${DES_COL}">Reveal the buried stat</b><div>${it.om==='om_grave'?`👁️ You will see ${DES_N_OMEN} choices`:`You will see ${DES_N} choices and keep one`}</div></div></div>`;
  return `<p style="color:${DES_COL};margin:8px 0 4px">Choose one. The others are lost.</p>`+d.opts.map((o,i)=>`<div class="slot cur-ok" data-des="${i}"><div class="ic">${BONES[d.b].ic}</div><div class="info"><b style="color:${DES_COL}">${esc(desLine(o,it.cls))}</b></div></div>`).join('');}
function desBind(box,it){box.querySelectorAll('[data-des]').forEach(el=>el.onclick=()=>{if(el.dataset.des==='reveal')desReveal(it);else desTake(it,+el.dataset.des);renderInv();renderBench();});}
// game.js killEnemy
function dropBone(e,kind){const boss=kind==='boss';
  if(boss?actIdx(PD())<1:Math.random()>=(BONE_DROP[kind]||0))return;
  G.loot.push({x:e.x,y:e.y,cur:'bone_'+pick(Object.keys(BONES)),t:0});playSfx('rune');}
