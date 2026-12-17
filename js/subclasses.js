'use strict';
// Subclasses ("paths"): at level SUB_LVL each hero picks one of their class's paths (v1.0.201: one per skill branch, plus the Core ones), for good (c.sub, saved).
// Each path also has two special skills only it can learn (classtrees.js, the Path skills tab).
// A path has four fixed perks that switch on at their level (SUB_PERK_LVLS). A perk with st/el/on is plain data (perkStats, perkDataMul): st adds stats, el = +% damage of an element, on = +% damage to enemies that burn/cold/shock/pois. Picked on the skill screen's Path tab,
// with a confirmation (it can't be undone). Perks are checked with hasPerk(key); their effects live where the
// system they change does (marked "subclasses.js" there). live:false = listed but not working yet ("coming soon").
// Classes differ in power on purpose, and so do paths: they are not tuned to be equal.
const SUB_LVL=20,SUB_PERK_LVLS=[20,28,36,44];
const hasPaths=c=>!!(c&&(SUBCLASSES[c.cls]||[]).length); // v1.0.124: a class without paths yet is never asked to choose
const SUBCLASSES={
  ashenmonk:[
    {k:'stillflame',name:'Still Flame',icon:'🔥',col:'#ff8a2a',t:'The big hit: charge it faster and make it count. Special skills: Falling Bell, Pyre Circle.',
     perks:[{k:'quickEmbers',t:'The blast comes on every 5th attack instead of every 6th'},{k:'greatToll',t:'The blast is 40% wider and deals 30% more damage'},
       {k:'flameEye',t:'Burning enemies take 25% more damage from you',on:{burn:25}},{k:'innerFire',t:'Each blast heals you for 6% of your Life'}]},
    {k:'smokewalker',name:'Smoke Walker',icon:'💨',col:'#a9b4bd',t:'The dance: in and out of the pack before anything can touch you. Special skills: Smoke Screen, Cinder Fan.',
     perks:[{k:'lightAsAsh',t:'+8% Evade and +6% Movement Speed',st:{evade:8,move:6}},{k:'smokeSteps',t:'Flicker Step strikes 3 more enemies and recharges 30% faster'},
       {k:'calmBody',t:'+10% Life and 8% less damage taken',st:{lifepct:10,dr:8}},{k:'smokeRush',t:'After Palm Strike or Flicker Step you deal 25% more damage for 3s'}]}
  ],
  duskblade:[
    {k:'nightknife',name:'Nightknife',icon:'🌒',col:'#9b6dff',t:'The knife in the dark: longer stealth, and kills that hide you again. Special skills: Heartpiercer, Eclipse.',
     perks:[{k:'longShadow',t:'You stay hidden 1s longer'},{k:'ghostStep',t:'After your stealth crit you deal 25% more damage for 3s'},
       {k:'coldBlood',t:'+8% crit chance and +30% critical damage',st:{crit:8,critd:30}},{k:'vanish',t:'If your stealth crit kills, you are hidden again'}]},
    {k:'snaremaster',name:'Snaremaster',icon:'🪤',col:'#d0a050',t:'The patient one: more traps, harder traps, and nothing left standing when they shut. Special skills: Powder Keg, Razor Field.',
     perks:[{k:'moreTraps',t:'You can have 2 more traps down at once'},{k:'bigTraps',t:'Your traps deal 40% more damage'},
       {k:'snareHide',t:'+10% Life and 8% less damage taken',st:{lifepct:10,dr:8}},{k:'quickTraps',t:'Your traps are armed the moment they land'}]}
  ],
  stormlancer:[
    {k:'skypiercer',name:'Skypiercer',icon:'🎯',col:'#9fd8ff',t:'The throw: farther, more often, and deadly the moment you land. Special skills: Javelin Fan, Thunderfall.',
     perks:[{k:'longThrow',t:'Lightning Throw flies 40% farther and its landing blast is 40% wider'},{k:'quickThrow',t:'Lightning Throw recharges 35% faster'},
       {k:'skyEye',t:'Shocked enemies take 25% more damage from you',on:{shock:25}},{k:'arrival',t:'After Lightning Throw you deal 25% more damage for 3s'}]},
    {k:'tempestknight',name:'Tempest Knight',icon:'⚡',col:'#ffe24a',t:'The melee: stay in the pack, and let the static do the work. Special skills: Arc Lance, Eye of the Storm.',
     perks:[{k:'stormVein',t:'+20% Lightning damage',el:{light:20}},{k:'overcharge',t:'Static goes off on every 4th hit instead of every 6th, and reaches 5 enemies'},
       {k:'stormMail',t:'+10% Life and 8% less damage taken',st:{lifepct:10,dr:8}},{k:'faraday',t:'Each time Static goes off you get a barrier of 6% of your Life'}]}
  ],
  gravecaller:[
    {k:'bonelord',name:'Bonelord',icon:'💀',col:'#e0d8c0',t:'The army: tougher skeletons, more dead getting up, and a horde that gets angry. Special skills: Bone Prison, Marrow Storm.',
     perks:[{k:'bigArmy',t:'Your skeletons have 40% more Life and deal 25% more damage'},{k:'moreDead',t:'1 in 3 monsters you kill gets back up, up to 6 at once'},
       {k:'marrowHide',t:'+10% Life and 8% less damage taken',st:{lifepct:10,dr:8}},{k:'deathless',t:'When one of your skeletons falls, the rest deal 30% more damage for 4s'}]},
    {k:'rotlord',name:'Rotlord',icon:'☠️',col:'#8ae05a',t:'The bodies: poison, blood and explosions, with far less need for an army. Special skills: Plague Pit, Bloat.',
     perks:[{k:'rotBlood',t:'+20% Poison and Blood damage',el:{pois:20,blood:20}},{k:'volatile',t:'Corpse Explosion blows up 2 more bodies and recharges 30% faster'},
       {k:'carrionEye',t:'Poisoned enemies take 25% more damage from you',on:{pois:25}},{k:'graveFeast',t:'Every enemy you kill heals 1.5% of your Life'}]}
  ],
  warden:[
    {k:'bulwark',name:'Bulwark',icon:'🛡️',col:'#9ab0ff',t:'Shield and stone: blocks that heal and stun, more armour, hard to kill.',
     perks:[{k:'blockHeal',t:'Blocking an attack heals 2% of your Life'},{k:'blockStun',t:'A block stuns the attacker for 1s (bosses briefly)'},
       {k:'ironHide',t:'+30% Armor and +30% thorns damage'},{k:'lastStand',t:'Below 30% Life you take 30% less damage'}]},
    {k:'reaver',name:'Reaver',icon:'🩸',col:'#e04040',t:'Two-handers, bleeding and crits: hits that keep hurting.',
     perks:[{k:'deepCuts',t:'Your bleeds deal 50% more damage'},{k:'heavyCrit',t:'+10% crit chance with a two-handed weapon'},
       {k:'killRush',t:'Each kill gives +4% attack speed for 4s, stacking up to 5 times'},{k:'bloodScent',t:'Bleeding enemies take 15% more damage from you'}]},
    {k:'emberlord',name:'Emberlord',icon:'🔥',col:'#ff8a2a',t:'Fire: a burning warlord who ignites and hits the burning harder. Special skills: Magma Slam, Ember Banner.',
     perks:[{k:'forgeHeart',t:'+20% Fire damage',el:{fire:20}},{k:'moltenHide',t:'+15% chance to Ignite and +10% Life',st:{igniteCh:15,lifepct:10}},
       {k:'cinderEye',t:'Burning enemies take 25% more damage from you',on:{burn:25}},{k:'wildfireLord',t:'+12% damage and +25% critical damage',st:{dmg:12,critd:25}}]},
    {k:'stormguard',name:'Stormguard',icon:'⚡',col:'#ffe24a',t:'Storm: fast strikes that shock, a warrior charged with lightning. Special skills: Storm Aura, Skybreaker.',
     perks:[{k:'thunderHeart',t:'+20% Lightning damage',el:{light:20}},{k:'staticSkin',t:'+25% chance to Shock',st:{shockCh:25}},
       {k:'stormEye',t:'Shocked enemies take 25% more damage from you',on:{shock:25}},{k:'galeFooted',t:'+10% Attack Speed and 6% less damage taken',st:{aspd:10,dr:6}}]},
    {k:'frostwarden',name:'Frostwarden',icon:'❄️',col:'#9fe4ff',t:'Frost: a cold, patient knight who blocks, freezes and shatters. Special skills: Frozen Bastion, Icebreaker.',
     perks:[{k:'winterHeart',t:'+20% Frost damage',el:{cold:20}},{k:'rimeShield',t:'+8% Block and +8% Life',st:{block:8,lifepct:8}},
       {k:'coldEye',t:'Chilled and Frozen enemies take 25% more damage from you',on:{cold:25}},{k:'glacialMight',t:'+10% damage and +25% critical damage',st:{dmg:10,critd:25}}]}
  ],
  arcanist:[
    {k:'stormcaller',name:'Stormcaller',icon:'🌩️',col:'#ffe24a',t:'Lightning: deeper Shocks and long chains. Special skills: Judgement, Tesla Coil.',
     perks:[{k:'highVoltage',t:'Shock stacks up to 5 times instead of 3'},{k:'stormSurge',t:'+20% Lightning damage',el:{light:20}},
       {k:'stormReach',t:'Chain Lightning bounces 2 more times'},{k:'stormSiphon',t:'Hitting a Shocked enemy restores 1 Mana'}]},
    {k:'pyreborn',name:'Pyreborn',icon:'🔥',col:'#ff8a2a',t:'Fire: everything burns, burns longer and bursts. Special skills: Inferno, Phoenix Burst.',
     perks:[{k:'kindling',t:'+15% chance to Ignite with your Fire damage'},{k:'longBurn',t:'Your burning ground lasts 50% longer'},
       {k:'emberHeart',t:'+20% Fire damage',el:{fire:20}},{k:'pyreBurst',t:'Enemies that die while burning explode for 30% of their Life to enemies nearby'}]},
    {k:'frostbinder',name:'Frostbinder',icon:'❄️',col:'#9fe4ff',t:'Frost: faster Freezes, shattering cold and an icy hide. Special skills: Absolute Zero, Glacier Prison.',
     perks:[{k:'quickFreeze',t:'3 cold hits Freeze instead of 4'},{k:'rimeHeart',t:'+20% Frost damage',el:{cold:20}},
       {k:'shatterer',t:'Chilled and Frozen enemies take 25% more damage from you',on:{cold:25}},{k:'iceBlood',t:'+10% Life and 8% less damage taken',st:{lifepct:10,dr:8}}]},
    {k:'plaguewitch',name:'Plague Witch',icon:'☠️',col:'#8ae05a',t:'Poison: deadlier venom and a body that shrugs off harm. Special skills: Pestilence, Rot Bloom.',
     perks:[{k:'venomBlood',t:'Your poison deals 30% more damage'},{k:'rotHeart',t:'+20% Poison damage',el:{pois:20}},
       {k:'festerEye',t:'Poisoned enemies take 20% more damage from you',on:{pois:20}},{k:'toxicSkin',t:'+20% chance to Poison and +3 Life regeneration',st:{poisonCh:20,regen:3}}]}
  ],
  ranger:[ // v1.0.131
    {k:'beastmaster',name:'Beastmaster',icon:'🐺',col:'#c8a070',t:'Wolf and hawk: stronger, tougher companions that hunt beside you.',
     perks:[{k:'packLeader',t:'Your wolf and hawk deal 40% more damage'},{k:'thickHide',t:'Your wolf has 60% more Life and heals three times as fast'},
       {k:'wildCall',t:'Call of the Wild and Hawk cost no Focus and recharge 30% faster'},{k:'alphaRoar',t:'When your wolf or hawk kills an enemy, you heal 5% of your Life'}]},
    {k:'sharpshooter',name:'Sharpshooter',icon:'🎯',col:'#9fd8a0',t:'Arrows and precision: crits, piercing and long shots.',
     perks:[{k:'eagleEye',t:'+10% crit chance'},{k:'longShot',t:'Arrows deal up to 30% more damage the farther they fly (full at 400 paces)'},
       {k:'pinpoint',t:'Your arrows pierce 1 more enemy'},{k:'headshot',t:'Every 6th arrow that hits is a Headshot: triple damage'}]},
    {k:'firebrand',name:'Firebrand',icon:'🔥',col:'#ff8a2a',t:'Fire: burning arrows that set everything alight. Special skills: Inferno Arrow, Rain of Fire.',
     perks:[{k:'brandHeart',t:'+20% Fire damage',el:{fire:20}},{k:'sparkTips',t:'+20% chance to Ignite and +5% crit chance',st:{igniteCh:20,crit:5}},
       {k:'cinderHunt',t:'Burning enemies take 25% more damage from you',on:{burn:25}},{k:'blazeShot',t:'+10% damage and +25% critical damage',st:{dmg:10,critd:25}}]},
    {k:'frosthunter',name:'Frost Hunter',icon:'❄️',col:'#9fe4ff',t:'Frost: slowing, freezing arrows from a nimble hunter. Special skills: Glacial Arrow, Frozen Field.',
     perks:[{k:'huntHeart',t:'+20% Frost damage',el:{cold:20}},{k:'lightFoot',t:'+8% Movement Speed and +6% Evade',st:{move:8,evade:6}},
       {k:'coldHunt',t:'Chilled and Frozen enemies take 25% more damage from you',on:{cold:25}},{k:'icyAim',t:'+8% crit chance and +20% critical damage',st:{crit:8,critd:20}}]},
    {k:'venomstalker',name:'Venom Stalker',icon:'☠️',col:'#8ae05a',t:'Poison: toxic arrows and clouds from a patient stalker. Special skills: Plague Arrow, Death Cloud.',
     perks:[{k:'stalkHeart',t:'+20% Poison damage',el:{pois:20}},{k:'deadlyTips',t:'+20% chance to Poison',st:{poisonCh:20}},
       {k:'rotHunt',t:'Poisoned enemies take 25% more damage from you',on:{pois:25}},{k:'ghostStep',t:'+6% Evade and +10% damage',st:{evade:6,dmg:10}}]},
    {k:'stormshot',name:'Stormshot',icon:'⚡',col:'#ffe24a',t:'Lightning: fast arrows that shock and pierce. Special skills: Thunderbolt, Storm Barrage.',
     perks:[{k:'boltHeart',t:'+20% Lightning damage',el:{light:20}},{k:'chargedTips',t:'+20% chance to Shock and +8% Attack Speed',st:{shockCh:20,aspd:8}},
       {k:'stormHunt',t:'Shocked enemies take 25% more damage from you',on:{shock:25}},{k:'skyAim',t:'+8% crit chance and +25% critical damage',st:{crit:8,critd:25}}]}
  ]
};
for(const cls in SUBCLASSES)for(const S of SUBCLASSES[cls])S.perks.forEach((P,i)=>{P.lvl=SUB_PERK_LVLS[i];if(P.live==null)P.live=true;});
function subOf(c){c=c||G.char;return c&&c.sub?(SUBCLASSES[c.cls]||[]).find(S=>S.k===c.sub)||null:null;}
// the hero's title: their path's name once chosen, else the class name (HUD, hero list, victory screen)
function titleOf(c){const S=subOf(c);return S?S.name:CLASSES[c.cls].name;}
// is perk k on for the current hero (their path has it and they are at its level)
function perkOn(c,k){const S=subOf(c);if(!S)return false;const P=S.perks.find(P=>P.k===k);return !!(P&&c.lvl>=P.lvl);}
function hasPerk(k){return perkOn(G.char,k);}
// keeps c.sub valid (a path of the hero's own class, or null)
function fixSub(c){if(!(SUBCLASSES[c.cls]||[]).some(S=>S.k===c.sub))c.sub=null;return c.sub;}
// choosing: the first tap asks, the second (pickSub(k,true)) makes it permanent
let subAsk=null;
function pickSub(k,sure){const c=G.char;if(!c||c.sub||c.lvl<SUB_LVL)return false;const S=(SUBCLASSES[c.cls]||[]).find(S=>S.k===k);if(!S)return false;
  if(!sure){subAsk=k;return false;}
  c.sub=k;subAsk=null;saveChar();playSfx('levelup');buzz('levelup');toast(`You are a ${S.name}`,S.t);return true;}
// the Path tab of the skill screen
// the path's two special skills (classtrees.js), by name
const pathSkHtml=(c,S)=>{const T=treeOf(c),ids=Object.keys(T.psk||{}).filter(id=>T.psk[id]===S.k);return ids.length?`<div class="perk"><b>Skills</b> ${ids.map(id=>pic(SKILLS[c.cls][id].art)+' '+SKILLS[c.cls][id].name).join(' · ')}</div>`:'';};
function pathHtml(c){const L=SUBCLASSES[c.cls]||[],mine=subOf(c);
  const perkRows=S=>S.perks.map(P=>{const on=mine===S&&c.lvl>=P.lvl;return `<div class="perk${on?' on':''}"><b>Lv ${P.lvl}</b> ${P.t}${P.live===false?' <i>(coming soon)</i>':''}</div>`;}).join('');
  const head=mine?`<div class="sub">You are a <b style="color:${mine.col}">${pic('path_'+mine.k)} ${mine.name}</b>. Your path is chosen for good.</div>`
    :c.lvl<SUB_LVL?`<div class="sub">At level ${SUB_LVL} you choose one of these paths <b>for good</b>. You are level ${c.lvl}.</div>`
    :`<div class="sub">Choose your path. <b>This can't be changed later.</b></div>`;
  return head+ascHtml(c)+`<div class="cols2">${L.map(S=>{const ask=subAsk===S.k&&!mine;
    const btn=mine?'':c.lvl<SUB_LVL?`<div class="btn sm dis">Level ${SUB_LVL}</div>`:ask?`<div class="pathask">Become a ${S.name} for good?<div class="btn sm" data-sure="${S.k}">Yes, choose ${S.name}</div><div class="btn sm" data-no="1">Not yet</div></div>`:`<div class="btn sm" data-sub="${S.k}">Choose ${S.name}</div>`;
    return `<div class="pathcard${mine===S?' mine':''}${mine&&mine!==S?' other':''}" style="border-color:${S.col}"><div class="pn" style="color:${S.col}">${pic('path_'+S.k)} ${S.name}</div><div class="pt">${S.t}</div>${perkRows(S)}${pathSkHtml(c,S)}${btn}</div>`;}).join('')}</div>`;}

// ---------- perk effects ----------
// Hooks: game.js dmgPlayer (Block Heal, Block Stun, Last Stand), items.js calcStats (Iron Hide, Heavy Crit: perkStats),
// game.js hitEnemy (Deep Cuts: bleedMul, Blood Scent), game.js killEnemy (Kill Rush), skills.js skillCd (Kill Rush).
const livePerks=c=>{const S=subOf(c);return S?S.perks.filter(P=>c.lvl>=P.lvl).concat(ascLive(c)):[];}; // pathtree.js: taken path nodes
function perkStats(c,s,eq){for(const P of livePerks(c)){if(P.pw)s.pw[P.pw]=true;if(P.st)for(const k in P.st){if(k==='lifepct')s.life*=1+P.st[k]/100;else{const q=spdKey(k,c.cls);s[q]=(s[q]||0)+P.st[k];}}} // plain stat perks (they run after the caps below, so cap again)
  s.dr=Math.min(s.dr,30);s.block=Math.min(s.block,50);s.evade=Math.min(s.evade,40);for(const k of ['igniteCh','shockCh','poisonCh'])s[k]=Math.min(s[k],AIL_CH_CAP);
  if(perkOn(c,'ironHide')){s.armor*=1.3;s.thorns*=1.3;}if(perkOn(c,'heavyCrit')&&is2h(eq.mainhand))s.crit+=10;
  if(perkOn(c,'kindling'))s.igniteCh=Math.min(AIL_CH_CAP,s.igniteCh+15);
  if(perkOn(c,'eagleEye'))s.crit+=10;if(perkOn(c,'pinpoint'))s.pierce=(s.pierce||0)+1;} // v1.0.131: Sharpshooter
function perkTakenMul(){const p=G.p;return (hasPerk('lastStand')&&p.hp<G.stats.life*0.3?0.7:1)*graveTakenMul();}
function perkBlock(src){const p=G.p;if(hasPerk('blockHeal'))healPlayer(G.stats.life*0.02,true);
  if(hasPerk('blockStun')&&src&&!src.dead&&src.hp!=null&&!(src.stunCd>0)){src.stun=Math.max(src.stun||0,src.type==='boss'?0.3:1);src.stunCd=1.5;floatText(src.x,src.y-src.r-20,'Stun','#ffd54a',false);}}
const bleedMul=()=>hasPerk('deepCuts')?1.5:1;
function perkHitMul(e){return e.bleedT>0&&hasPerk('bloodScent')?1.15:1;}
function perkKill(){if(!hasPerk('killRush'))return;const p=G.p;p.rushN=Math.min(5,(p.rushT>0?p.rushN||0:0)+1);p.rushT=4;}
function perkTick(p,dt){if(p.rushT>0){p.rushT-=dt;if(p.rushT<=0)p.rushN=0;}}
const rushMul=()=>{const p=G.p;return p&&p.rushT>0?1+0.04*(p.rushN||0):1;};
// Arcanist. Hooks: ailments.js (High Voltage: shockMax, Quick Freeze: freezeAt, Venom Blood: poisonMul), skills.js
// (Storm Reach: Chain Lightning bounces, Frost Nova cooldown), game.js (Storm Siphon in hitEnemy, Long Burn in the
// burning ground timer, Pyre Burst in killEnemy), perkStats (Kindling).
const shockMax=()=>(hasPerk('highVoltage')?5:SHOCK_MAX)+(focusOn('light',2)?1:0),freezeAt=()=>(hasPerk('quickFreeze')?3:CHILL_FREEZE)-(focusOn('cold',1)?1:0),poisonMul=()=>hasPerk('venomBlood')?1.3:1;
const burnTimeMul=()=>hasPerk('longBurn')?1/1.5:1; // your burning ground runs down this much slower
function perkHitAfter(e,opts){if(e.shockT>0&&!opts.dot&&!opts.haz&&hasPerk('stormSiphon'))gainRes(1);}
// Pyre Burst: an enemy that dies burning explodes for 30% of its Life (half to bosses); burning ones it kills explode too
function pyreBurst(e){if(!(e.burnT>0)||!hasPerk('pyreBurst'))return;const R=90,dmg=e.maxHp*0.3;fxExplosion(e.x,e.y,R);
  for(const o of G.enemies){if(o===e||o.dead||o.hidden||Math.hypot(o.x-e.x,o.y-e.y)>R+o.r)continue;const d=Math.max(1,Math.round(dmg*(o.type==='boss'?0.5:1)*(1-(o.dr||0))));
    o.hp-=d;o.flash=0.1;floatText(o.x+rand(-8,8),o.y-o.r-6,d,'#ff9a4a',false);if(o.type==='boss')bossGate(o);if(o.hp<=0&&!o.dead)killEnemy(o);}}
// Ranger (v1.0.131). Hooks: ranger.js (Pack Leader: petMul, Thick Hide in callWolf/petTick, Alpha Roar: petKill),
// skills.js skillCd + skillmods.js modCost (Wild Call), game.js projectiles (Long Shot, Headshot: arrowMul), perkStats.
const petMul=()=>(hasPerk('packLeader')?1.4:1)*(1+(G.stats&&G.stats.petdmg||0)/100)*(hasPw('wildHunt')?1.6:1); // passives.js: Hunting Pack; uniques.js: Wild Hunt set
function petKill(e){if(e.dead&&hasPerk('alphaRoar'))healPlayer(G.stats.life*0.05,true);}
// an arrow q hitting: Long Shot by how far it flew, Headshot on every 6th arrow hit
function arrowMul(q,e){if(!q.arrow)return 1;let m=1;if(hasPw('setSilent')&&e.hp>=e.maxHp)m*=2;if(hasPw('heartseek')&&e.hp>e.maxHp*0.9)m*=1.4; /* uniques.js: Heartseeker */
  if(hasPerk('longShot')&&q.sx!=null)m*=1+0.3*Math.min(1,Math.hypot(q.x-q.sx,q.y-q.sy)/400);
  if(hasPerk('headshot')){const p=G.p;p.hsN=(p.hsN||0)+1;if(p.hsN>=6){p.hsN=0;m*=3;floatText(e.x,e.y-e.r-26,'Headshot!','#ffd36b',true);}}
  return m;}

// +% damage from data perks for a hit of element el on enemy e (arctree.js arcHitMul)
function perkDataMul(c,e,el){let m=G.p&&G.p.arriveT>G.time&&(hasPerk('arrival')||hasPerk('smokeRush')||hasPerk('ghostStep'))?1.25:1;for(const P of livePerks(c)){if(P.el&&P.el[el])m*=1+P.el[el]/100;const o=P.on;if(!o)continue;
  if(o.burn&&e.burnT>0)m*=1+o.burn/100;if(o.cold&&(e.frozen>0||e.chillT>0))m*=1+o.cold/100;if(o.shock&&e.shockT>0)m*=1+o.shock/100;if(o.pois&&e.pois&&e.pois.length)m*=1+o.pois/100;}return m;}
