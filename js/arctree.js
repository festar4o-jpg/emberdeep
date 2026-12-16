'use strict';
// Skill trees (v1.0.183). The engine for every class, and the Arcanist's own tree. The Warden's and the Ranger's
// trees are in classtrees.js. Any learned skill can sit on any of the 5 buttons. SKILLS[cls] is indexed by skill id;
// ids 0-4 are each class's old first five, so uniques and "+to skill" / "+% damage with skill" stats follow the skill
// to any button (for the Warden and Ranger, ids 5-9 are the old second skills). G.sk and rk(id) mean a skill id;
// p.cd[b] and the HUD are per button (skillId(c, b)).
// Hero data: c.skills (ranks by id), c.bar (5 ids or null), c.sm {id: [change picked in each tier, or null]}.
// A rank and a change each cost 1 skill point. One change per tier; swapping inside a bought tier is free.
const CH_RANK=[1,3,6]; // ranks that open change tiers I, II, III
const BRANCHES={core:{name:'Arcane',icon:'✴️',col:'#c48bff',ids:[0,9]},
  fire:{name:'Fire',icon:'🔥',col:'#ff8a2a',ids:[1,6,10,4,11]},
  cold:{name:'Frost',icon:'❄️',col:'#9fe4ff',ids:[5,2,7,12,13]},
  light:{name:'Lightning',icon:'⚡',col:'#ffe24a',ids:[3,15,14,8,16]},
  pois:{name:'Poison',icon:'☠️',col:'#8ae05a',ids:[17,18,20,19,21]}};
// A skill's place in its branch: [hero level, points already in that branch]
const BR_REQ=[[1,0],[4,1],[8,4],[12,8],[18,12]];
// each class's tree: branches, element of each skill id, changes, element conversions, basic attacks (Attack / Cast Speed)
const TREES={};
function addTree(cls,T){T.req=Object.assign({},T.coreReq);for(const k in T.br)if(k!=='core')T.br[k].ids.forEach((id,n)=>{T.req[id]=BR_REQ[n];});TREES[cls]=T;return T;}
const ARC_ELEM=['arcane','fire','cold','light','fire','cold','fire','cold','light','arcane','fire','fire','cold','cold','light','light','light','pois','pois','pois','pois','pois'];
// Changes that turn a skill (or a part of it) into another element
const ARC_CONV={boltVenom:[0,'pois'],boltFire:[0,'fire'],boltFrost:[0,'cold'],boltSpark:[0,'light'],fbFrost:[1,'cold'],comet:[4,'cold'],chFire:[3,'fire'],bzStorm:[13,'light'],stFrost:[15,'cold'],sfFire:[16,'fire']};
const treeOf=c=>TREES[c.cls];
const skillId=(c,b)=>c.bar?c.bar[b]:null;
const isBasic=(c,id)=>treeOf(c).basic.includes(id);
const NO_SKILL={name:'Empty',icon:'＋',cd:0,cost:0,soon:true,desc:()=>'No skill on this button. Open ✨ to put one here.'};
const arcHas=(c,k)=>{const sm=c.sm;if(sm)for(const id in sm)if(sm[id].includes(k))return true;return false;};
function arcElem(id){const c=G.char,T=treeOf(c);for(const k of (c.sm&&c.sm[id])||[]){const v=k&&T.conv[k];if(v&&v[0]===id)return v[1];}return T.elem[id]||null;}

// ---------- changes: three tiers each, one pick per tier ----------
const ARC_C=(k,name,t)=>({k,name,t});
const ARC_CH={
  0:[[ARC_C('pierce','Pierce','Passes through 2 enemies'),ARC_C('siphon','Siphon','Each hit heals you for 1% of your Life')],
     [ARC_C('overcharge','Overcharge','Every 4th bolt deals triple damage'),ARC_C('boltTwin','Twin Bolt','Two bolts side by side, 60% damage each')],
     [ARC_C('boltFire','Flame Bolt','Becomes Fire: can Ignite and gets your Fire bonuses'),ARC_C('boltFrost','Frost Bolt','Becomes Frost: Chills, then Freezes'),ARC_C('boltSpark','Spark Bolt','Becomes Lightning: can Shock'),ARC_C('boltVenom','Toxic Bolt','Becomes Poison: can Poison')]],
  1:[[ARC_C('ignite','Ignite','Fireball always sets enemies burning'),ARC_C('rapid','Rapid Fire','Flies 40% faster and costs half the Mana, 20% less damage')],
     [ARC_C('bigbang','Big Bang','Bigger and slower, 60% wider blast, 25% more damage'),ARC_C('fbTriple','Scatter','3 fireballs in a fan, 55% damage each')],
     [ARC_C('fbTrail','Scorched Earth','Each blast leaves burning ground for 3s'),ARC_C('fbFrost','Frostfire','Becomes Frost: an ice ball that Chills and Freezes')]],
  2:[[ARC_C('deepfreeze','Deep Freeze','The nova is 20% wider and freezes 50% longer (2.5s at most)'),ARC_C('coldsnap','Cold Snap','Half the cooldown, but slows to half speed instead of freezing')],
     [ARC_C('icearmour','Ice Armour','Take 30% less damage for 4s after casting'),ARC_C('nvDouble','Second Wave','A second nova follows 0.8s later for 60% damage')],
     [ARC_C('nvAim','Distant Winter','Cast on your target instead of around you'),ARC_C('nvShatter','Shatterpoint','Hits already Frozen enemies for 3x damage')]],
  3:[[ARC_C('fork','Fork','Starts as two bolts at different enemies, 75% damage each'),ARC_C('static','Static','Always Shocks, 2 stacks a hit')],
     [ARC_C('overload','Overload','Each bounce deals 15% more than the last'),ARC_C('chReturn','Return Current','Each enemy hit gives back 3 Mana')],
     [ARC_C('chFire','Searing Arc','Becomes Fire: can Ignite'),ARC_C('chGround','Charged Ground','The first 3 enemies hit leave crackling ground for 2s')]],
  4:[[ARC_C('swiftfall','Swift Fall','Lands almost at once, 20% less damage'),ARC_C('moltencore','Molten Core','Burning ground lasts 6s and covers 50% more')],
     [ARC_C('mtTwin','Twin Meteors','Two meteors side by side, 65% damage each'),ARC_C('mtPull','Gravity Well','Drags enemies to the target before it lands')],
     [ARC_C('comet','Comet','Becomes Frost: freezes, but leaves no burning ground'),ARC_C('mtRain','Cinder Rain','On impact, 6 small fireballs fly outward')]],
  5:[[ARC_C('shardFive','Shard Spray','5 shards instead of 3, each 20% weaker'),ARC_C('shPierce','Needle Ice','Shards pierce 3 more enemies')],
     [ARC_C('shardFrost','Frostbite','Chills twice as hard, so enemies Freeze sooner'),ARC_C('shardSplit','Shatter','Hitting a Chilled enemy bursts for half damage around it')],
     [ARC_C('shHome','Seeking Ice','Shards curve toward enemies'),ARC_C('shRing','Ice Halo','Every 5th cast also throws a ring of 12 shards')]],
  6:[[ARC_C('wallLong','Inferno','8 patches instead of 5'),ARC_C('wallRing','Ring of Fire','A ring around you instead of a line')],
     [ARC_C('wallHot','Searing','Burns for 40% more'),ARC_C('wallCling','Clinging Flames','Sets enemies inside burning: it keeps hurting after they leave')],
     [ARC_C('wallMove','Marching Flames','The wall rolls slowly forward'),ARC_C('wallBlast','Final Flare','Each patch explodes when it burns out')]],
  7:[[ARC_C('barBig','Glacial Wall','The shield is 50% bigger'),ARC_C('barMana','Arcane Ward','While shielded you regain 4% of your Mana a second')],
     [ARC_C('barNova','Frost Burst','The burst Freezes and hits 50% harder'),ARC_C('barSpikes','Ice Thorns','While shielded, fires an ice shard at a nearby enemy twice a second')],
     [ARC_C('barHeal','Meltwater','When it ends you heal 15% of your Life'),ARC_C('barStorm','Storm Shell','While shielded, lightning zaps 2 nearby enemies every second')]],
  8:[[ARC_C('orbFast','Ball Lightning','Twice as fast, zaps 5 at a time, lasts 3s'),ARC_C('orbStill','Tempest Anchor','Stays where you aim it and zaps 50% more often')],
     [ARC_C('orbNova','Overcharged','Ends with a lightning burst'),ARC_C('orbPull','Magnet Core','Drags nearby enemies toward the orb')],
     [ARC_C('orbOrbit','Satellite','The orb circles you instead of drifting away'),ARC_C('orbTwin','Twin Orbs','Two orbs, 65% damage each')]],
  9:[[ARC_C('holeBig','Event Horizon','Pulls from 40% farther and lasts 1s longer'),ARC_C('holeQuick','Singularity','Lasts 1s, collapses for 60% more')],
     [ARC_C('holeFire','Nova Star','The collapse leaves Fire ground for 3s'),ARC_C('holeMana','Devourer','Each crush gives 2 Mana per enemy near it')],
     [ARC_C('holeFrost','Absolute Zero','The collapse is Frost and Freezes'),ARC_C('holeStorm','Storm Eye','While open, Lightning arcs to 3 enemies each crush')]],
  10:[[ARC_C('fwWide','Wildfire','Wider and 30% longer'),ARC_C('fwRing','Fire Ring','A full circle around you, slightly shorter')],
     [ARC_C('fwEcho','Afterburn','A second wave follows for 60% damage'),ARC_C('fwPush','Heat Blast','Throws enemies back and staggers them')],
     [ARC_C('fwGround','Lingering Heat','Leaves burning ground behind'),ARC_C('fwKindle','Fan the Flames','Double damage to enemies already burning')]],
  11:[[ARC_C('cbSpread','Spreading Fire','Each explosion sets the enemies around it burning'),ARC_C('cbBig','Bigger Blast','Explosions are 60% wider')],
     [ARC_C('cbMana','Fuel','Each detonated enemy gives back 8 Mana'),ARC_C('cbHeal','Cauterise','Each detonated enemy heals 3% of your Life')],
     [ARC_C('cbKeep','Unquenched','Detonated enemies keep burning'),ARC_C('cbCharge','Pyromania','Each detonated enemy gives +5% damage for 6s (up to +40%)')]],
  12:[[ARC_C('gsPierce','Lance','Passes through every enemy in a line'),ARC_C('gsBurst','Burst Ice','Explodes in an area')],
     [ARC_C('gsFreeze','Hard Frost','Always Freezes what it hits'),ARC_C('gsExec','Ice Breaker','Double damage to Frozen enemies')],
     [ARC_C('gsTriple','Trident','3 spikes in a fan, 55% damage each'),ARC_C('gsSplinter','Splinters','Breaks into 6 piercing shards on a hit')]],
  13:[[ARC_C('bzWide','Whiteout','40% wider'),ARC_C('bzFollow','Eye of Winter','The storm follows you')],
     [ARC_C('bzLong','Endless Winter','Lasts 2.5s longer'),ARC_C('bzHail','Hail','Big hailstones strike an enemy inside for triple damage')],
     [ARC_C('bzFreeze','Bitter Cold','Chills twice as fast'),ARC_C('bzStorm','Thunderstorm','Becomes Lightning: can Shock')]],
  14:[[ARC_C('tsWide','Wide Strike','50% wider'),ARC_C('tsStun','Thunderclap','Stuns for 1s')],
     [ARC_C('tsDouble','Strikes Twice','A second bolt hits the same spot'),ARC_C('tsHunter','Storm Hunter','Double damage to Shocked enemies')],
     [ARC_C('tsStorm','Storm Call','3 more bolts hit nearby spots for 40%'),ARC_C('tsRefund','Recharge','Each kill takes 1s off the cooldown')]],
  15:[[ARC_C('stFar','Long Step','Step 50% farther'),ARC_C('stQuick','Quickstep','35% shorter cooldown')],
     [ARC_C('stTrail','Live Wire','Everything along your path is hit'),ARC_C('stShield','Static Guard','Arrive with a 15% Life shield for 3s')],
     [ARC_C('stOrb','Afterimage','Leaves a small Storm Orb where you left'),ARC_C('stFrost','Frost Step','Becomes Frost: both blasts Freeze')]],
  16:[[ARC_C('sfWide','Wide Field','40% wider'),ARC_C('sfLong','Lasting Charge','Lasts 3s longer')],
     [ARC_C('sfMana','Conductor','Each zap that hits gives 1 Mana'),ARC_C('sfWard','Grounding','Take 20% less damage while it lasts')],
     [ARC_C('sfNova','Discharge','Ends in a burst for 6 zaps of damage'),ARC_C('sfFire','Corona','Becomes Fire: a halo of flame that can Ignite')]],
  17:[[ARC_C('vdFan','Needle Fan','3 darts in a fan, 55% damage each'),ARC_C('vdPierce','Long Needle','Passes through 3 more enemies')],
     [ARC_C('vdSure','Virulent','Always Poisons'),ARC_C('vdBurst','Spore Dart','Bursts, hitting everything close by')],
     [ARC_C('vdDrain','Drain','Hitting a Poisoned enemy heals 0.6% of your Life and gives 2 Mana'),ARC_C('vdJump','Leaping Fang','Jumps on to a second enemy for 60% damage')]],
  18:[[ARC_C('tcWide','Spreading Fumes','40% wider'),ARC_C('tcDrift','Hungry Cloud','Creeps toward the nearest enemy')],
     [ARC_C('tcThick','Choking Gas','Enemies inside are slowed by 35%'),ARC_C('tcLong','Lingering Gas','Lasts 3s longer')],
     [ARC_C('tcBoom','Gas Blast','Ends in a burst for 5 ticks of damage'),ARC_C('tcShroud','Venom Shroud','The cloud surrounds you and follows you')]],
  19:[[ARC_C('hxWide','Wide Hex','50% wider'),ARC_C('hxDeep','Deep Hex','Hexed enemies take 30% more damage instead of 15%')],
     [ARC_C('hxSpread','Epidemic','When a Hexed enemy dies, the Hex jumps to 3 enemies nearby'),ARC_C('hxBurst','Carrion Burst','Hexed enemies burst into poison when they die')],
     [ARC_C('hxSlow','Withering','Hexed enemies move 30% slower'),ARC_C('hxFeast','Soul Rot','A Hexed enemy that dies gives 10 Mana and 3% Life')]],
  20:[[ARC_C('swMany','Brood','8 serpents instead of 5, each 25% weaker'),ARC_C('swBig','King Cobras','3 big serpents, 80% more damage each')],
     [ARC_C('swPierce','Slithering','Serpents pass through 2 enemies'),ARC_C('swFeed','Feeding Frenzy','Each bite heals 1% of your Life')],
     [ARC_C('swPool','Venom Pools','Each bite leaves a poison pool for 2s'),ARC_C('swWave','Second Brood','A second swarm follows for 60% damage')]],
  21:[[ARC_C('rpSpread','Splatter','Each burst Poisons the enemies around it'),ARC_C('rpBig','Wide Rupture','Bursts are 60% wider')],
     [ARC_C('rpMana','Harvest','Each ruptured enemy gives back 8 Mana'),ARC_C('rpHeal','Transfusion','Each ruptured enemy heals 3% of your Life')],
     [ARC_C('rpKeep','Festering','Ruptured enemies stay Poisoned'),ARC_C('rpCloud','Aftergas','Each burst leaves a poison pool for 3s')]]};

addTree('arcanist',{br:BRANCHES,elem:ARC_ELEM,conv:ARC_CONV,ch:ARC_CH,basic:[0,5,17],coreReq:{0:[1,0],9:[18,0]}});

// ---------- helpers ----------
const wmul=(a,b,r)=>a+b*(r-1);
function arcRing(x,y,r,col){r*=supArea(G.sk);G.fx.push({type:'ring',x,y,r0:10,r1:r,t:0,max:0.35,col});}
// (later(t, fn), a delayed hit that keeps its skill: monsters.js)
// A ticking part of a skill (G.skz, run by skillalts.js skzTick with G.sk set back to the skill)
function arcZone(t,fn){const z={k:'fn',t,fn,sk:G.sk};G.skz.push(z);return z;}
function ground(x,y,r,t,mult,o){G.hazards.push(Object.assign({sk:G.sk,x,y,r,t,tick:0,mult},o));}
function zap(x,y,e,m,el){hitEnemy(e,m,el?{el}:{});G.fx.push({type:'bolt',pts:[{x,y},{x:e.x,y:e.y}],t:0,max:0.15});}
function zapNear(x,y,R,n,m,el){const hit=new Set();for(let k=0;k<n;k++){const e=nearest(x,y,R,hit);if(!e)break;hit.add(e);zap(x,y,e,m,el);}return hit.size;}
// p3: a point dist along angle a from the hero (for shoot)
const along=(a,d=100)=>({x:G.p.x+Math.cos(a)*d,y:G.p.y+Math.sin(a)*d});
const ELEM_COL={phys:'#d8d0c0',blood:'#e04848',pois:'#8ae05a',arcane:'#c48bff',fire:'#ff8a2a',cold:'#bfe8ff',light:'#ffe24a'};
function placeOrb(r,o){G.skz.push(Object.assign({k:'orb',t:4,zap:0,every:1/3,n:3,m:wmul(0.45,0.06,r),sk:G.sk},o));}

// Combustion (fire) and Rupture (poison): every enemy near you that carries the effect bursts, paying out 1.5x what was left of it
function detonate(o){const p=G.p,found=G.enemies.filter(e=>!e.dead&&!e.hidden&&o.has(e)&&dist(e,p)<440);
  if(!found.length){p.res+=o.cost;if(G.btn!=null)p.cd[G.btn]=0.3;floatText(p.x,p.y-p.r-20,o.none,o.col,false);return;}
  let n=0;for(const e of found.slice(0,14)){const extra=e.dead?0:o.left(e)*1.5,x=e.x,y=e.y;o.clear(e);n++;
    if(extra>0&&!e.dead&&!(e.transT>0||e.shieldT>0||e.introT>0||e.spawnT>0)){e.hp-=dmgTo(e,Math.max(1,Math.round(extra)),false,{});bossGate(e);if(e.hp<=0)killEnemy(e);}
    for(const v of G.enemies){if(v.dead||v.hidden||Math.hypot(v.x-x,v.y-y)>=o.R+v.r)continue;hitEnemy(v,o.m,{splashed:v!==e});if(o.spread&&v!==e&&!v.dead)o.spread(v,o.m);}
    fxExplosion(x,y,o.R,o.col);if(o.at)o.at(x,y);}
  o.done(n);G.shake=Math.max(G.shake,9);}
function poisonPool(x,y,t,mult){ground(x,y,45,t,mult,{rot:true,el:'pois'});}
// Plague Hex on one enemy; what it does when they die is arcKill
function hexOn(e,o){e.hex=Object.assign({until:G.time+6,sk:G.sk},o);}
const hexed=e=>!!(e.hex&&e.hex.until>G.time);

// ---------- the 22 skills ----------
SKILLS.arcanist=[
  // 0
  {name:'Arcane Bolt',icon:'✴️',cd:0.45,cost:0,
    desc:r=>`Fire a bolt for ${pct(wmul(0.95,0.12,r))} weapon damage. Each hit restores 2 Mana.`,
    cast(r){const a=aimPoint(560),wt=G.stats.mh&&G.stats.mh.wt,B=BOLT[wt]||BOLT.none,oc=boltCharge(),sip=hasMod('siphon'),el=arcElem(0),col=oc?'#ffe27a':el==='arcane'?B[2]:ELEM_COL[el],twin=hasMod('boltTwin'),m=wmul(0.95,0.12,r),p=G.p;
      const base=Math.atan2(a.y-p.y,a.x-p.x),L=Math.max(80,Math.hypot(a.x-p.x,a.y-p.y));
      for(const k of twin?[-1,1]:[0]){const ox=-Math.sin(base)*9*k,oy=Math.cos(base)*9*k;
        shoot({x:p.x+Math.cos(base)*L+ox,y:p.y+Math.sin(base)*L+oy},B[0],B[1]*(oc?1.6:1),col,{mult:m*(oc?3:1)*(twin?0.6:1),onhit:()=>{gainRes(twin?1:2);if(sip)healPlayer(G.stats.life*(twin?0.005:0.01),true);},weapon:true,pierce:G.stats.pierce+(hasMod('pierce')?2:0),explode:hasPw('blast')?55:0,home:hasPw('homing')});}
      if(hasPw('arcaneFan')){for(const o of [-0.28,0.28])shoot(along(base+o,300),B[0],B[1]*0.8,col,{mult:m*0.6,weapon:true});}p.face=base;}},
  // 1
  {name:'Fireball',icon:'🔥',cd:0.9,cost:12,
    desc:r=>`Hurl a fireball that explodes for ${pct(wmul(1.7,0.22,r))} damage in an area. Costs 12 Mana.`,
    cast(r){const a=aimPoint(600),F=fireballMod(),p=G.p,ice=arcElem(1)==='cold',col=ice?'#9fe4ff':'#ff8a2a',trail=hasMod('fbTrail'),m=wmul(1.7,0.22,r),sk=G.sk,tri=hasMod('fbTriple')||hasPw('split');
      const mm=((hasPw('split')||hasMod('fbTriple'))?0.55:1)*F.mult,base=Math.atan2(a.y-p.y,a.x-p.x),L=Math.max(80,Math.hypot(a.x-p.x,a.y-p.y)),os=tri?(hasPw('split')&&hasMod('fbTriple')?[-0.6,-0.3,0,0.3,0.6]:[-0.3,0,0.3]):[0];
      for(const o of os){shoot({x:p.x+Math.cos(base+o)*L,y:p.y+Math.sin(base+o)*L},430*F.spd,(tri?9:10)*F.size,col,{mult:m*mm,explode:(tri?70:78)*F.blast});
        const q=G.proj[G.proj.length-1];q.boom={col:ice?'#9fe4ff':null};if(trail)q.onboom=(x,y)=>G.hazards.push({sk,x,y,r:55,t:3,tick:0.25,mult:wmul(0.2,0.025,r)});}
      p.face=base;}},
  // 2
  {name:'Frost Nova',icon:'❄️',cd:6,cost:20,
    desc:r=>`Blast of frost around you: ${pct(wmul(0.8,0.1,r))} damage and freezes enemies for ${Math.min(FREEZE_MAX,(1.8+0.1*r)*(hasMod('deepfreeze')?1.5:1)).toFixed(1)}s (then they can't be frozen again for ${FREEZE_GRACE}s, bosses ${FREEZE_GRACE_BOSS}s). Costs 20 Mana.`,
    cast(r){const p=G.p,R=150*(hasMod('deepfreeze')?1.2:1),aim=hasMod('nvAim'),t=aim?aimPoint(420):p,x=t.x,y=t.y,m=wmul(0.8,0.1,r),o=hasMod('coldsnap')?{chill:3}:{freeze:(1.8+0.1*r)*(hasMod('deepfreeze')?1.5:1)};
      const burstAt=(mm,opt)=>{for(const e of G.enemies){if(e.dead||e.hidden||Math.hypot(e.x-x,e.y-y)>=R*supArea(G.sk)+e.r)continue;hitEnemy(e,mm*(e.frozen>0&&hasMod('nvShatter')?3:1),Object.assign({},opt));}
        arcRing(x,y,R+5,'#9fe4ff');burst(x,y,30,'#bff0ff',240);};
      burstAt(m,o);if(hasMod('nvDouble'))later(0.8,()=>burstAt(m*0.6,o));
      if(hasMod('icearmour')){p.iceArmT=4;G.fx.push({type:'ring',x:p.x,y:p.y,r0:p.r,r1:p.r+16,t:0,max:0.4,col:'#bfe8ff'});}
      if(hasPw('novaSpikes')){const f=p.face;for(let k=0;k<8;k++){shoot(along(k*TAU/8,300),460,6,'#bfe8ff',{mult:wmul(0.5,0.05,r)});}p.face=f;}}},
  // 3
  {name:'Chain Lightning',icon:'⚡',cd:2,cost:18,
    desc:r=>`Lightning jumps between ${Math.min(8,3+Math.floor((r-1)/2))} enemies for ${pct(wmul(1.25,0.15,r))} damage each. Costs 18 Mana.`,
    cast(r){const p=G.p;let cur=nearest(p.x,p.y,340);if(!cur){p.res+=18;if(G.btn!=null)p.cd[G.btn]=0.2;return;}
      const hit=new Set(),endless=hasPw('endless')&&p.res>G.stats.res*0.5,n=endless?30:Math.min(8,3+Math.floor((r-1)/2))+(hasPw('stormweave')?4:0)+(hasPerk('stormReach')?2:0); // subclasses.js: Storm Reach
      const fork=hasMod('fork'),over=hasMod('overload'),back=hasMod('chReturn'),gnd=hasMod('chGround'),m0=wmul(1.25,0.15,r)*(fork?0.75:1),fire=arcElem(3)==='fire';let patches=0;
      const chainFrom=(cur,pts)=>{for(let k=0;k<n&&cur;k++){hit.add(cur);pts.push({x:cur.x,y:cur.y});hitEnemy(cur,m0*(over?Math.pow(1.15,k):1),{});if(back)gainRes(3);if(gnd&&patches<3){patches++;ground(cur.x,cur.y,55,2,wmul(0.25,0.03,r),{zap:true});}cur=nearest(cur.x,cur.y,210,endless?new Set([cur]):hit);}};
      const pts=[{x:p.x,y:p.y}],second=fork?nearest(p.x,p.y,340,new Set([cur])):null;chainFrom(cur,pts);
      if(second&&!second.dead&&!hit.has(second)){const pts2=[{x:p.x,y:p.y}];chainFrom(second,pts2);G.fx.push({type:'bolt',pts:pts2,t:0,max:0.22,col:fire?'#ff8a2a':null});}
      if(hasPw('chainBlast')&&pts.length>1){const L=pts[pts.length-1];aoe(L.x,L.y,90,wmul(1.25,0.15,r)*1.5,{});fxExplosion(L.x,L.y,90,'#ffe24a');}
      G.fx.push({type:'bolt',pts,t:0,max:0.22,col:fire?'#ff8a2a':null});}},
  // 4
  {name:'Meteor',icon:'☄️',cd:10,cost:40,
    desc:r=>`Call down a meteor for ${pct(wmul(3.8,0.45,r))} damage. Leaves burning ground for 3s. Costs 40 Mana.`,
    cast(r){const a=aimPoint(440),ice=hasMod('comet'),molten=hasMod('moltencore'),fast=hasMod('swiftfall'),T=fast?0.15:0.8,twin=hasMod('mtTwin'),col=ice?'#9fe4ff':'#ff5a1a',m=wmul(3.8,0.45,r)*(fast?0.8:1)*(twin?0.65:1);
      for(const k of twin?[-1,1]:[0]){const x=a.x+70*k,y=a.y;
        G.fx.push({type:'tele',x,y,r:120,t:0,max:T,col,own:1,meteor:1});
        if(hasMod('mtPull')){if(fast)pullTo(x,y,230,160);else for(let j=1;j<=6;j++)later(T*j/7,()=>pullTo(x,y,230,30));}
        later(T,()=>{aoe(x,y,120,m,ice?{freeze:1.5}:{});G.shake=12;G.hitStop=0.06;fxExplosion(x,y,120,ice?'#9fe4ff':undefined);burst(x,y,50,ice?'#bff0ff':'#ff8a2a',300);arcRing(x,y,130,ice?'#bfe8ff':'#ffb04a');
          if(!ice)ground(x,y,molten?165:110,molten?6:3,wmul(0.3,0.04,r),{});
          if(hasMod('mtRain'))for(let j=0;j<6;j++){const b=j*TAU/6;G.proj.push({sk:G.sk,x,y,vx:Math.cos(b)*340,vy:Math.sin(b)*340,r:7,col:ice?'#9fe4ff':'#ff8a2a',boom:{col:ice?'#9fe4ff':null},life:0.5,from:'p',mult:m*0.2,explode:50,pierce:0});}});}
      if(hasPw('meteorShower'))for(let k=0;k<3;k++){const b=rand(0,TAU),mx=a.x+Math.cos(b)*95,my=a.y+Math.sin(b)*95;later(1+k*0.15,()=>{aoe(mx,my,70,wmul(3.8,0.45,r)*0.4,{});fxExplosion(mx,my,70);});}}},
  // 5
  {name:'Ice Shards',icon:'🧊',cd:0.5,cost:0,sfx:'nova',mult:r=>wmul(0.45,0.06,r)*2, // the sheet counts 2 of the 3 on one target
    desc:r=>`Fire 3 shards in a fan, each for ${pct(wmul(0.45,0.06,r))} weapon damage, piercing 1 enemy and Chilling. Each hit restores 1 Mana.`,
    cast(r){const p=G.p;aimPoint(520);const a0=p.face,five=hasMod('shardFive'),frost=hasMod('shardFrost'),split=hasMod('shardSplit'),home=hasMod('shHome'),m=wmul(0.45,0.06,r)*(five?0.8:1),sk=G.sk;
      const one=(a,mm)=>{shoot(along(a),620,5,'#bfe8ff',{mult:mm,weapon:true,home,pierce:1+(G.stats.pierce||0)+(hasMod('shPierce')?3:0),onhit:e=>{gainRes(1);if(!e||e.dead)return;
          if(split&&e.chillT>0){aoe(e.x,e.y,55,mm*0.5,{quiet:true,splashed:true});burst(e.x,e.y,8,'#dff4ff',150);}
          chillHit(e,frost?0.6:0.3,frost?3:2,false);if(frost)chillHit(e,0.6,3,false);}});G.proj[G.proj.length-1].life=0.85;};
      for(const o of five?[-0.36,-0.18,0,0.18,0.36]:[-0.22,0,0.22])one(a0+o,m);
      if(hasMod('shRing')){p.haloN=((p.haloN||0)+1)%5;if(!p.haloN)for(let k=0;k<12;k++)one(k*TAU/12,m*0.8);}p.face=a0;}},
  // 6
  {name:'Firewall',icon:'🧱',cd:5,cost:30,sfx:'fireball',
    desc:r=>`A line of burning ground in front of you for ${wmul(4,0.2,r).toFixed(1)}s, burning for ${pct(wmul(0.6,0.07,r))} damage twice a second. Costs 30 Mana.`,
    cast(r){const p=G.p;aimPoint(320);const a=p.face,T=wmul(4,0.2,r),m=wmul(0.6,0.07,r)*(hasMod('wallHot')?1.4:1),made=[];
      const put=(x,y,k)=>{if(blockedAt(x,y,10))return false;const h={sk:G.sk,x,y,r:42,t:T,tick:0.1*k,mult:m,ign:hasMod('wallCling')};G.hazards.push(h);made.push(h);burst(x,y,8,'#ff8a2a',140);return true;};
      if(hasMod('wallRing'))for(let k=0;k<8;k++){const b=k/8*TAU;put(p.x+Math.cos(b)*110,p.y+Math.sin(b)*110,k);}
      else for(let k=0,n=hasMod('wallLong')?8:5;k<n;k++){const s=(k-(n-1)/2)*55,mv=hasMod('wallMove');if(!put(p.x+Math.cos(a)*(mv?70:60+k*55)-(mv?Math.sin(a)*s:0),p.y+Math.sin(a)*(mv?70:60+k*55)+(mv?Math.cos(a)*s:0),k)&&!mv)break;} // Marching Flames: across, rolling away
      if(hasMod('wallMove')){const cx=p.x,cy=p.y,ring=hasMod('wallRing');arcZone(T,(z,p2,dt)=>{for(const h of made){const b=ring?Math.atan2(h.y-cy,h.x-cx):a,nx=h.x+Math.cos(b)*45*dt,ny=h.y+Math.sin(b)*45*dt;if(!blockedAt(nx,ny,10)){h.x=nx;h.y=ny;}}});}
      if(hasMod('wallBlast'))later(T-0.05,()=>{for(const h of made){aoe(h.x,h.y,70,m*2,{splashed:true});fxExplosion(h.x,h.y,55);}});}},
  // 7
  {name:'Ice Barrier',icon:'🛡️',cd:12,cost:35,sfx:'nova',
    desc:r=>`A shield of ice soaks ${Math.round(wmul(25,2,r))}% of your Life in damage for 6s. When it breaks or ends it bursts for ${pct(wmul(1.2,0.15,r))} damage, Chilling enemies around you. Costs 35 Mana.`,
    cast(r){const p=G.p,big=hasMod('barNova');p.barrier=Math.max(p.barrier||0,G.stats.life*wmul(0.25,0.02,r)*(hasMod('barBig')?1.5:1));p.barrierT=6;
      let sp=0,st=0;arcZone(6.2,(z,p,dt)=>{
        if(hasMod('barMana')&&p.barrier>0)gainRes(G.stats.res*0.04*dt);
        if(hasMod('barSpikes')){sp-=dt;if(sp<=0){sp=0.5;const e=nearest(p.x,p.y,300);if(e){const f=p.face;shoot(e,600,5,'#bfe8ff',{mult:wmul(0.35,0.045,r)});p.face=f;}}}
        if(hasMod('barStorm')){st-=dt;if(st<=0){st=1;zapNear(p.x,p.y,220,2,wmul(0.7,0.09,r),'light');}}
        if(!(p.barrier>0)||z.t<=0){z.t=0;aoe(p.x,p.y,150,wmul(1.2,0.15,r)*(big?1.5:1),big?{freeze:1.5}:{chill:2.5});arcRing(p.x,p.y,155,'#9fe4ff');burst(p.x,p.y,24,'#bff0ff',220);if(hasMod('barHeal'))healPlayer(G.stats.life*0.15);}});
      G.fx.push({type:'ring',x:p.x,y:p.y,r0:p.r,r1:p.r+18,t:0,max:0.4,col:'#bfe8ff'});}},
  // 8
  {name:'Storm Orb',icon:'🔮',cd:7,cost:40,sfx:'chain',
    desc:r=>`A slow orb of lightning drifts forward for 4s, zapping up to 3 enemies near it 3 times a second for ${pct(wmul(0.45,0.06,r))} damage. Costs 40 Mana.`,
    cast(r){const p=G.p,t=aimPoint(400),a=p.face,fast=hasMod('orbFast'),still=hasMod('orbStill'),orbit=hasMod('orbOrbit'),twin=hasMod('orbTwin'),v=still?0:fast?220:110;
      for(const k of twin?[-1,1]:[0]){const b=a+0.4*k,x=still?t.x+60*k:p.x+Math.cos(b)*24,y=still?t.y:p.y+Math.sin(b)*24;
        placeOrb(r,{x,y,vx:Math.cos(b)*v,vy:Math.sin(b)*v,t:fast?3:4,every:still?1/4.5:1/3,n:fast?5:3,m:wmul(0.45,0.06,r)*(twin?0.65:1),nova:hasMod('orbNova'),pull:hasMod('orbPull'),orbit:orbit?(twin?(k+1)*Math.PI/2:0):null});}}},
  // 9
  {name:'Black Hole',icon:'🕳️',cd:14,cost:60,sfx:'meteor',
    desc:r=>`Open a black hole for 2.5s: it pulls enemies in and crushes them for ${pct(wmul(0.6,0.08,r))} damage twice a second, then collapses for ${pct(wmul(3,0.35,r))}. Costs 60 Mana.`,
    cast(r){const a=aimPoint(400),big=hasMod('holeBig'),quick=hasMod('holeQuick'),T=quick?1:big?3.5:2.5;
      G.skz.push({k:'hole',x:a.x,y:a.y,t:T,tick:0.5,R:HOLE_R*(big?1.4:1),m:wmul(0.6,0.08,r),end:wmul(3,0.35,r)*(quick?1.6:1),fire:hasMod('holeFire'),fm:wmul(0.3,0.04,r),frost:hasMod('holeFrost'),storm:hasMod('holeStorm'),mana:hasMod('holeMana'),sk:G.sk});
      G.fx.push({type:'tele',x:a.x,y:a.y,r:120*(big?1.4:1),t:0,max:T,col:'#a06aff',own:1});}},
  // 10
  {name:'Flame Wave',icon:'🌊',cd:2.5,cost:16,sfx:'fireball',
    desc:r=>`A wave of fire sweeps the area in front of you for ${pct(wmul(1.4,0.17,r))} damage. Costs 16 Mana.`,
    cast(r){const p=G.p;aimPoint(200);const a=p.face,ring=hasMod('fwRing'),wide=hasMod('fwWide'),R=(ring?130:180)*(wide?1.3:1),half=ring?Math.PI:wide?0.95:0.65,x=p.x,y=p.y,m=wmul(1.4,0.17,r);
      const wave=mm=>{for(const e of G.enemies){if(e.dead||e.hidden)continue;if(Math.hypot(e.x-x,e.y-y)>R*supArea(G.sk)+e.r||!ring&&angDiff(Math.atan2(e.y-y,e.x-x),a)>half)continue;
          hitEnemy(e,mm*(e.burnT>0&&hasMod('fwKindle')?2:1),hasMod('fwPush')?{kb:140,stun:0.4}:{});}
        G.fx.push({type:'arc',x,y,a,r:R*supArea(G.sk)-12,half,lw:22,dir:1,t:0,max:0.28,col:'#ff8a2a'});for(let k=0;k<24;k++){const b=a+rand(-half,half),d=rand(30,R);burst(x+Math.cos(b)*d,y+Math.sin(b)*d,1,'#ffb04a',90);}};
      wave(m);if(hasMod('fwEcho'))later(0.4,()=>wave(m*0.6));
      if(hasMod('fwGround'))for(let k=0,n=ring?6:3;k<n;k++){const b=ring?k*TAU/n:a+(k-1)*half*0.7,gx=x+Math.cos(b)*R*0.65,gy=y+Math.sin(b)*R*0.65;if(!blockedAt(gx,gy,10))ground(gx,gy,48,3,wmul(0.22,0.028,r),{});}}},
  // 11
  {name:'Combustion',icon:'💥',cd:4,cost:25,sfx:'meteor',
    desc:r=>`Detonate every burning enemy near you: each explodes for ${pct(wmul(1.6,0.2,r))} damage plus 1.5x the burn it had left. Enemies that aren't burning are untouched: set them on fire first. Costs 25 Mana.`,
    cast(r){const p=G.p;detonate({m:wmul(1.6,0.2,r),R:70*(hasMod('cbBig')?1.6:1),cost:25,none:'Nothing is burning',col:'#ff8a2a',
      has:e=>e.burnT>0,left:e=>(e.burnDps||0)*Math.max(0,e.burnT),clear:e=>{if(!hasMod('cbKeep')){e.burnT=0;e.burnDps=0;}},
      spread:hasMod('cbSpread')?(o,m)=>igniteHit(o,rollDmg(m).d):null,
      done:n=>{if(hasMod('cbMana'))gainRes(8*n);if(hasMod('cbHeal'))healPlayer(G.stats.life*0.03*n);if(hasMod('cbCharge')){p.pyroN=Math.min(8,(p.pyroT>G.time?p.pyroN:0)+n);p.pyroT=G.time+6;}}});}},
  // 12
  {name:'Glacial Spike',icon:'🔱',cd:3,cost:22,sfx:'nova',
    desc:r=>`Hurl a great spike of ice for ${pct(wmul(2.4,0.3,r))} weapon damage. Costs 22 Mana.`,
    cast(r){const p=G.p;aimPoint(600);const a0=p.face,tri=hasMod('gsTriple'),pierce=hasMod('gsPierce'),boom=hasMod('gsBurst'),hard=hasMod('gsFreeze'),frozenX=hasMod('gsExec')?2:1,m=wmul(2.4,0.3,r)*(tri?0.55:1)*(boom&&pierce?1.15:1),sk=G.sk;
      for(const o of tri?[-0.24,0,0.24]:[0]){let first=true;
        const splinter=(x,y,skip)=>{if(!first||!hasMod('gsSplinter'))return;first=false;for(let k=0;k<6;k++){const b=k*TAU/6;G.proj.push({sk,x,y,vx:Math.cos(b)*480,vy:Math.sin(b)*480,r:5,col:'#bfe8ff',life:0.4,from:'p',mult:m*0.25,pierce:2,hits:new Set(skip?[skip]:[])});}};
        const freeze=e=>{if(hard&&!e.dead&&freezeEnemy(e,1.5))floatText(e.x,e.y-e.r-16,'Frozen',AIL_COL.chill,false);};
        shoot(along(a0+o),520,11,'#dff4ff',{mult:m,weapon:true,pierce:pierce?99:0,explode:boom&&!pierce?80:0,onhit:e=>{if(e){freeze(e);splinter(e.x,e.y,e);}}});
        const q=G.proj[G.proj.length-1];q.hitOpts={frozenX};
        if(boom&&!pierce){q.boom={col:'#9fe4ff',opts:{frozenX,freeze:hard?1.5:0}};q.onboom=(x,y)=>splinter(x,y);}}
      p.face=a0;}},
  // 13
  {name:'Blizzard',icon:'🌨️',cd:9,cost:45,sfx:'nova',
    desc:r=>`A blizzard rages over an area for 4s, hitting everything inside for ${pct(wmul(0.4,0.05,r))} damage twice a second and Chilling it. Costs 45 Mana.`,
    cast(r){const a=aimPoint(420),follow=hasMod('bzFollow'),R=130*(hasMod('bzWide')?1.4:1),m=wmul(0.4,0.05,r),storm=arcElem(13)==='light',col=storm?'#ffe24a':'#bfe8ff';let x=a.x,y=a.y,tick=0.2,hail=0.6;
      arcZone(4+(hasMod('bzLong')?2.5:0),(z,p,dt)=>{if(follow){x=p.x;y=p.y;}tick-=dt;hail-=dt;
        for(let k=0;k<2;k++){const b=rand(0,TAU),d=Math.sqrt(Math.random())*R;part(x+Math.cos(b)*d,y+Math.sin(b)*d-30,fr(-20,20),120,0.3,col,3);}
        if(tick<=0){tick=0.5;for(const e of G.enemies){if(e.dead||e.hidden||Math.hypot(e.x-x,e.y-y)>=R*supArea(G.sk)+e.r)continue;hitEnemy(e,m,{});if(hasMod('bzFreeze')&&!storm&&!e.dead)chillHit(e,0.4,2,false);}
          G.fx.push({type:'ring',x,y,r0:R*supArea(G.sk)-14,r1:R*supArea(G.sk),t:0,max:0.45,col});}
        if(hasMod('bzHail')&&hail<=0){hail=0.8;const inside=G.enemies.filter(e=>!e.dead&&!e.hidden&&Math.hypot(e.x-x,e.y-y)<R);if(inside.length){const e=pick(inside);fxExplosion(e.x,e.y,45,col);hitEnemy(e,m*3,{});}}});}},
  // 14
  {name:'Thunderstrike',icon:'🌩️',cd:2.2,cost:20,sfx:'chain',
    desc:r=>`A bolt from above strikes your target for ${pct(wmul(2.2,0.28,r))} damage in a small area. Costs 20 Mana.`,
    cast(r){const a=aimPoint(460),R=85*(hasMod('tsWide')?1.5:1),m=wmul(2.2,0.28,r),btn=G.btn,p=G.p;
      const strike=(x,y,mm)=>{G.fx.push({type:'bolt',pts:[{x:x+rand(-20,20),y:y-260},{x,y}],t:0,max:0.25});burst(x,y,16,'#ffe24a',220);arcRing(x,y,R,'#ffe24a');G.shake=Math.max(G.shake,5);
        for(const e of G.enemies){if(e.dead||e.hidden||Math.hypot(e.x-x,e.y-y)>=R*supArea(G.sk)+e.r)continue;hitEnemy(e,mm*(e.shockT>0&&hasMod('tsHunter')?2:1),hasMod('tsStun')?{stun:1}:{});if(e.dead&&hasMod('tsRefund')&&btn!=null)p.cd[btn]=Math.max(0,p.cd[btn]-1);}};
      const x=a.x,y=a.y;later(0.12,()=>strike(x,y,m));if(hasMod('tsDouble'))later(0.42,()=>strike(x,y,m*0.7));
      if(hasMod('tsStorm'))for(let k=0;k<3;k++){const b=rand(0,TAU),sx=x+Math.cos(b)*110,sy=y+Math.sin(b)*110;later(0.25+k*0.13,()=>strike(sx,sy,m*0.4));}}},
  // 15
  {name:'Storm Step',icon:'🌠',cd:5,cost:20,sfx:'chain',
    desc:r=>`Flash the way you're steering (standing still: up to your target), blasting both where you leave and where you land for ${pct(wmul(1.3,0.16,r))} damage. Costs 20 Mana.`,
    cast(r){const p=G.p,far=hasMod('stFar')?1.5:1,t=aimPoint(260*far),sx=p.x,sy=p.y,m=wmul(1.3,0.16,r),ice=arcElem(15)==='cold',o=ice?{freeze:1.2}:{},col=ice?'#9fe4ff':'#ffe24a';
      // toward the target, stopping short of it; walls stop the step
      let a=p.face;if(joy.active&&(joy.dx||joy.dy))a=Math.atan2(joy.dy,joy.dx);const L=joy.active?260*far:Math.min(260*far,Math.max(60,Math.hypot(t.x-sx,t.y-sy)-30));
      for(let d=14;d<=L;d+=14){const x=sx+Math.cos(a)*d,y=sy+Math.sin(a)*d;if(blockedAt(x,y,p.r))break;p.x=x;p.y=y;}
      const blast=(x,y)=>{aoe(x,y,90,m,Object.assign({},o));arcRing(x,y,95,col);burst(x,y,18,col,220);};blast(sx,sy);blast(p.x,p.y);
      G.fx.push({type:'bolt',pts:[{x:sx,y:sy},{x:p.x,y:p.y}],t:0,max:0.25});
      if(hasMod('stTrail')){const dx=p.x-sx,dy=p.y-sy,len=Math.hypot(dx,dy)||1;for(const e of G.enemies){if(e.dead||e.hidden)continue;const al=((e.x-sx)*dx+(e.y-sy)*dy)/len,side=Math.abs((e.x-sx)*dy-(e.y-sy)*dx)/len;if(al>0&&al<len&&side<40+e.r)hitEnemy(e,m,Object.assign({},o));}}
      if(hasMod('stShield')){p.barrier=Math.max(p.barrier||0,G.stats.life*0.15);p.barrierT=Math.max(p.barrierT||0,3);}
      if(hasMod('stOrb'))placeOrb(r,{x:sx,y:sy,vx:0,vy:0,t:2.5,m:wmul(0.3,0.04,r)});}},
  // 16
  {name:'Static Field',icon:'🌐',cd:12,cost:35,sfx:'nova',
    desc:r=>`For 6s a charged field around you zaps every enemy inside twice a second for ${pct(wmul(0.3,0.04,r))} damage. Costs 35 Mana.`,
    cast(r){const R=150*(hasMod('sfWide')?1.4:1),T=6+(hasMod('sfLong')?3:0),m=wmul(0.3,0.04,r),fire=arcElem(16)==='fire',col=fire?'#ff8a2a':'#ffe24a';let tick=0;if(hasMod('sfWard'))G.p.fieldWardT=T;
      arcZone(T,(z,p,dt)=>{tick-=dt;if(fr(0,1)<0.7){const b=fr(0,TAU);part(p.x+Math.cos(b)*R*fr(0.5,1),p.y+Math.sin(b)*R*fr(0.5,1),0,0,0.2,col,3);}
        if(tick<=0){tick=0.5;let n=0;for(const e of G.enemies){if(e.dead||e.hidden||dist(e,p)>=R*supArea(G.sk)+e.r)continue;n++;zap(p.x,p.y,e,m);}if(hasMod('sfMana'))gainRes(n);G.fx.push({type:'ring',x:p.x,y:p.y,r0:R*supArea(G.sk)-12,r1:R*supArea(G.sk),t:0,max:0.4,col});}
        if(z.t<=0&&hasMod('sfNova')){aoe(p.x,p.y,R+30,m*6,{});arcRing(p.x,p.y,R+30,col);burst(p.x,p.y,30,col,260);G.shake=Math.max(G.shake,8);}});}},
  // 17
  {name:'Venom Dart',icon:'🎯',cd:0.55,cost:5,sfx:'bolt',mult:r=>wmul(0.85,0.11,r),
    desc:r=>`Spit a venom dart for ${pct(wmul(0.85,0.11,r))} weapon damage, often Poisoning. Recharges with Cast Speed. Costs 5 Mana.`,
    cast(r){const p=G.p;aimPoint(560);const a0=p.face,fan=hasMod('vdFan'),m=wmul(0.85,0.11,r)*(fan?0.55:1),boom=hasMod('vdBurst'),pierce=hasMod('vdPierce'),sk=G.sk;
      for(const o of fan?[-0.2,0,0.2]:[0]){
        const jump=(x,y,e)=>{if(!hasMod('vdJump'))return;const v=nearest(x,y,220,new Set(e?[e]:[]));if(!v)return;const b=Math.atan2(v.y-y,v.x-x);G.proj.push({sk,x,y,vx:Math.cos(b)*620,vy:Math.sin(b)*620,r:5,col:'#8ae05a',life:0.45,from:'p',mult:m*0.6,pierce:0,hits:new Set(e?[e]:[])});};
        let jumped=false;shoot(along(a0+o),640,5,'#8ae05a',{mult:m,weapon:true,pierce:(G.stats.pierce||0)+(pierce?3:0),explode:boom?60:0,onhit:e=>{if(!e)return;
          if(hasMod('vdDrain')&&e.pois&&e.pois.length){healPlayer(G.stats.life*0.006,true);gainRes(2);}
          if(hasMod('vdSure')&&!e.dead)poisonHit(e,rollDmg(m).d);if(!jumped){jumped=true;jump(e.x,e.y,e);}}});
        if(boom){const q=G.proj[G.proj.length-1];q.boom={col:'#8ae05a'};q.onboom=(x,y)=>{if(hasMod('vdSure'))for(const e of G.enemies)if(!e.dead&&!e.hidden&&Math.hypot(e.x-x,e.y-y)<60+e.r)poisonHit(e,rollDmg(m).d);jump(x,y,nearest(x,y,60));};}}
      p.face=a0;}},
  // 18
  {name:'Toxic Cloud',icon:'☁️',cd:7,cost:28,sfx:'nova',
    desc:r=>`A cloud of poison gas for 5s, hitting everything inside for ${pct(wmul(0.35,0.045,r))} damage twice a second. Costs 28 Mana.`,
    cast(r){const a=aimPoint(380),shroud=hasMod('tcShroud'),drift=hasMod('tcDrift'),R=110*(hasMod('tcWide')?1.4:1),m=wmul(0.35,0.045,r);let x=a.x,y=a.y,tick=0.2;
      arcZone(5+(hasMod('tcLong')?3:0),(z,p,dt)=>{if(shroud){x=p.x;y=p.y;}else if(drift){const e=nearest(x,y,340,new Set(G.enemies.filter(v=>Math.hypot(v.x-x,v.y-y)<45)));if(e){ /* the next one, not the one under it */const b=Math.atan2(e.y-y,e.x-x),v=Math.min(70*dt,Math.hypot(e.x-x,e.y-y));x+=Math.cos(b)*v;y+=Math.sin(b)*v;}}
        for(let k=0;k<2;k++){const b=rand(0,TAU),d=Math.sqrt(Math.random())*R;part(x+Math.cos(b)*d,y+Math.sin(b)*d,fr(-15,15),fr(-25,-5),0.7,'#8ae05a',4);}
        tick-=dt;if(tick<=0){tick=0.5;for(const e of G.enemies){if(e.dead||e.hidden||Math.hypot(e.x-x,e.y-y)>=R*supArea(G.sk)+e.r)continue;if(hasMod('tcThick')){e.hexSlow=0.35;e.hexSlowT=G.time+0.7;}hitEnemy(e,m,{});}G.fx.push({type:'ring',x,y,r0:R*supArea(G.sk)-14,r1:R*supArea(G.sk),t:0,max:0.45,col:'#8ae05a'});}
        if(z.t<=0&&hasMod('tcBoom')){aoe(x,y,R+20,m*5,{});fxExplosion(x,y,R+20,'#8ae05a');G.shake=Math.max(G.shake,7);}});}},
  // 19
  {name:'Plague Hex',icon:'🦠',cd:8,cost:30,sfx:'warcry',
    desc:r=>`Curse an area: ${pct(wmul(0.9,0.11,r))} damage, and for 6s the Hexed take 15% more damage from you. Costs 30 Mana.`,
    cast(r){const a=aimPoint(440),R=120*(hasMod('hxWide')?1.5:1),m=wmul(0.9,0.11,r),o={amp:hasMod('hxDeep')?0.3:0.15,m};
      arcRing(a.x,a.y,R,'#b0e060');burst(a.x,a.y,26,'#8ae05a',200);
      const got=G.enemies.filter(e=>!e.dead&&!e.hidden&&Math.hypot(e.x-a.x,e.y-a.y)<R*supArea(G.sk)+e.r);
      for(const e of got){hexOn(e,o);if(hasMod('hxSlow')){e.hexSlow=0.3;e.hexSlowT=G.time+6;}floatText(e.x,e.y-e.r-24,'Hexed','#b0e060',false);} // all hexed first, so a death spreads outward
      for(const e of got)hitEnemy(e,m,{});}},
  // 20
  {name:'Serpent Swarm',icon:'🐍',cd:5,cost:26,sfx:'swing',
    desc:r=>`Loose 5 venom serpents that seek out enemies, each biting for ${pct(wmul(0.6,0.075,r))} damage. Costs 26 Mana.`,
    cast(r){const p=G.p;aimPoint(520);const a0=p.face,many=hasMod('swMany'),big=hasMod('swBig'),N=many?8:big?3:5,m=wmul(0.6,0.075,r)*(many?0.75:big?1.8:1),sk=G.sk;
      const loose=mm=>{const f=p.face;for(let k=0;k<N;k++){const b=a0+(k-(N-1)/2)*0.28;shoot(along(b),380,big?9:5,'#8ae05a',{mult:mm,pierce:hasMod('swPierce')?2:0,home:true,onhit:e=>{if(hasMod('swFeed'))healPlayer(G.stats.life*0.01,true);if(e&&hasMod('swPool'))poisonPool(e.x,e.y,2,wmul(0.14,0.018,r));}});G.proj[G.proj.length-1].life=1.8;}p.face=f;};
      loose(m);if(hasMod('swWave'))later(0.7,()=>loose(m*0.6));}},
  // 21
  {name:'Rupture',icon:'🩻',cd:4,cost:25,sfx:'meteor',
    desc:r=>`Burst every Poisoned enemy near you: each takes ${pct(wmul(1.5,0.19,r))} damage plus 1.5x the poison it had left. Enemies that aren't Poisoned are untouched: poison them first. Costs 25 Mana.`,
    cast(r){const m=wmul(1.5,0.19,r);detonate({m,R:70*(hasMod('rpBig')?1.6:1),cost:25,none:'Nothing is Poisoned',col:'#8ae05a',
      has:e=>!!(e.pois&&e.pois.length),left:e=>e.pois.reduce((a,q)=>a+q.dps*Math.max(0,q.t),0),clear:e=>{if(!hasMod('rpKeep'))e.pois=[];},
      spread:hasMod('rpSpread')?(v,mm)=>poisonHit(v,rollDmg(mm).d):null,at:hasMod('rpCloud')?(x,y)=>poisonPool(x,y,3,wmul(0.2,0.025,r)):null,
      done:n=>{if(hasMod('rpMana'))gainRes(8*n);if(hasMod('rpHeal'))healPlayer(G.stats.life*0.03*n);}});}}
];

// ---------- cooldowns ----------
function arcCd(id){return arcCdBase(id)*supCd(G.char,id);} // support.js: Haste, Echo
function arcCdBase(id){const c=G.char,sk=SKILLS[c.cls][id];if(!sk)return 1;const s=G.stats,p=G.p,w=c.cls==='warden',rg=c.cls==='ranger',speed=1+((c.cls==='arcanist'?s.cspd:s.aspd)||0)/100,cdr=1-s.cdr/100;
  if(isBasic(c,id)){const mod=w&&id===0&&p?(1+(p.momT>0?0.06*(p.momN||0):0))*(p.buffT>0&&hasMod('battlefury')?1.25:1)*rushMul():1; // skillmods.js: Momentum, Battle Fury; subclasses.js: Kill Rush
    return sk.cd/(s.wspd*speed*mod);}
  if(w){if(id===1&&hasPw('bloodleap'))return 0.35;if(id===1&&hasMod('longleap'))return Math.max(0.5,(sk.cd-1.5)*cdr);if(id===4&&hasPw('faultline'))return sk.cd*0.5*cdr;}
  if(rg){if((id===3||id===8)&&hasPerk('wildCall'))return sk.cd*0.7*cdr; // subclasses.js: Wild Call
    if(id===2&&hasMod('trHair'))return Math.max(0.5,(sk.cd-1.5)*cdr);if(id===7&&hasMod('ftQuick'))return sk.cd*0.5*cdr;if(id===9&&hasMod('exPayload'))return (sk.cd+3)*cdr;}
  let cd=sk.cd*cdr;
  if(c.cls==='arcanist'){if(id===1)cd/=speed; // v1.0.101: Cast Speed also speeds up Fireball
    if(id===2)cd*=(hasMod('coldsnap')?0.5:1);if(id===15&&hasMod('stQuick'))cd*=0.65;}
  return cd;}

// ---------- branch focus bonuses and cross-branch combos ----------
function branchPts(c,br){const B=treeOf(c).br[br];if(!B)return 0;let n=0;for(const id of B.ids){n+=c.skills[id]||0;for(const k of (c.sm&&c.sm[id])||[])if(k)n++;}return n;}
const FOCUS_AT=[5,10,18,26];
const ARC_FOCUS={fire:['+12% Fire damage','+25% chance to Ignite with Fire hits','Burning enemies take 15% more damage from you','Wildfire: burning enemies explode when they die'],
  cold:['+12% Frost damage','Enemies Freeze after 1 fewer Frost hit','Chilled and Frozen enemies take 18% more damage from you','Frozen enemies shatter into ice shards when they die'],
  light:['+12% Lightning damage','+20% chance to Shock with Lightning hits','Shock stacks 1 higher','Lightning hits on Shocked enemies have a 25% chance to arc to another'],
  blood:['+12% Blood damage','+25% chance to Bleed with Blood hits','Bleeding enemies take 15% more damage from you','Bloodburst: bleeding enemies explode when they die'],
  pois:['+12% Poison damage','+25% chance to Poison with Poison hits','Poisoned enemies take 15% more damage from you','Contagion: when a Poisoned enemy dies, its poison spreads to enemies nearby']};
const focusOn=(br,tier)=>!!G.char&&branchPts(G.char,br)>=FOCUS_AT[tier];
const COMBO_AT=8;
const ARC_COMBOS=[{k:'thermal',name:'Thermal Shock',a:'fire',b:'cold',t:'Fire hits deal 50% more to Frozen enemies; Frost hits deal 25% more to burning ones'},
  {k:'plasma',name:'Plasma',a:'fire',b:'light',t:'Fire hits deal 20% more to Shocked enemies; Lightning hits deal 20% more to burning ones'},
  {k:'conductor',name:'Superconductor',a:'cold',b:'light',t:'Lightning hits always Shock Chilled or Frozen enemies; Frost hits deal 20% more to Shocked ones'},
  {k:'volatile',name:'Volatile Venom',a:'fire',b:'pois',t:'Fire hits deal 25% more to Poisoned enemies; Poison hits deal 20% more to burning ones'},
  {k:'frostbite',name:'Numbing Venom',a:'cold',b:'pois',t:'Poison hits deal 25% more to Chilled or Frozen enemies; Frost hits deal 20% more to Poisoned ones'},
  {k:'caustic',name:'Caustic Charge',a:'light',b:'pois',t:'Lightning and Poison hits deal 20% more to enemies carrying the other effect'},
  {k:'cauterise',name:'Boiling Blood',a:'fire',b:'blood',t:'Fire hits deal 25% more to Bleeding enemies; Blood hits deal 25% more to burning ones'},
  {k:'galvanic',name:'Galvanic Blood',a:'light',b:'blood',t:'Lightning and Blood hits deal 20% more to enemies carrying the other effect'}];
const comboOn=k=>{const C=ARC_COMBOS.find(x=>x.k===k);return !!G.char&&branchPts(G.char,C.a)>=COMBO_AT&&branchPts(G.char,C.b)>=COMBO_AT;};
// damage multiplier on one enemy for a hit of element el (game.js hitEnemy)
function arcHitMul(e,el,opts){const p=G.p;let m=1;const bled=e.bleedT>0;
  const burn=e.burnT>0,cold=e.frozen>0||e.chillT>0,shock=e.shockT>0,pois=!!(e.pois&&e.pois.length);
  if(ARC_FOCUS[el]&&focusOn(el,0))m*=1.12;
  if(pois&&focusOn('pois',2))m*=1.15;if(hexed(e))m*=1+e.hex.amp; // Plague Hex
  if(burn&&focusOn('fire',2))m*=1.15;if(cold&&focusOn('cold',2))m*=1.18;
  if(el==='fire'){if(e.frozen>0&&comboOn('thermal'))m*=1.5;if(shock&&comboOn('plasma'))m*=1.2;}
  else if(el==='cold'){if(burn&&comboOn('thermal'))m*=1.25;if(shock&&comboOn('conductor'))m*=1.2;}
  else if(el==='light'&&burn&&comboOn('plasma'))m*=1.2;
  if(pois){if(el==='fire'&&comboOn('volatile'))m*=1.25;if(el==='cold'&&comboOn('frostbite'))m*=1.2;if(el==='light'&&comboOn('caustic'))m*=1.2;}
  if(el==='pois'){if(burn&&comboOn('volatile'))m*=1.2;if(cold&&comboOn('frostbite'))m*=1.25;if(shock&&comboOn('caustic'))m*=1.2;}
  if(bled){if(focusOn('blood',2))m*=1.15;if(el==='fire'&&comboOn('cauterise'))m*=1.25;if(el==='light'&&comboOn('galvanic'))m*=1.2;}
  if(el==='blood'){if(burn&&comboOn('cauterise'))m*=1.25;if(shock&&comboOn('galvanic'))m*=1.2;}
  for(const k of hitFx())if(k==='open'&&e.hp>e.maxHp*0.7||k==='finish'&&e.hp<e.maxHp*0.35)m*=1.3;
  if(p.pyroT>G.time)m*=1+0.05*p.pyroN; // Pyromania
  m*=perkDataMul(G.char,e,el); // subclasses.js: data perks of the path
  return m;}
// The plain "on hit" changes some skills have (classtrees.js HIT_FX): which are on the skill hitting now
const hitFx=()=>{const c=G.char,row=G.sk!=null&&c.sm&&c.sm[G.sk];return row?row.map(k=>HIT_FX[k]).filter(Boolean):[];};
// after a hit: those, and Lightning's arc (ailment chances: ailments.js)
function arcOnHit(e,mult,el,opts){if(!opts.dot&&!opts.haz&&!opts.splashed)for(const k of hitFx()){
    if(k==='leech')healPlayer(G.stats.life*0.004,true);else if(k==='surge')gainRes(2);else if(k==='daze'){if(!e.dead&&Math.random()<0.15)e.stun=Math.max(e.stun,e.type==='boss'?0.3:1);}
    else if(k==='bleed'&&!e.dead)bleedOn(e,rollDmg(mult).d);}
  if(el!=='light'||!(e.shockT>0)||opts.splashed||opts.dot||opts.haz||opts.arced||!focusOn('light',3)||Math.random()>0.25)return;
  const o=nearest(e.x,e.y,200,new Set([e]));if(o){G.fx.push({type:'bolt',pts:[{x:e.x,y:e.y},{x:o.x,y:o.y}],t:0,max:0.15});hitEnemy(o,mult*0.5,{arced:true,el:'light'});}}
// an enemy died (game.js killEnemy)
function arcKill(e){
  if(e.bleedT>0&&focusOn('blood',3)){const x=e.x,y=e.y;e.bleedT=0;G.delayed.push({sk:null,t:0.12,fn:()=>{aoe(x,y,80,0.7,{splashed:true,el:'blood'});fxExplosion(x,y,70,'#e04040');}});}
  if(e.pois&&e.pois.length&&focusOn('pois',3)){const stacks=e.pois.slice(0,6);for(const v of G.enemies){if(v===e||v.dead||v.hidden||Math.hypot(v.x-e.x,v.y-e.y)>130+v.r)continue;v.pois=(v.pois||[]).concat(stacks.map(q=>({dps:q.dps,t:3}))).slice(-AIL_POISON_MAX);}G.fx.push({type:'ring',x:e.x,y:e.y,r0:8,r1:130,t:0,max:0.35,col:'#8ae05a'});}
  if(hexed(e)){const h=e.hex,x=e.x,y=e.y;e.hex=null;
    if(arcHas(G.char,'hxFeast')){gainRes(10);healPlayer(G.stats.life*0.03);}
    if(arcHas(G.char,'hxSpread')){const got=new Set([e,...G.enemies.filter(hexed)]);for(let k=0;k<3;k++){const v=nearest(x,y,200,got);if(!v)break;got.add(v);v.hex=Object.assign({},h);G.fx.push({type:'bolt',pts:[{x,y},{x:v.x,y:v.y}],t:0,max:0.2,col:'#8ae05a'});}}
    if(arcHas(G.char,'hxBurst'))G.delayed.push({sk:h.sk,t:0.12,fn:()=>{aoe(x,y,80,h.m*1.2,{splashed:true,el:'pois'});fxExplosion(x,y,80,'#8ae05a');}});}
  if(e.frozen>0&&focusOn('cold',3)&&!hasPw('shatter'))iceShards(e);
  if(e.burnT>0&&focusOn('fire',3)){const x=e.x,y=e.y;e.burnT=0;G.delayed.push({sk:null,t:0.12,fn:()=>{aoe(x,y,80,0.7,{splashed:true,el:'fire'});fxExplosion(x,y,70);}});}}

// ---------- points: learning, changes, buttons, reset ----------
const MAX_RANK=15;
function arcLock(c,id){const br_=treeOf(c).br,[lvl,pts]=treeOf(c).req[id];if(c.lvl<lvl)return `Requires level ${lvl}`;
  const ps=treeOf(c).psk&&treeOf(c).psk[id];if(ps&&c.sub!==ps){const S=(SUBCLASSES[c.cls]||[]).find(S=>S.k===ps);return `Path skill: needs the ${S?S.name:ps} path`;} // subclasses.js
  const br=Object.keys(br_).find(k=>br_[k].ids.includes(id));if(!c.skills[id]&&pts&&branchPts(c,br)<pts)return `Requires ${pts} point${pts>1?'s':''} in ${br_[br].name}`;return '';}
const arcCanRank=(c,id)=>c.skillPts>0&&c.skills[id]<MAX_RANK&&!arcLock(c,id);
function arcRank(c,id){if(!arcCanRank(c,id))return false;const isNew=!c.skills[id];c.skills[id]++;c.skillPts--;
  if(isNew&&!c.bar.includes(id)){const b=c.bar.indexOf(null);if(b>=0)arcPlace(c,id,b);} // a new skill goes on the first empty button
  return true;}
// pick change j of tier t: buying a tier costs 1 point, swapping within it is free
function arcPick(c,id,t,j){const M=treeOf(c).ch[id][t][j];if(!M||c.skills[id]<CH_RANK[t])return false;
  const row=c.sm[id]||[null,null,null];if(row[t]===M.k)return false;
  if(!row[t]){if(c.skillPts<=0)return false;c.skillPts--;}row[t]=M.k;c.sm[id]=row;return true;}
// put skill id on button b; it swaps places with what was there. The same button again takes it off.
function arcPlace(c,id,b){if(!c.skills[id])return false;const from=c.bar.indexOf(id),old=c.bar[b];
  if(from===b)c.bar[b]=null;else{c.bar[b]=id;if(from>=0)c.bar[from]=old;}
  if(G.char===c&&G.p){G.stats=calcStats(c);for(const k of from>=0&&from!==b?[b,from]:[b]){G.p.cdMax[k]=c.bar[k]==null?1:arcCd(c.bar[k]);G.p.cd[k]=c.bar[k]==null||isBasic(c,c.bar[k])?0:G.p.cdMax[k];}}
  return true;}
const arcSpent=c=>c.skills.reduce((a,v)=>a+v,0)-1+Object.values(c.sm).reduce((a,row)=>a+row.filter(Boolean).length,0);
const respecCost=c=>c.lvl<10?0:c.lvl*50;
function arcClear(c){c.skills=Array(SKILLS[c.cls].length).fill(0);c.skills[0]=1;c.sm={};c.sup={};c.bar=[0,null,null,null,null];}
function arcRespec(c){const cost=respecCost(c);if(c.gold<cost||arcSpent(c)<=0)return false;c.gold-=cost;c.skillPts+=arcSpent(c);arcClear(c);
  if(G.char===c&&G.p){G.p.cd.fill(0);refreshStats();}return true;}
// Save cleanup (items.js migrateChar, game.js newChar). A hero from before the tree gets every point back.
function fixTree(c){if(!TREES[c.cls])return;delete c.mods;delete c.amods;delete c.alt;supFix(c); // support.js

  if(!Array.isArray(c.bar)||!c.sm){const old=Array.isArray(c.skills)?c.skills:[1];c.skillPts=(c.skillPts||0)+Math.max(0,old.reduce((a,v)=>a+(+v||0),0)-1);arcClear(c);return;}
  const N=SKILLS[c.cls].length,ch=treeOf(c).ch;c.skills=Array.from({length:N},(_,i)=>clamp(Math.floor(+c.skills[i])||0,i?0:1,MAX_RANK));
  const sm={};for(let id=0;id<N;id++){const row=c.sm[id];if(!Array.isArray(row))continue;const r=[0,1,2].map(t=>c.skills[id]>=CH_RANK[t]&&ch[id][t].some(m=>m.k===row[t])?row[t]:null);if(r.some(Boolean))sm[id]=r;}c.sm=sm;
  const seen=new Set();c.bar=[0,1,2,3,4].map(b=>{const id=c.bar[b];if(!Number.isInteger(id)||!(c.skills[id]>0)||seen.has(id))return null;seen.add(id);return id;});}

// ---------- the skill screen (inside ui.js renderSkills) ----------
let arcPrev=null,arcSure=false; // the change being read before it's bought; Reset asks twice
const elName={phys:'Physical',blood:'Blood',pois:'Poison',arcane:'Arcane',fire:'Fire',cold:'Frost',light:'Lightning'};
function arcBarHtml(c){return `<div class="arcbar">${[0,1,2,3,4].map(b=>{const s=c.bar[b]==null?null:SKILLS[c.cls][c.bar[b]];return `<span class="arcslot${s?'':' empty'}"><small>${b===0?'Main':b+1}</small>${s?skIcon(s):'＋'}</span>`;}).join('')}</div>`;}
function arcFocusHtml(c,br){const B=treeOf(c).br[br];if(br==='psk')return `<div class="arcfocus fdim">Each path has two special skills that only that path can learn. Choose your path on the Path tab at level ${SUB_LVL}.</div>`;if(br==='core')return `<div class="arcfocus fdim">${B.name} skills belong to no branch and count for no focus bonus. Their tier III changes can turn many of them into an element.</div>`;
  const n=branchPts(c,br),BR=treeOf(c).br;
  return `<div class="arcfocus"><b style="color:${B.col}">${B.name} focus: ${n} point${n===1?'':'s'}</b>${ARC_FOCUS[br].map((t,i)=>`<div class="${n>=FOCUS_AT[i]?'on':'fdim'}">${n>=FOCUS_AT[i]?'✔':FOCUS_AT[i]} · ${t}</div>`).join('')}
    ${ARC_COMBOS.filter(x=>(x.a===br||x.b===br)&&BR[x.a]&&BR[x.b]).map(x=>{const on=branchPts(c,x.a)>=COMBO_AT&&branchPts(c,x.b)>=COMBO_AT;return `<div class="${on?'on':'fdim'}">${on?'✔':'✦'} <b>${x.name}</b> (${COMBO_AT} ${BR[x.a].name} + ${COMBO_AT} ${BR[x.b].name}): ${x.t}</div>`;}).join('')}</div>`;}
function arcChangesHtml(c,id){const rank=c.skills[id],row=c.sm[id]||[];
  return treeOf(c).ch[id].map((tier,t)=>{const open=rank>=CH_RANK[t];
    const chips=tier.map((m,j)=>`<span class="mod${row[t]===m.k?' on':''}${open?'':' lk'}${arcPrev===m.k?' prev':''}" data-ch="${id}:${t}:${j}">${m.name}</span>`).join('');
    const pv=tier.find(m=>m.k===arcPrev),sel=tier.find(m=>m.k===row[t]),show=pv||sel;
    const act=pv&&pv!==sel?(!open?`Needs rank ${CH_RANK[t]}`:row[t]?'Tap again to swap (free)':c.skillPts>0?'Tap again to take it (1 point)':'No skill points left'):'';
    return `<div class="arctier"><small>${['I','II','III'][t]}${open?'':' 🔒'+CH_RANK[t]}</small><div class="mods">${chips}</div></div>${show?`<div class="modt"><b>${show.name}:</b> ${show.t}${act?` <i>${act}</i>`:''}</div>`:''}`;}).join('');}
function arcRowHtml(c,id){const s=SKILLS[c.cls][id],base=c.skills[id],bonus=G.stats.skill[id]||0,r=base?base+bonus:1,lock=arcLock(c,id),el=arcElem(id);
  const places=base?`<div class="arcput"><small>Button:</small>${[0,1,2,3,4].map(b=>`<span class="mod${c.bar[b]===id?' on':''}" data-put="${id}:${b}">${b===0?'Main':b+1}</span>`).join('')}</div>`:'';
  return `<div class="skrow${!base&&lock?' locked':''}"><div class="ic">${skIcon(s)}</div><div class="info"><b>${s.name}</b> <span style="color:${ELEM_COL[el]}">${elName[el]}</span> ${base?`· Rank ${base}${bonus?` <span style="color:#f2d04a">(+${bonus})</span>`:''}`:lock?`· ${lock}`:'· Not learned'}
    <div>${s.desc(r)}</div>${base&&base<MAX_RANK?`<div class="nx">Next rank: ${s.desc(r+1)}</div>`:''}${s.cd>=1?`<div>Cooldown ${s.cd}s</div>`:''}${base&&hasKs('bloodmagic')&&s.cost>0?`<div style="color:#e04060">Blood Magic: costs Life instead of Mana</div>`:''}${places}${supRowHtml(c,id)}${base?arcChangesHtml(c,id):''}</div>
    <div class="btn sm${arcCanRank(c,id)?'':' dis'}" data-rank="${id}">${base?'+':'Learn'}</div></div>`;}
function arcViewHtml(c,br){const cost=respecCost(c),spent=arcSpent(c);
  return arcBarHtml(c)+'<div class="fdim arctip">Tap a button number under a skill to move it. Its changes (I, II, III) alter how it works: tap once to read, again to take.</div>'+arcFocusHtml(c,br)+`<div class="cols2">${treeOf(c).br[br].ids.map((id,n)=>arcRowHtml(c,id)).join('')}</div>`
    +`<div class="btn wide${spent>0&&c.gold>=cost?'':' dis'}" data-reset="1">${arcSure?'Tap again to reset every skill point':`Reset skill points (${cost?cost+'🪙':'free below level 10'})`}</div>`;}
function arcBind(c,box){const done=()=>{saveChar();renderSkills();buildSkillBar();};supBind(c,box,done);
  box.querySelectorAll('[data-rank]').forEach(b=>b.onclick=()=>{arcSure=false;if(arcRank(c,+b.dataset.rank)){refreshStats();done();}});
  box.querySelectorAll('[data-put]').forEach(b=>b.onclick=()=>{arcSure=false;const [id,k]=b.dataset.put.split(':').map(Number);if(arcPlace(c,id,k)){playSfx('click');done();}});
  box.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>{arcSure=false;const [id,t,j]=b.dataset.ch.split(':').map(Number),k=treeOf(c).ch[id][t][j].k;
    if(arcPrev===k&&arcPick(c,id,t,j)){arcPrev=null;playSfx('click');refreshStats();done();}else{arcPrev=k;renderSkills();}}); // first tap reads, second takes
  box.querySelectorAll('[data-reset]').forEach(b=>b.onclick=()=>{if(!arcSure){if(arcSpent(c)>0&&c.gold>=respecCost(c)){arcSure=true;renderSkills();}return;}arcSure=false;if(arcRespec(c))done();});}
