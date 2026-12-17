'use strict';
// The ✨ screen: skill gems (with their buttons, support gems and changes), cutting new gems, and the class bonus tree.
let gemSel=null,gemSlot=null,gemCut=null,gemLv=null,supPrev=null,gemFilter='all',arcPrev=null,arcSure=false;
const gemFind={gem:'',sup:''}; // search text, kept across re-renders
const gemQ=(...t)=>esc(t.join(' ').replace(/<[^>]*>/g,' ').toLowerCase()).replace(/"/g,'&quot;');
const gemFindHtml=k=>`<span class="gemfind"><input type="search" data-find="${k}" value="${esc(gemFind[k]).replace(/"/g,'&quot;')}" placeholder="🔍 Search" autocomplete="off" aria-label="Search gems"><span class="mod" data-findx="${k}" role="button" aria-label="Clear search">✕</span></span>`;
function gemFindApply(box,k){const words=gemFind[k].toLowerCase().split(/\s+/).filter(Boolean);let n=0;
  box.querySelectorAll(`[data-q="${k}"]`).forEach(el=>{const ok=words.every(w=>el.dataset.text.includes(w));el.classList.toggle('hidden',!ok);n+=ok;});
  const none=box.querySelector(`[data-none="${k}"]`);if(none)none.classList.toggle('hidden',n>0);}
const elName={phys:'Physical',blood:'Blood',pois:'Poison',arcane:'Arcane',fire:'Fire',cold:'Frost',light:'Lightning'};
const gemNeedHtml=(c,k,blocked)=>{const N=NEED[GEM_DEFS[k][2]];return `<span class="gemneed${blocked?' no':''}">${N.kinds?N.ic+' Needs: '+N.t:'Works with any weapon'}</span>`;};
const gemDesc=(c,id,r)=>skDef(c,id).desc(r).split(CLASSES[skOwner(c,id)].res).join(CLASSES[c.cls].res);
const supPrice=(c,id,g)=>g.price||(skDef(c,id).cost?`${Math.round(g.cost*100-100)}% more ${CLASSES[c.cls].res} cost`:`${Math.round(100-SUP_FREE_MUL*100)}% less damage`);
function gemListHtml(c){const ids=c.skills.map((v,id)=>v>0?id:-1).filter(id=>id>=0).sort((a,b)=>(c.bar.indexOf(a)+9)%14-(c.bar.indexOf(b)+9)%14);
  return `<div class="btn wide gemcutbtn${c.uncut?'':' dis'}" data-cut="open">💎 ${c.uncut?`Uncut gems (${c.uncut}): cut or level up`:'No uncut gems'}</div>`
    +ids.map(id=>{const s=skDef(c,id),b=c.bar.indexOf(id);return `<div class="gemrow${id===gemSel&&!gemCut?' on':''}" data-gemsel="${id}">${skIcon(s)}<span><b>${s.name}</b><small>Lv ${c.skills[id]} · ${spiritDef(c,id)?(spiritActive(c).includes(id)?'On':(c.spi||[]).includes(id)?'Waiting for Spirit':'Off')+' · '+spiritDef(c,id).cost+' Spirit':b<0?'not on a button':b?'Button '+(b+1):'Main button'}</small></span></div>`;}).join('');}
function gemSupHtml(c,id){const key=gemKeyAt(c,id);if(!supOk(c,id))return '<div class="gemsec fdim">This skill takes no support gems.</div>';
  const n=supSlots(c,id),row=(c.sup&&c.sup[id])||[],cost=skDef(c,id).cost,now=Math.round(supCost(c,id,cost));
  let h=`<div class="gemsec"><small>Support gems${cost&&now!==cost?` · skill now costs ${now} ${CLASSES[c.cls].res}`:''}</small><div class="gemslots">${SUP_SLOT_LVL.map((l,s)=>{if(s>=n)return `<span class="gemslot lk">🔒<small>Lv ${l}</small></span>`;
    const g=SUPS[row[s]];return `<span class="gemslot${g?' on':''}${gemSlot===s?' sel':''}" data-slot="${s}">${g?g.ic:'＋'}<small>${g?g.name:'Empty'}</small></span>`;}).join('')}</div>`;
  if(gemSlot!=null&&gemSlot<n){const own=supOwned(c),fit=[],no=[];
    const q=k=>`data-q="sup" data-text="${gemQ(SUPS[k].name,SUPS[k].t)}"`;
    for(const k of own){const why=supportWhyNot(k,key)||(row.some((x,m)=>x===k&&m!==gemSlot)?'Already on this skill':'');(why?no:fit).push([k,why]);}
    h+=`<div class="fdim">${own.length} of ${Object.keys(SUPS).length} support gems cut. ${c.uncutSup?`💎 You have ${c.uncutSup} uncut: choose below what to cut.`:'No uncut support gems. They drop from monsters, most from bosses.'}</div>`;
    h+=`<div class="gemfilt">${gemFindHtml('sup')}</div><div class="fdim hidden" data-none="sup">No gems match</div>`;
    if(row[gemSlot])h+='<div class="suppick" data-sup=""><b>Take the gem out</b></div>';
    h+=fit.map(([k])=>{const g=SUPS[k];return `<div class="suppick" ${q(k)} data-sup="${k}"><b>${g.ic} ${g.name}</b>: ${g.t}. <i>${supPrice(c,id,g)}</i></div>`;}).join('');
    h+=no.map(([k,why])=>`<div class="suppick no" ${q(k)}>${SUPS[k].ic} ${SUPS[k].name}: <i>${why}</i></div>`).join('');
    if(c.uncutSup)h+=Object.keys(SUPS).filter(k=>!own.includes(k)).map(k=>{const g=SUPS[k],why=supportWhyNot(k,key);return `<div class="suppick${supPrev===k?' on':''}" ${q(k)} data-supcut="${k}">💎 <b>${g.ic} ${g.name}</b>: ${g.t}.${why?` <i>${why}</i>`:''} <i>${supPrev===k?'Tap again to cut it. This uses up the uncut gem':'Tap to cut'}</i></div>`;}).join('');}
  return h+'</div>';}
function gemChangesHtml(c,id){const lvl=c.skills[id],row=c.sm[id]||[];if(!skTree(c,id).ch[skLocal(id)].length)return '';
  return '<div class="gemsec"><small>Changes: tap to read, tap again to take</small>'+skTree(c,id).ch[skLocal(id)].map((tier,t)=>{const open=lvl>=CH_RANK[t];
    const chips=tier.map((m,j)=>`<span class="mod${row[t]===m.k?' on':''}${open?'':' lk'}${arcPrev===m.k?' prev':''}" data-ch="${t}:${j}">${m.name}</span>`).join('');
    const pv=tier.find(m=>m.k===arcPrev),sel=tier.find(m=>m.k===row[t]),show=pv||sel;
    const act=pv&&pv!==sel?(!open?`Needs gem level ${CH_RANK[t]}`:'Tap again to take it'):'';
    return `<div class="arctier"><small>${['I','II','III'][t]}${open?'':' 🔒'+CH_RANK[t]}</small><div class="mods">${chips}</div></div>${show?`<div class="modt"><b>${show.name}:</b> ${show.t}${act?` <i>${act}</i>`:''}</div>`:''}`;}).join('')+'</div>';}
function gemSpiritHtml(c,id){const D=spiritDef(c,id),on=(c.spi||[]).includes(id),live=spiritActive(c).includes(id);
  return `<div class="gemsec"><small>Spirit skill: no button needed · ${spiritUsed(c)} of ${spiritMax(c)} Spirit in use</small>
    <div class="gemspi">${D.t}</div>${on&&!live?'<div class="gemspi no">Waiting: not enough Spirit with this weapon set</div>':''}
    <div class="btn wide gemon${on?' on':''}" data-spirit="1">${on?'✔ On · tap to switch off':`Switch on · reserves ${D.cost} Spirit`}</div></div>`;}
function gemDetailHtml(c,id){const s=skDef(c,id),key=gemKeyAt(c,id),lvl=c.skills[id],r=lvl+(G.stats.skill[id]||0),el=arcElem(id);
  return `<div class="gemhead">${skIcon(s)}<div><b>${s.name}</b> <span style="color:${ELEM_COL[el]}">${elName[el]}</span> · Level ${lvl}${r>lvl?` <span style="color:#f2d04a">(+${r-lvl})</span>`:''}
      <div class="gemtags">${gemNeedHtml(c,key,!!skillNeed(id))} ${gemTags(key).map(t=>`<i>${t}</i>`).join('')}</div></div></div>
    ${ownLine(c,gemKeyAt(c,id))}<div class="gemdesc">${spiritDef(c,id)?gemDesc(c,id,r).replace(/ Costs [^.]*\./,''):gemDesc(c,id,r)+(s.cd>=1?` Cooldown ${s.cd}s.`:'')}</div>${gemNextHtml(c,id)}
    ${spiritDef(c,id)?gemSpiritHtml(c,id):`<div class="gemsec"><small>Button</small><div class="gemput">${[0,1,2,3,4].map(b=>{const o=c.bar[b];return `<span class="gemslot${o===id?' on':''}" data-put="${b}">${o==null?'＋':skIcon(skDef(c,o))}<small>${b===0?'Main':b+1}</small></span>`;}).join('')}</div></div>
    <div class="gemsec"><small>Weapon set: a skill tied to a set swaps to it by itself when you use it</small><div class="gemput">${[[null,'Either'],[0,'Set I'],[1,'Set II']].map(([n,t])=>`<span class="gemslot set${(c.sset&&c.sset[id]!=null?c.sset[id]:null)===n?' on':''}" data-set="${n==null?'':n}">${t}</span>`).join('')}</div></div>`}
    ${gemSupHtml(c,id)}${gemChangesHtml(c,id)}`;}
function gemCutHtml(c){const F=[['all','All'],['melee','⚔️ Melee'],['bow','🏹 Bow'],['any','✨ Any weapon'],['hex','🕯️ Curses & heralds'],['brk','💥 Buildup']];
  const keys=Object.keys(GEM_DEFS).filter(k=>(gemFilter==='all'||(gemFilter==='hex'||gemFilter==='brk'?GEM_DEFS[k][0]:GEM_DEFS[k][2])===gemFilter)&&gemCanCut(c,k)&&!(c.skills[gemIdOf(c,k)]>0));
  return `<div class="gemfilt">${gemFindHtml('gem')}${F.map(([k,n])=>`<span class="mod${gemFilter===k?' on':''}" data-filt="${k}">${n}</span>`).join('')}<span class="mod" data-cut="close">✕ Back</span></div><div class="fdim gemnone hidden" data-none="gem">No gems match</div><div class="gemgrid">${keys.map(k=>{const id=gemIdOf(c,k),s=skDef(c,id);return `<span class="gemtile${k===gemCut?' on':''}" data-q="gem" data-text="${gemQ(s.name,gemTags(k).join(' '),GEM_DEFS[k][2],elName[arcElem(id)],gemDesc(c,id,1))}" data-gemcut="${k}">${skIcon(s)}<small>${s.name}</small></span>`;}).join('')}</div>`;}
function gemPopHtml(c){const id=gemIdOf(c,gemCut),s=skDef(c,id);
  return `<div class="gempop"><div class="gemsheet" role="dialog" aria-label="${s.name}"><div class="gemhead">${skIcon(s)}<div><b>${s.name}</b><div class="gemtags">${gemNeedHtml(c,gemCut,!!skillNeed(id))} ${gemTags(gemCut).map(t=>`<i>${t}</i>`).join('')}</div></div></div>
    ${ownLine(c,gemCut)}<div class="gemdesc">${gemDesc(c,id,Math.min(gemLv,gemCap(c)))}${s.cd>=1?` Cooldown ${s.cd}s.`:''}</div>
    <div class="gemdesc" style="color:#f2d04a">Starts at level ${Math.min(gemLv,gemCap(c))}${gemLv>gemCap(c)?` (the gem is level ${gemLv}, your hero level allows ${gemCap(c)})`:''}</div>
    <div class="gempopbtns"><div class="btn" data-cut="yes">Cut this gem</div><div class="btn" data-cut="back">Close</div></div></div></div>`;}
function gemNextHtml(c,id){const l=c.skills[id],need=l*3;
  return `<div class="gemxp fdim">${l>=MAX_RANK?'Highest level':l>=gemCap(c)?`Can go higher from ${need>MAX_LVL?'Paragon level '+(need-MAX_LVL):'hero level '+need}`:`An uncut gem of level ${l+1} or more levels it up`}</div>`;}
function gemUseHtml(c){const L=uncutLvs(c),lvs=[...new Set(L)].sort((a,b)=>b-a),cap=gemCap(c),to=Math.min(gemLv,cap);
  const up=c.skills.map((l,id)=>l>0&&l<to&&gemKeyAt(c,id)?`<div class="btn wide" data-lvup="${id}">Level up: ${skDef(c,id).name} ${l} → ${to}</div>`:'').join('');
  return `<div class="gempop"><div class="gemsheet" role="dialog" aria-label="Uncut gems"><b>💎 Which uncut gem?</b>
    <div class="gemfilt">${lvs.map(v=>`<span class="mod${v===gemLv?' on':''}" data-lv="${v}">Level ${v}${L.filter(x=>x===v).length>1?' ×'+L.filter(x=>x===v).length:''}</span>`).join('')}</div>
    ${gemLv>cap?`<div class="gemdesc" style="color:#f2d04a">Your hero level allows gems up to level ${cap}. Used now, this one gives level ${cap}.</div>`:''}
    <div class="btn wide" data-cut="new">✨ Cut a new skill</div>${up||`<div class="gemdesc fdim">No skill of yours would gain a level from this gem.</div>`}
    <div class="gempopbtns"><div class="btn" data-cut="close">Close</div></div></div></div>`;}
function gemViewHtml(c){if(!(c.skills[gemSel]>0))gemSel=c.bar.find(id=>id!=null)??c.skills.findIndex(v=>v>0);
  if(gemCut&&!c.uncut)gemCut=null;
  if(!uncutLvs(c).includes(gemLv))gemLv=uncutBest(c);
  return `<div class="gemwrap"><div class="gemlist">${gemListHtml(c)}</div><div class="gemmain">${gemCut&&gemCut!=='use'?gemCutHtml(c):gemDetailHtml(c,gemSel)}</div></div>${gemCut==='use'?gemUseHtml(c):GEM_DEFS[gemCut]?gemPopHtml(c):''}`;}
function classTreeHtml(c){const cost=respecCost(c),spent=arcSpent(c);
  return `<div class="fdim arctip">Your class bonus. Each point gives ${TREE_PER}% more damage with that element, on every gem you use. Skill points: ${c.skillPts}</div><div class="cols2">${treeBrs(c).map(br=>{const B=treeOf(c).br[br],n=branchPts(c,br);
    return `<div class="gembr"><div class="gembrtop"><b style="color:${B.col}">${B.name}</b> <span>+${n*TREE_PER}% damage · ${n}/${TREE_MAX}</span><div class="btn sm${arcCanRank(c,br)?'':' dis'}" data-rank="${br}">+</div></div>${br==='core'?'':arcFocusHtml(c,br)}</div>`;}).join('')}</div>`
    +`<div class="btn wide${spent>0&&c.gold>=cost?'':' dis'}" data-reset="1">${arcSure?'Tap again to reset every skill point':`Reset skill points (${cost?cost+'🪙':'free below level 10'})`}</div>`;}
function arcFocusHtml(c,br){const n=branchPts(c,br),BR=treeOf(c).br;if(!ARC_FOCUS[br])return '';
  return `<div class="arcfocus">${ARC_FOCUS[br].map((t,i)=>`<div class="${n>=FOCUS_AT[i]?'on':'fdim'}">${n>=FOCUS_AT[i]?'✔':FOCUS_AT[i]} · ${t}</div>`).join('')}
    ${ARC_COMBOS.filter(x=>(x.a===br||x.b===br)&&BR[x.a]&&BR[x.b]).map(x=>{const on=comboOn(x.k);return `<div class="${on?'on':'fdim'}">${on?'✔':'✦'} <b>${x.name}</b> (${COMBO_AT} ${BR[x.a].name} + ${COMBO_AT} ${BR[x.b].name}): ${x.t}</div>`;}).join('')}</div>`;}
function gemBind(c,box){const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b.dataset,b));
  const done=()=>{saveChar();renderSkills();buildSkillBar();},show=()=>{playSfx('click');renderSkills();};
  on('[data-gemsel]',d=>{gemSel=+d.gemsel;gemSlot=null;gemCut=null;arcPrev=null;show();});
  on('[data-put]',d=>{if(arcPlace(c,gemSel,+d.put)){playSfx('click');done();}});
  on('[data-spirit]',()=>{const no=spiritToggle(c,gemSel);if(no){toast(no,'Switch another Spirit skill off, or find gear with Spirit');return;}playSfx('click');done();});
  on('[data-set]',d=>{setSkillSet(c,gemSel,d.set===''?null:+d.set);playSfx('click');done();});
  on('[data-slot]',d=>{supPrev=null;gemSlot=gemSlot===+d.slot?null:+d.slot;show();});
  on('[data-sup]',d=>{if(supSet(c,gemSel,gemSlot,d.sup||null)){gemSlot=null;playSfx('click');done();}});
  on('[data-supcut]',d=>{const k=d.supcut;if(supPrev!==k){supPrev=k;show();return;} // first tap asks, second cuts
    supPrev=null;if(cutSupport(c,k)){if(supSet(c,gemSel,gemSlot,k))gemSlot=null;playSfx('click');done();}});
  on('[data-ch]',d=>{const [t,j]=d.ch.split(':').map(Number),k=skTree(c,gemSel).ch[skLocal(gemSel)][t][j].k;
    if(arcPrev===k&&arcPick(c,gemSel,t,j)){arcPrev=null;playSfx('click');refreshStats();done();}else{arcPrev=k;renderSkills();}}); // first tap reads, second takes
  on('[data-cut]',d=>{const a=d.cut;
    if(a==='open'){if(!c.uncut)return;gemCut='use';gemLv=uncutBest(c);}
    else if(a==='new')gemCut='?';
    else if(a==='close')gemCut=null;
    else if(a==='back')gemCut='?';
    else if(a==='yes'){const k=gemCut;if(cutGem(c,k,gemLv)){gemSel=gemIdOf(c,k);gemCut=null;gemSlot=null;playSfx('click');done();}return;}
    show();});
  on('[data-lv]',d=>{gemLv=+d.lv;show();});
  on('[data-lvup]',d=>{const id=+d.lvup;if(!levelGem(c,id,gemLv))return;const l=c.skills[id];gemSel=id;gemCut=null;gemSlot=null;playSfx('click');
    toast(`${skDef(c,id).name} is now level ${l}`,'Check its changes and support slots');done();});
  on('[data-filt]',d=>{gemFilter=d.filt;show();});
  on('[data-gemcut]',d=>{gemCut=d.gemcut;show();});
  on('.gempop',(d,b)=>b.onclick=e=>{if(e.target===b){gemCut=gemCut==='use'?null:'?';show();}});
  box.querySelectorAll('[data-find]').forEach(i=>{const k=i.dataset.find;i.oninput=()=>{gemFind[k]=i.value;gemFindApply(box,k);};gemFindApply(box,k);});
  on('[data-findx]',d=>{const k=d.findx;gemFind[k]='';box.querySelector(`[data-find="${k}"]`).value='';gemFindApply(box,k);});
  on('[data-rank]',d=>{arcSure=false;if(arcRank(c,d.rank)){refreshStats();done();}});
  on('[data-reset]',()=>{if(!arcSure){if(arcSpent(c)>0&&c.gold>=respecCost(c)){arcSure=true;renderSkills();}return;}arcSure=false;if(arcRespec(c))done();});}
