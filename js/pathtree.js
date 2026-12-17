'use strict';
// Path slots (PoE2's ascendancy): once a path is picked (subclasses.js), its own tree of 12 special nodes opens, with
// ASC_PER points at each perk level. Three branches of 4, taken in order; the last node of a branch grants a power
// (hasPw: mostly unique powers and traits that already exist). Taken nodes: c.asc = ['branch_step', ...].
// A node has the shape of a path perk (st / el / on) plus pw, so perkStats and perkDataMul apply it.
const ASC_PER=2;
// Per path: element of its damage node ('' = plain damage), the ailment its third branch preys on, that ailment's
// chance stat, and the three powers [branch name, power].
const ASC_PATHS={
  bulwark:['','','',['Riposte','counter'],['Wrath','kingsWrath'],['The Door','doorCharge']],
  reaver:['blood','','',['Open Wounds','cleaveBleed'],['Bloodrage','bloodrage'],['Red Hooks','bleedHook']],
  emberlord:['fire','burn','igniteCh',['Cinders','cinderCleave'],['Burning Aura','burnAura'],['Falling Fire','leapFire']],
  stormguard:['light','shock','shockCh',['Stormbeat','stormbeat'],['Live Wire','liveWire'],['Aftershock','aftershock']],
  frostwarden:['cold','cold','',['Cold Bite','coldBite'],['Rime Skin','rimeSkin'],['Frostbite','frostbite']],
  stormcaller:['light','shock','shockCh',['Long Chains','stormweave'],['Last Jump','chainBlast'],['Static Charge','staticCharge']],
  pyreborn:['fire','burn','igniteCh',['Wildfire','ascSpread'],['Walking Pyre','fireTrail'],['Meteor Shower','meteorShower']],
  frostbinder:['cold','cold','',['Shatter','shatter'],['Snowstorm','snowstorm'],['Ice Spikes','novaSpikes']],
  plaguewitch:['pois','pois','poisonCh',['Brood','broodBite'],['Rot Cloud','rotBurst'],['Bursting Plague','setPlague']],
  beastmaster:['','','',['Second Wolf','secondWolf'],['Pack Bond','packBond'],['Wild Hunt','wildHunt']],
  sharpshooter:['','','',['Ricochet','ricochet'],['Stillness','uqStill'],['Heartseeker','heartseek']],
  firebrand:['fire','burn','igniteCh',['Burning Hits','ignite'],['Hot Coals','coalBurst'],['Kindling','kindling']],
  frosthunter:['cold','cold','',['Cold Bite','coldBite'],['Frostbite','frostbite'],['Marked Prey','arrowMark']],
  venomstalker:['pois','pois','poisonCh',['Venom','broodBite'],['Rot Cloud','rotBurst'],['Miasma','miasma']],
  stormshot:['light','shock','shockCh',['Thunder Shot','thunderShot'],['Storm Step','stormStep'],['Stormbeat','stormbeat']],
  bonelord:['','','',['Bone Bombs','graveBoom'],['Bone Shroud','graveShroud'],['One More','graveExtra']],
  rotlord:['pois','pois','poisonCh',['Bursting Plague','setPlague'],['Rot Cloud','rotBurst'],['Harvest','graveHarvest']],
  skypiercer:['light','shock','shockCh',['Third Throw','ascThird'],['Lightning Field','ascField'],['Three Spears','setSkyborn']],
  tempestknight:['light','shock','shockCh',['Forked Static','lanceFork'],['Needle Spark','needleSpark'],['Living Storm','setLiving']],
  nightknife:['','','',['Long Night','duskLong'],['Second Silence','duskKill'],['The Quiet House','setQuiet']],
  snaremaster:['','','',["Tinker's Hands",'duskTraps'],['Nightskin','duskWard'],['Snare Pull','snarePull']],
  stillflame:['fire','burn','igniteCh',['Short Fuse','monkMind'],['Burning Knot','monkKnot'],['Last Bell','setLastBell']],
  smokewalker:['fire','burn','igniteCh',['Light Feet','monkFeet'],['Coal Walk','coalWalk'],['Shadow Steps','setSteps']]
};
// powers that only exist here; where they act: game.js killEnemy (ascSpread), stormlancer.js Lightning Throw (the other two)
const ASC_PW={ascSpread:'An enemy that dies while burning sets the enemies around it on fire',
  ascThird:'Every third Lightning Throw has no cooldown',ascField:'Where Lightning Throw lands, a lightning field strikes enemies for 3s'};
const ASC_EL={fire:'Fire',cold:'Frost',light:'Lightning',pois:'Poison',blood:'Blood'},ASC_ON={burn:'Burning',cold:'Chilled and Frozen',shock:'Shocked',pois:'Poisoned'};
const ASC_BR={};
for(const k in ASC_PATHS){const [el,on,ch,a,b,c]=ASC_PATHS[k],pets=k==='bonelord'||k==='beastmaster';
  const cap=([name,pw])=>({name,pw,t:ASC_PW[pw]||''});
  ASC_BR[k]=[
    [pets?{st:{petdmg:10}}:{st:{dmg:4}},el?{el:{[el]:15}}:pets?{st:{petdmg:20}}:{st:{dmg:10}},{st:{crit:3}},cap(a)],
    [{st:{lifepct:4}},{st:{lifepct:5,dr:5}},{st:{regen:3}},cap(b)],
    [ch?{st:{[ch]:8}}:{st:{move:3}},on?{on:{[on]:15}}:{st:{critd:25}},{st:{evade:3}},cap(c)]];}
const ASC_STAT={petdmg:'+{v}% minion damage',dr:'{v}% less damage taken',lifepct:'+{v}% Life'};
function ascText(P,cls){
  if(P.pw){const T=P.t||(UPOW[P.pw]||TRAITS[P.pw]||{}).t||P.pw,d=TRAITS[P.pw]&&TRAITS[P.pw].d;return T+(typeof d==='string'?` (${d})`:'');}
  if(P.el)return Object.keys(P.el).map(e=>`+${P.el[e]}% ${ASC_EL[e]} damage`).join(', ');
  if(P.on)return Object.keys(P.on).map(e=>`${ASC_ON[e]} enemies take ${P.on[e]}% more damage from you`).join(', ');
  return Object.keys(P.st).map(s=>ASC_STAT[s]?ASC_STAT[s].replace('{v}',P.st[s]):pasStatText([s,P.st[s]],cls)).join(', ');}
const ascAt=(c,id)=>{const B=c&&c.sub&&ASC_BR[c.sub],m=/^([0-2])_([0-3])$/.exec(id);return B&&m?B[+m[1]][+m[2]]:null;};
const ascEarned=c=>c.sub?trialPts(c):0; // trials.js: half from levels, half from Ember Trials
const ascFree=c=>Math.max(0,ascEarned(c)-(c.asc||[]).length);
const ascLive=c=>(c.asc||[]).map(id=>ascAt(c,id)).filter(Boolean);
function fixAsc(c){const out=[],a=Array.isArray(c.asc)?c.asc:[];
  for(let b=0;b<3;b++)for(let i=0;i<4;i++){const id=b+'_'+i;if(!a.includes(id)||!ascAt(c,id)||out.length>=ascEarned(c))break;out.push(id);}
  c.asc=out;}
const ascPrev=id=>id[2]==='0'?null:id[0]+'_'+(id[2]-1),ascNext=id=>id[0]+'_'+(+id[2]+1);
function ascWhyNot(c,id){if(!ascAt(c,id))return 'Choose a path first';const a=c.asc||[];if(a.includes(id))return 'Taken';
  if(ascPrev(id)&&!a.includes(ascPrev(id)))return 'Take the node above it first';
  return ascFree(c)?'':'No path points left. You get 1 at levels '+SUB_PERK_LVLS.join(', ')+' and 1 for each Ember Trial you beat (act bosses drop the keys)';}
function ascTake(c,id){if(ascWhyNot(c,id))return false;(c.asc||(c.asc=[])).push(id);if(G.char===c){refreshStats();saveChar();}return true;}
function ascRefundWhyNot(c,id){const a=c.asc||[];if(!a.includes(id))return 'Not taken';if(a.includes(ascNext(id)))return 'Take back the nodes below it first';
  return (c.gold||0)<pasRefundCost(c)?`Needs ${pasRefundCost(c)} gold`:'';}
function ascRefund(c,id){if(ascRefundWhyNot(c,id))return false;c.gold-=pasRefundCost(c);c.asc=c.asc.filter(x=>x!==id);if(G.char===c){refreshStats();saveChar();}return true;}
function ascSpread(e){if(!(e.burnT>0)||!hasPw('ascSpread'))return;
  for(const o of G.enemies)if(o!==e&&!o.dead&&!o.hidden&&Math.hypot(o.x-e.x,o.y-e.y)<120+o.r)igniteHit(o,(e.burnDps||0)/IGNITE_DPS);}
// ---------- on the Path tab ----------
let ascSel=null;
function ascHtml(c){const S=subOf(c);if(!S)return '';const a=c.asc||[],B=ASC_BR[S.k];
  let h=`<div class="pathcard mine asc" style="border-color:${S.col}"><div class="pn" style="color:${S.col}">${S.name} nodes <span class="fdim">${ascFree(c)} of ${ascEarned(c)} points to spend</span></div><div class="asccols">`;
  h+=B.map((L,b)=>'<div>'+L.map((P,i)=>{const id=b+'_'+i,has=a.includes(id);
    return `<div class="ascn${P.pw?' cap':''}${has?' on':ascWhyNot(c,id)?' lk':''}${ascSel===id?' sel':''}" data-asc="${id}">${P.pw?`<b>${P.name}</b><br>`:''}${esc(ascText(P,c.cls))}</div>`;}).join('')+'</div>').join('');
  h+='</div>';
  if(ascSel&&ascAt(c,ascSel)){const has=a.includes(ascSel),no=has?ascRefundWhyNot(c,ascSel):ascWhyNot(c,ascSel);
    h+=no?`<div class="fdim">${has?'Take back: ':''}${esc(no)}</div>`:`<div class="btn sm" data-ascdo="1">${has?`Take back (${pasRefundCost(c)} gold)`:'Take (1 point)'}</div>`;}
  return h+'</div>';}
function ascBind(c,box){box.querySelectorAll('[data-asc]').forEach(b=>b.onclick=()=>{ascSel=b.dataset.asc;renderSkills();});
  box.querySelectorAll('[data-ascdo]').forEach(b=>b.onclick=()=>{if((c.asc||[]).includes(ascSel)?ascRefund(c,ascSel):ascTake(c,ascSel))playSfx('levelup');renderSkills();});}
