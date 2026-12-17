'use strict';
// Unique items: each one is a named item of a fixed type with 1–3 powers that change how a skill or the character
// plays (the random affixes still roll on top). act = the first act / base tier it can drop in, so later acts add
// stronger uniques to the pool. cls = whose skills the powers use (null: anyone). Class uniques only drop for that class.
// Live numbers for a power's card: "m" times your average hit (weapon damage with your current gear, level and
// damage bonuses, before crits), e.g. "20% weapon damage (≈34) per second".
const pwHit=m=>{const s=G.stats;return s?Math.max(1,Math.round((s.dmin+s.dmax)/2*s.levelMul*(1+s.dmg/100)*(1+s.spell/100)*m)):0;};
const pwLife=f=>G.stats?Math.round(G.stats.life*f):0;
const pwDet=(m,what)=>`${Math.round(m*100)}% weapon damage (≈${pwHit(m)})${what?' '+what:''}`;
// Fire powers hit every 0.5 s for this much of your weapon damage per hit.
const AURA_MULT=0.10,TRAIL_MULT=0.12,CINDER_MULT=0.14,WILD_MULT=0.20;
// Ignite (Pyre): a burning enemy takes this much weapon damage per second for IGNITE_T seconds.
const IGNITE_MULT=0.30,IGNITE_T=3;
// Boss trophy power numbers.
const BONE_KILLS=8,BONE_MULT=1.5,ASH_CH=0.35,ASH_MULT=0.4,ROT_MULT=0.3,ROT_MAX=6;
// v1.0.99 boss uniques: Ossuary Mantle, Tyrant's Stride, Plaguebearer's Locket, Rimebound Seal, Grasp of the Cinder King
const BONE_WARD=2,BONE_WARD_MAX=10,BONE_WARD_T=5,FURY_HITS=3,FURY_MUL=1.5,FURY_T=3,PLAGUE_CH=20,PLAGUE_ADD=10,PLAGUE_R=110,
  BITE_SLOW=0.3,BITE_MUL=1.2,EMBER_EVERY=4,EMBER_MULT=0.8,EMBER_R=70;
const HOOK_N=2,HOOK_R=200,CRY_ECHO=3,DOOR_MAX=10,DOOR_MULT=0.4,HOOK_KEEP=0.5;
const UPOW={
  twinCurse:{t:'Enemies can have 1 more of your Curses',d:()=>'2 Curses at once, more with the passive tree'},
  monkBell:{cls:'ashenmonk',t:'Ash Bell tolls 2 more times',d:()=>'Each toll wider than the last'},
  monkFeet:{cls:'ashenmonk',t:'If Flicker Step kills an enemy, it is ready again at once',d:()=>'It still costs Focus'},
  monkMind:{cls:'ashenmonk',t:'Your ember blast needs one attack fewer',d:()=>'Every 5th attack instead of every 6th'},
  monkKnot:{cls:'ashenmonk',t:'Your ember blast leaves fire on the ground',d:()=>pwDet(0.25,'to enemies standing in it, for 3s')},
  monkSilk:{cls:'ashenmonk',t:'Your ember blast wraps you in a barrier',d:()=>'Barrier of 15% of your Life, for 4s'},
  monkLast:{cls:'ashenmonk',t:'Thousand Palms lasts twice as long',d:()=>'6s instead of 3s'},
  duskLong:{cls:'duskblade',t:'You stay hidden 1.5s longer',d:()=>'3.5s after a dodge instead of 2s'},
  duskKill:{cls:'duskblade',t:'If your stealth crit kills, you are hidden again',d:()=>'As long as it keeps killing'},
  duskTraps:{cls:'duskblade',t:'You can have 2 more traps down at once',d:()=>'The oldest still goes first'},
  duskPoison:{cls:'duskblade',t:'Your stealth crit bursts with venom',d:()=>pwDet(1.1,'as Poison around the enemy')},
  duskWard:{cls:'duskblade',t:'Becoming hidden wraps you in a barrier',d:()=>'Barrier of 15% of your Life, for 4s'},
  duskNight:{cls:'duskblade',t:'Night of Knives lasts twice as long',d:()=>'10s instead of 5s'},
  lanceEcho:{cls:'stormlancer',t:"Lightning Throw's landing blast goes off a second time",d:()=>'0.6s later, same damage'},
  lanceRefund:{cls:'stormlancer',t:'If your thrown spear kills an enemy, Lightning Throw is ready again at once',d:()=>'It still costs Focus'},
  lanceFork:{cls:'stormlancer',t:'Static jumps to 3 more enemies',d:()=>pwDet(0.4,'to each')},
  lanceRod:{cls:'stormlancer',t:'Storm Call calls down 4 more bolts',d:()=>'They hit as hard as the others'},
  lanceWard:{cls:'stormlancer',t:'Lightning Throw wraps you in a barrier when you land',d:()=>'Barrier of 15% of your Life, for 4s'},
  lanceTempest:{cls:'stormlancer',t:'Tempest lasts twice as long',d:()=>'12s instead of 6s'},
  graveHarvest:{cls:'gravecaller',t:'Every body you blow up with Corpse Explosion gets up as a skeleton for 6s',d:()=>'Up to 4 at once'},
  graveExtra:{cls:'gravecaller',t:'Raise Dead raises one more skeleton',d:()=>'It bites as hard as the others'},
  graveBoom:{cls:'gravecaller',t:'Your skeletons explode when they fall',d:()=>'3 bites of damage to every enemy around it'},
  graveCold:{cls:'gravecaller',t:"Your skeletons' hits Chill enemies",d:()=>'25% slower for 1.5s'},
  graveShroud:{cls:'gravecaller',t:'You take 4% less damage for each skeleton with you',d:()=>'Up to 20% less, with 5 skeletons'},
  graveLegion:{cls:'gravecaller',t:'Monsters get back up twice as often, and stay twice as long',d:()=>'2 in 5 kills instead of 1 in 5, for 16s'},
  // v1.0.71 (G.sk: the skill a hit comes from, game.js)
  cleaveBleed:{cls:'warden',t:'Cleave makes every enemy it hits bleed',d:()=>`Bleeds for ${pwHit(0.8/3*(1+0.12*(pwRank(skId('cleave'))-1)))} per second for 3s`},
  warcryShield:{cls:'warden',t:'War Cry also raises a barrier that soaks damage for 6s',d:()=>`Absorbs ${pwLife(0.25)} damage (25% of your Life)`},
  leapFire:{cls:'warden',t:'Leap Slam leaves burning ground where you land',d:()=>pwDet(0.35*2,'per second for 3s')},
  whirlCrit:{cls:'warden',t:'Whirlwind hits always crit',d:()=>`Every spin hit is a crit: ${pwHit((0.5+0.07*(pwRank(skId('whirlwind'))-1))*(1+(G.stats?G.stats.critd:50)/100))} each`},
  shatterArmor:{cls:'warden',t:'Earthshatter breaks armour: enemies it hits take 25% more damage for 5s',d:()=>'+25% damage taken for 5 seconds'},
  // v1.0.188: second traits for Warden uniques (effects below: bleedHook, doorBlock, doorRelease; cryEcho in skills.js tryCast)
  bleedHook:{cls:'warden',t:`A bleeding enemy that dies passes half its Bleed to up to ${HOOK_N} enemies nearby and hooks them toward where it fell`,d:()=>`Reaches ${HOOK_R/TILE|0} tiles (heavy monsters are dragged half as far, bosses a quarter)`},
  cryEcho:{cls:'warden',t:`War Cry echoes ${CRY_ECHO} seconds later: its damage boost runs longer, with a little more healing and Fury`,d:()=>'Boost lasts at least 4.5s more · heals 8% of your Life · 10 Fury'},
  doorCharge:{cls:'warden',t:`Each block charges the door (up to ${DOOR_MAX}). Your next Leap Slam releases it all in a huge blast`,d:()=>pwDet(DOOR_MULT,`per charge · ${G.p&&G.p.doorN||0}/${DOOR_MAX} charges, ≈${pwHit(DOOR_MULT*DOOR_MAX)} when full`)},
  boltChain:{cls:'arcanist',t:'Arcane Bolt jumps to a second enemy',d:()=>pwDet(0.6*(0.95+0.12*(pwRank(skId('arcane_bolt'))-1)),'to the next enemy within 220')},
  novaSpikes:{cls:'arcanist',t:'Frost Nova also fires 8 ice shards outward',d:()=>pwDet(0.5+0.05*(pwRank(skId('frost_nova'))-1),'per shard')},
  meteorShower:{cls:'arcanist',t:'Meteor calls down 3 smaller meteors around it',d:()=>pwDet(0.4*(3.8+0.45*(pwRank(skId('meteor'))-1)),'each, a moment later')},
  chainBlast:{cls:'arcanist',t:"Chain Lightning's last jump explodes",d:()=>pwDet(1.5*(1.25+0.15*(pwRank(skId('chain_lightning'))-1)),'in a small area')},
  manaShield:{cls:'arcanist',t:'25% of damage you take is paid with Mana instead',d:()=>`Up to 25% of each hit, while you have ${G.stats?Math.round(G.stats.res*0.1):10}+ Mana`},
  soulHarvest:{cls:null,t:'Each kill gives a Soul (up to 10): +2% damage per Soul; they fade one by one without kills',d:()=>'Up to +20% damage at 10 Souls; one fades each second after 4s without a kill'},
  thornBurst:{cls:null,t:'When you are hit, thorns burst from you (once a second)',d:()=>pwDet(0.6,'to every enemy around you')},
  arcaneFan:{cls:'arcanist',t:'Arcane Bolt fires two more bolts in a fan',d:()=>pwDet(0.6*(0.95+0.12*(pwRank(skId('arcane_bolt'))-1)),'per extra bolt')},
  shockwave:{cls:'warden',t:'When Cleave hits an enemy, it fires a shockwave forward that passes through enemies',d:()=>pwDet(0.6*(1+0.12*(pwRank(skId('cleave'))-1)),'to every enemy it passes (no hit, no shockwave)')},
  pull:{cls:'warden',t:'Whirlwind pulls nearby enemies in',d:()=>'Pulls from almost 3× Whirlwind\'s reach, 4 times per second (heavy monsters half as far, bosses a quarter)'},
  bloodleap:{cls:'warden',t:'Leap Slam has no cooldown but costs 8% of your Life instead of Fury',d:()=>`Costs ${pwLife(0.08)} Life per leap now · `+pwDet(1.8+0.22*(pwRank(skId('leap_slam'))-1),'and stuns')},
  counter:{cls:'warden',t:'Blocking an attack releases a shockwave around you',d:()=>pwDet(0.9,'to enemies around you')},
  quake:{cls:'warden',t:'Leap Slam sets off Earthshatter where you land',d:()=>pwDet(3.2+0.4*(pwRank(skId('earthshatter'))-1),'in a wide area, stuns')},
  faultline:{cls:'warden',t:'Earthshatter cooldown is halved',d:()=>{const c=SKILLS.warden[4].cd*(1-(G.stats.cdr||0)/100);return `Cooldown ${c.toFixed(1)}s → ${(c/2).toFixed(1)}s · `+pwDet(3.2+0.4*(pwRank(skId('earthshatter'))-1),'per quake');}},
  split:{cls:'arcanist',t:'Fireball splits into 3',d:()=>'3 fireballs, each '+pwDet(0.55*(1.7+0.22*(pwRank(skId('fireball'))-1)),'in an area')+' (one normal Fireball: '+pwHit(1.7+0.22*(pwRank(skId('fireball'))-1))+')'},
  frostward:{cls:'arcanist',t:'Frost Nova casts itself when you are hit (every 4s at most)',d:()=>pwDet(0.8+0.1*(pwRank(skId('frost_nova'))-1),'to enemies around you, freezes')},
  endless:{cls:'arcanist',t:'Chain Lightning never stops bouncing while you have over 50% Mana',d:()=>`Up to 30 jumps instead of ${Math.min(8,3+Math.floor((pwRank(skId('chain_lightning'))-1)/2))}, each `+pwDet(1.25+0.15*(pwRank(skId('chain_lightning'))-1),'')},
  skyfall:{cls:'arcanist',t:'A Meteor falls on a nearby enemy every 8s',d:()=>pwDet(3.8+0.45*(pwRank(skId('meteor'))-1),'on impact')+' · then '+pwDet(2*(0.3+0.04*(pwRank(skId('meteor'))-1)),'per second for 3s')},
  blast:{cls:'arcanist',t:'Arcane Bolt explodes on impact',d:()=>'The explosion deals '+pwDet(0.95+0.12*(pwRank(skId('arcane_bolt'))-1),'to every enemy around the hit')},
  homing:{cls:'arcanist',t:'Arcane Bolts seek out enemies',d:()=>'Bolts curve toward the nearest enemy (same damage: '+pwDet(0.95+0.12*(pwRank(skId('arcane_bolt'))-1),'')+')'},
  burnAura:{t:'Burning aura: enemies close to you take fire damage',d:()=>pwDet(2*AURA_MULT,'per second to each enemy close to you')},
  lastBreath:{t:'Dropping below 30% Life heals you for 30% and blasts enemies away (every 30s at most)',d:()=>`Heals ${pwLife(0.3)} Life · blast `+pwDet(0.5,'to enemies around you')},
  fireTrail:{t:'You leave a trail of fire that burns enemies',d:()=>pwDet(2*TRAIL_MULT,'per second to enemies in the fire')},
  potionReset:{t:'Drinking a potion resets all your skill cooldowns',d:()=>`Each potion also heals ${pwLife(0.45)} Life (45%)`},
  ouroboros:{t:'Skills have a 30% chance not to go on cooldown',d:()=>'About 3 of every 10 skill casts are ready again at once (not the basic attack)'},
  // set bonus powers
  cinderCleave:{cls:'warden',t:'Cleave leaves burning ground',d:()=>pwDet(2*CINDER_MULT,'per second to enemies on it')},
  shatter:{cls:'arcanist',t:'Frozen enemies explode into ice shards when they die',d:()=>'8 shards, each '+pwDet(0.6,'')},
  stormweave:{cls:'arcanist',t:'Chain Lightning bounces 4 extra times',d:()=>{const n=Math.min(8,3+Math.floor((pwRank(skId('chain_lightning'))-1)/2));return `${n} → ${n+4} enemies, each `+pwDet(1.25+0.15*(pwRank(skId('chain_lightning'))-1),'');}},
  oathspin:{cls:'warden',t:'Whirlwind lasts twice as long',d:()=>{const t=2+0.1*(pwRank(skId('whirlwind'))-1);return `${t.toFixed(1)}s → ${(2*t).toFixed(1)}s of spinning, `+pwDet(0.5+0.07*(pwRank(skId('whirlwind'))-1),'4 times per second');}},
  veilCrit:{t:'Critical hits heal you for 1% of your Life',d:()=>`${pwLife(0.01)} Life per critical hit (${Math.round(G.stats.crit)}% crit chance)`},
  // Runebind powers (each pairs with a unique: see COMBOS)
  ignite:{t:'Your hits set enemies on fire',d:()=>pwDet(IGNITE_MULT,`per second for ${IGNITE_T}s (a new hit renews the fire)`)},
  bloodrage:{t:'Below 50% Life you deal 25% more damage, and every kill heals 2% Life',d:()=>`+25% damage below ${pwLife(0.5)} Life · ${pwLife(0.02)} Life per kill`},
  stormbeat:{t:'Critical hits take 0.25s off all your skill cooldowns',d:()=>`${Math.round(G.stats.crit)}% crit chance · at most 4 times per second`},
  cometDash:{t:'Your dodge ends in a fiery impact',d:()=>pwDet(1.2,'to enemies where you land')},
  // set power (Bulwark of the Hollow King; its own shield means it can't meet The Last Door)
  kingsWrath:{cls:'warden',t:'Blocking an attack gives you 30% more damage for 3s',d:()=>`${Math.round(G.stats.block)}% block chance · +30% damage for 3s after each block`},
  coreFlare:{t:'Every 5s a Core Flare erupts around you, burning nearby enemies',d:()=>pwDet(1.6,'around you')+' · then '+pwDet(0.4,'per second for 2s')},
  // boss trophy powers (each only on its act boss's own unique: see BOSS_LOOT)
  boneNova:{t:`Every ${BONE_KILLS} kills, a Bone Nova bursts from you`,d:()=>pwDet(BONE_MULT,`to every enemy around you · ${G.p&&G.p.boneN||0}/${BONE_KILLS} kills`)},
  ashChain:{t:`${Math.round(ASH_CH*100)}% of your hits lash a second enemy nearby with a chain of ash`,d:()=>pwDet(ASH_MULT,'to the second enemy')},
  rotBurst:{t:'Enemies you kill burst into a rot cloud that eats at other enemies',d:()=>pwDet(2*ROT_MULT,'per second for 3s in the cloud')+` · up to ${ROT_MAX} clouds`},
  rimeSkin:{t:'An enemy that hits you is frozen solid (each enemy every 4s at most)',d:()=>'Frozen for 1.5s (bosses 0.5s): frozen enemies can\'t move or attack. After thawing they can\'t be frozen for a while'},
  boneWard:{t:`Each kill adds a bone shard: ${BONE_WARD}% less damage taken per shard, up to ${BONE_WARD_MAX}; they fade ${BONE_WARD_T}s after your last kill`,d:()=>{const n=G.p&&G.p.wardT>0?G.p.wardN||0:0;return `Up to ${BONE_WARD*BONE_WARD_MAX}% less damage · now ${n} shards (${BONE_WARD*n}%)`;}},
  dodgeFury:{t:`After you dodge, your next ${FURY_HITS} hits deal ${Math.round((FURY_MUL-1)*100)}% more damage (for ${FURY_T}s)`,d:()=>`${G.p&&G.p.dfT>0?G.p.dfN||0:0} empowered hits left`},
  plagueSpread:{t:`Adds ${PLAGUE_ADD}% damage as Poison, +${PLAGUE_CH}% chance to Poison, and a poisoned enemy that dies passes its poison to every enemy nearby`,d:()=>`Spreads to enemies within ${PLAGUE_R / TILE | 0} tiles`},
  coldBite:{t:`Your hits Chill enemies (${Math.round(BITE_SLOW*100)}% slower), and Chilled or Frozen enemies take ${Math.round((BITE_MUL-1)*100)}% more damage from you`,d:()=>`Chilled for 2s (${Math.round(BITE_SLOW*100)}% slower) · +${Math.round((BITE_MUL-1)*100)}% damage to them · this Chill never builds a Freeze on its own`},
  emberStrike:{t:`Every ${EMBER_EVERY}th hit erupts in fire around its target`,d:()=>pwDet(EMBER_MULT,`to enemies around the target · ${G.p&&G.p.emberN||0}/${EMBER_EVERY}`)},
  // v1.0.133: the Ranger's (hooks in ranger.js, skills.js Arrow Shot, game.js shoot/projectiles/tryDodge, subclasses.js arrowMul)
  ricochet:{cls:'ranger',t:"Arrow Shot's arrows ricochet to another enemy nearby",d:()=>pwDet(0.6*(1+0.12*(pwRank(skId('arrow_shot'))-1)),'to the next enemy within 250')},
  wolfFang:{cls:'ranger',t:"Your wolf's bites make enemies Bleed, and it has 30% more Life",d:()=>`Bleeds for 80% of each bite over 3s · +30% wolf Life`},
  rainFollow:{cls:'ranger',t:'Rain of Arrows follows you, and lasts 1s longer',d:()=>`${RAIN_T+1}s of volleys around you, each `+pwDet(0.6+0.07*(pwRank(skId('rain_of_arrows'))-1),'')},
  trapChain:{cls:'ranger',t:'A trap that springs sets off your other traps within 250',d:()=>`Up to ${TRAP_MAX*2} traps at once with Cluster Traps, all in one go`},
  arrowMark:{cls:'ranger',t:'Your arrows Mark enemies for 2s: Marked enemies take 10% more damage',d:()=>'+10% damage taken for 2s (a Hawk\'s Mark is stronger and wins)'},
  dodgeCaltrops:{cls:'ranger',t:'Your dodge leaves caltrops behind',d:()=>pwDet(0.4,'twice a second for 3s, and 50% slower enemies')},
  thunderShot:{cls:'ranger',t:'Every 5th arrow that hits calls down lightning on its target',d:()=>pwDet(2,`· ${G.p&&G.p.tsN||0}/5 arrows`)},
  heartseek:{cls:'ranger',t:'Your arrows curve toward enemies and deal 40% more damage to enemies above 90% Life',d:()=>'+40% damage while the enemy has over 90% Life'},
  wildHunt:{cls:'ranger',t:'Your wolf and hawk deal 60% more damage, and you gain 3 Focus whenever one of them hits',d:()=>'+60% pet damage · +3 Focus a pet hit'},
  kingsPyre:{t:'Each kill stokes the Pyre: +3% damage per stack, up to 10 stacks; they fade 4s after your last kill',d:()=>`Up to +30% damage · now ${G.p&&G.p.pyreT>0?G.p.pyreN||0:0} stacks (+${3*(G.p&&G.p.pyreT>0?G.p.pyreN||0:0)}%)`}
};
// Combos: a unique and a Runebind (or set) with matching powers do something extra when both are worn.
const COMBOS=[
  {a:'burnAura',b:'ignite',name:'Bonfire',t:'Your burning aura also sets enemies on fire',d:()=>'Enemies near you take '+pwDet(2*AURA_MULT+IGNITE_MULT,'per second in total')},
  {a:'lastBreath',b:'bloodrage',name:'Second Wind',t:'Last Breath recharges in 20s instead of 30s, and Bloodrage stays on for 5s after it'},
  {a:'ouroboros',b:'stormbeat',name:'Eye of the Storm',t:'When a skill comes back free, your other skills\' cooldowns drop by 1s'},
  {a:'fireTrail',b:'cometDash',name:'Wildfire',t:'Your dodge impact leaves burning ground for 3s',d:()=>pwDet(2*WILD_MULT,'per second')}
];
const combo=n=>{const C=COMBOS.find(x=>x.name===n);return !!C&&hasPw(C.a)&&hasPw(C.b);};
// Which item gives a power (for "with Pyre" on a card): a unique, a Runebind or a set.
function pwSource(k){for(const u in UNIQUES)if(UNIQUES[u].pw.includes(k))return UNIQUES[u].name;
  if(typeof RUNEBINDS!=='undefined')for(const r in RUNEBINDS)if((RUNEBINDS[r].pw||[]).includes(k))return RUNEBINDS[r].name+' (rune word)';
  for(const s in SETS)if(SETS[s].full.some(f=>f.pw===k))return SETS[s].name+' (full set)';return '?';}
const UNIQUES={
  secondword:{name:'The Second Word',type:'amulet',cls:null,act:2,pw:['twinCurse']}, // v1.0.262
  // v1.0.241: 28 more. pw is filled in by traits.js (main power first, then the second trait). diff: 1 Nightmare and up, 2 Hell.
  widowlantern:{name:"Widow's Lantern",type:'amulet',cls:"gravecaller",act:3,pw:[]},
  bonewhisper:{name:"Bonewhisper",type:'weapon',wt:'skullwand',cls:"gravecaller",act:2,pw:[]},
  sexton:{name:"The Gravedigger's Cord",type:'belt',cls:"gravecaller",act:5,diff:1,pw:[]},
  returningpoint:{name:"The Returning Point",type:'weapon',wt:'spear',cls:"stormlancer",act:3,pw:[]},
  rainmaker:{name:"Rainmaker",type:'helm',cls:"stormlancer",act:2,pw:[]},
  grounding:{name:"The Grounding",type:'gloves',cls:"stormlancer",act:5,diff:2,pw:[]},
  hollowgong:{name:"Hollow Gong",type:'weapon',wt:'quarterstaff',cls:"ashenmonk",act:3,pw:[]},
  cinderprayer:{name:"Cinder Prayer",type:'amulet',cls:"ashenmonk",act:2,pw:[]},
  ashentongue:{name:"Ashen Tongue",type:'gloves',cls:"ashenmonk",act:5,diff:2,pw:[]},
  crowbargain:{name:"Crow's Bargain",type:'weapon',wt:'hornbow',cls:"ranger",act:2,pw:[]},
  patience:{name:"Patience",type:'gloves',cls:"ranger",act:3,pw:[]},
  lastword:{name:"The Last Word",type:'quiver',cls:"ranger",act:5,diff:1,pw:[]},
  stubborndoor:{name:"The Stubborn Door",type:'shield',cls:"warden",act:2,pw:[]},
  widowmaker:{name:"Widowmaker",type:'weapon',wt:'executioner',cls:"warden",act:4,pw:[]},
  longreach:{name:"The Long Reach",type:'weapon',wt:'halberd',cls:"warden",act:5,diff:2,pw:[]},
  candle:{name:"Candle of Both Ends",type:'weapon',wt:'crystalstaff',cls:"arcanist",act:3,pw:[]},
  frozenclock:{name:"The Frozen Clock",type:'amulet',cls:"arcanist",act:2,pw:[]},
  voidsong:{name:"Voidsong",type:'weapon',wt:'voidstaff',cls:"arcanist",act:5,diff:2,pw:[]},
  borrowedcrown:{name:"The Borrowed Crown",type:'helm',cls:null,act:4,pw:[]},
  miserteeth:{name:"Miser's Teeth",type:'amulet',cls:null,act:3,pw:[]},
  breakfast:{name:"Second Breakfast",type:'belt',cls:null,act:1,pw:[]},
  glasspromise:{name:"Glass Promise",type:'ring',cls:null,act:2,pw:[]},
  pilgrim:{name:"Pilgrim's Soles",type:'boots',cls:null,act:1,pw:[]},
  butterfingers:{name:"Butterfingers",type:'gloves',cls:null,act:2,pw:[]},
  understudy:{name:"The Understudy",type:'ring',cls:null,act:4,pw:[]},
  thundercoat:{name:"Thundercoat",type:'body',kind:'leather',cls:null,act:3,pw:[]},
  hangmanknot:{name:"Hangman's Knot",type:'belt',cls:null,act:5,diff:1,pw:[]},
  lastpage:{name:"The Last Page",type:'amulet',cls:null,act:5,diff:2,pw:[]},
  // v1.0.268: the Duskblade's own (effects: duskblade.js; second traits: traits.js)
  secondsilence:{name:'Second Silence',type:'weapon',wt:'dagger',cls:'duskblade',act:1,pw:['duskKill']},
  unseenface:{name:'The Unseen Face',type:'helm',cls:'duskblade',act:2,pw:['duskLong']},
  tinkerfingers:{name:"Tinker's Fingers",type:'gloves',cls:'duskblade',act:3,pw:['duskTraps']},
  widowkiss:{name:"Widow's Kiss",type:'ring',cls:'duskblade',act:3,pw:['duskPoison']},
  nightskin:{name:'Nightskin',type:'body',kind:'leather',cls:'duskblade',act:4,pw:['duskWard']},
  lastlight:{name:'Last Light',type:'weapon',wt:'dagger',cls:'duskblade',act:5,boss:4,strong:1,pw:['duskNight']},
  // v1.0.237: the Ashen Monk's own (effects: ashenmonk.js; second traits: traits.js)
  morningbell:{name:'The Morning Bell',type:'weapon',wt:'quarterstaff',cls:'ashenmonk',act:1,pw:['monkBell']},
  ashfeet:{name:'Ashfoot Wraps',type:'boots',cls:'ashenmonk',act:2,pw:['monkFeet']},
  quietmind:{name:'The Quiet Mind',type:'helm',cls:'ashenmonk',act:3,pw:['monkMind']},
  prayerknot:{name:'Prayer Knot',type:'ring',cls:'ashenmonk',act:3,pw:['monkKnot']},
  cindersilk:{name:'Cindersilk',type:'body',kind:'robe',cls:'ashenmonk',act:4,pw:['monkSilk']},
  lastember:{name:'The Last Ember',type:'weapon',wt:'quarterstaff',cls:'ashenmonk',act:5,boss:4,strong:1,pw:['monkLast']},
  // v1.0.236: the Stormlancer's own (effects: stormlancer.js; second traits: traits.js)
  skyneedle:{name:'Skyneedle',type:'weapon',wt:'spear',cls:'stormlancer',act:1,pw:['lanceEcho']},
  galesteps:{name:'Galesteps',type:'boots',cls:'stormlancer',act:2,pw:['lanceRefund']},
  thunderbrow:{name:'Thunderbrow',type:'helm',cls:'stormlancer',act:3,pw:['lanceFork']},
  conductor:{name:'The Conductor',type:'ring',cls:'stormlancer',act:3,pw:['lanceRod']},
  stormhide:{name:'Stormhide',type:'body',kind:'leather',cls:'stormlancer',act:4,pw:['lanceWard']},
  heavensplit:{name:'Heavensplitter',type:'weapon',wt:'spear',cls:'stormlancer',act:5,boss:4,strong:1,pw:['lanceTempest']},
  // v1.0.235: the Gravecaller's own (effects: gravecaller.js; second traits: traits.js)
  marrowbook:{name:'The Marrow Codex',type:'focus',kind:'tome',cls:'gravecaller',act:1,pw:['graveHarvest']},
  gravespade:{name:"The Gravedigger's Due",type:'weapon',wt:'staff',cls:'gravecaller',act:2,pw:['graveExtra']},
  charnelcrown:{name:'Crown of the Charnel King',type:'helm',cls:'gravecaller',act:3,pw:['graveBoom']},
  coldhands:{name:'Cold Hands',type:'ring',cls:'gravecaller',act:3,pw:['graveCold']},
  unburied:{name:'Shroud of the Unburied',type:'body',kind:'robe',cls:'gravecaller',act:4,pw:['graveShroud']},
  finalbell:{name:'The Final Bell',type:'weapon',wt:'wand',cls:'gravecaller',act:5,boss:4,strong:1,pw:['graveLegion']},
  // v1.0.72: map uniques, only from maps (boss 'map': Sigil Tier mt and up) or a Citadel's guardian (boss 'ash'/'frost'/'rot');
  // each combines two existing powers (like the Hollow Sun's), never dropping anywhere else
  gravecaller:{name:"Gravecaller's Maul",type:'weapon',wt:'maul',cls:'warden',act:5,boss:'map',mt:6,pw:['quake','bloodrage']},
  stormguard:{name:'Stormguard Bulwark',type:'shield',cls:'warden',act:5,boss:'map',mt:6,pw:['counter','stormbeat']},
  riftwalker:{name:'Riftwalker Greaves',type:'boots',cls:null,act:5,boss:'map',mt:11,strong:1,pw:['cometDash','fireTrail']},
  ashwarden:{name:"The Ashen Warden's Visor",type:'helm',cls:'warden',act:5,boss:'ash',pw:['burnAura','cinderCleave']},
  voidprism:{name:'Prism of the Void',type:'focus',kind:'orb',cls:'arcanist',act:5,boss:'map',mt:6,pw:['split','homing']},
  glacierheart:{name:"Glacier's Heart",type:'body',kind:'robe',cls:'arcanist',act:5,boss:'map',mt:11,strong:1,pw:['frostward','shatter']},
  rimecrown:{name:"The Rime Sentinel's Crown",type:'helm',cls:'arcanist',act:5,boss:'frost',pw:['rimeSkin','skyfall']},
  endlessnight:{name:'Ring of the Endless Night',type:'ring',cls:null,act:5,boss:'map',mt:6,pw:['veilCrit','ignite']},
  matrongirdle:{name:"The Matron's Rotting Girdle",type:'belt',cls:null,act:5,boss:'rot',pw:['rotBurst','potionReset']},
  // v1.0.169: the top of the Atlas: only from Sigil Tier 13+ maps, one per class, each joining its class's two strongest powers
  emberthrone:{name:'Crown of the Ember Throne',type:'helm',cls:'warden',act:5,boss:'map',mt:13,strong:1,pw:['whirlCrit','bloodrage']},
  starfall:{name:'Starfall Mantle',type:'body',kind:'robe',cls:'arcanist',act:5,boss:'map',mt:13,strong:1,pw:['meteorShower','frostward']},
  skyreaver:{name:'Skyreaver',type:'weapon',wt:'greatbow',cls:'ranger',act:5,boss:'map',mt:13,strong:1,pw:['heartseek','thunderShot']},
  cartographer:{name:"The Cartographer's Eye",type:'amulet',cls:null,act:5,boss:'map',mt:11,strong:1,pw:['ouroboros','ashChain']},
  // v1.0.71: thirteen more, one new power each
  butcher:{name:"The Butcher's Hook",type:'weapon',wt:'axe',cls:'warden',act:2,boss:1,pw:['cleaveBleed','bleedHook']},
  warlord:{name:"Warlord's Visage",type:'helm',cls:'warden',act:3,boss:2,pw:['warcryShield','cryEcho']},
  emberfall:{name:'Emberfall Sabatons',type:'boots',cls:'warden',act:4,pw:['leapFire']},
  cyclone:{name:'Cyclone Edge',type:'weapon',wt:'greatsword',cls:'warden',act:4,boss:3,strong:1,pw:['whirlCrit']},
  quakeplate:{name:'Quakeplate',type:'body',kind:'plate',cls:'warden',act:3,pw:['shatterArmor']},
  echoes:{name:'Wand of Echoes',type:'weapon',wt:'wand',cls:'arcanist',act:1,boss:0,pw:['boltChain']},
  winter:{name:'Tome of Endless Winter',type:'focus',kind:'tome',cls:'arcanist',act:2,pw:['novaSpikes']},
  starcaller:{name:'Starcaller',type:'weapon',wt:'staff',cls:'arcanist',act:4,boss:3,strong:1,pw:['meteorShower']},
  stormband:{name:'Band of the Stormfront',type:'ring',cls:'arcanist',act:3,pw:['chainBlast']},
  sorrows:{name:'Mantle of Sorrows',type:'body',kind:'robe',cls:'arcanist',act:4,pw:['manaShield']},
  soulcage:{name:'Soulcage Pendant',type:'amulet',cls:null,act:3,pw:['soulHarvest']},
  briar:{name:'The Briar Coat',type:'body',kind:'leather',cls:null,act:2,pw:['thornBurst']},
  ninth:{name:'Edge of the Ninth Circle',type:'weapon',wt:'spellblade',cls:'arcanist',act:2,boss:1,pw:['arcaneFan']},
  // the Hollow Sun's own (pinnacle.js): three powers each, never anywhere else
  dawnbreaker:{name:'Dawnbreaker',type:'weapon',wt:'greatsword',cls:'warden',act:5,boss:'sun',strong:1,pw:['cinderCleave','kingsWrath','coreFlare']},
  eclipseaegis:{name:'Aegis of the Eclipse',type:'shield',cls:'warden',act:5,boss:'sun',strong:1,pw:['counter','rimeSkin','lastBreath']},
  hollowheart:{name:'Heart of the Hollow Sun',type:'weapon',wt:'staff',cls:'arcanist',act:5,boss:'sun',strong:1,pw:['skyfall','stormweave','coreFlare']},
  corona:{name:'The Last Corona',type:'amulet',cls:null,act:5,boss:'sun',strong:1,pw:['burnAura','kingsPyre','ignite']},
  tremorblade:{name:'Tremorblade',type:'weapon',wt:'sword',cls:'warden',act:1,boss:0,pw:['shockwave']},
  maelstrom:{name:'Maelstrom Grips',type:'gloves',cls:'warden',act:2,pw:['pull']},
  bloodleap:{name:'Bloodleap Greaves',type:'boots',cls:'warden',act:3,pw:['bloodleap']},
  lastdoor:{name:'The Last Door',type:'shield',cls:'warden',act:4,pw:['counter','doorCharge']},
  worldbreaker:{name:'Worldbreaker',type:'weapon',wt:'maul',cls:'warden',act:5,boss:4,strong:1,pw:['quake','faultline']},
  scattering:{name:'Orb of Scattered Flame',type:'focus',kind:'orb',cls:'arcanist',act:1,pw:['split']},
  rimeheart:{name:'Rimeheart Vestment',type:'body',kind:'robe',cls:'arcanist',act:2,pw:['frostward']},
  stormcaller:{name:'Stormcaller',type:'weapon',wt:'rod',cls:'arcanist',act:3,boss:2,pw:['endless']},
  fallingsky:{name:'Eye of the Falling Sky',type:'helm',cls:'arcanist',act:4,pw:['skyfall']},
  litany:{name:'Litany of Ash',type:'weapon',wt:'demonstaff',cls:'arcanist',act:5,boss:4,strong:1,pw:['blast','homing']},
  coalheart:{name:'Coal Heart',type:'ring',cls:null,act:1,pw:['burnAura']},
  deepheart:{name:'Heart of the Deep',type:'amulet',cls:null,act:2,pw:['lastBreath']},
  ashwalker:{name:'Ashwalker Treads',type:'boots',cls:null,act:3,pw:['fireTrail']},
  alchemist:{name:'Coil of the Alchemist',type:'belt',cls:null,act:4,pw:['potionReset']},
  ouroboros:{name:'Ouroboros Loop',type:'ring',cls:null,act:5,strong:1,pw:['ouroboros']},
  // boss trophies: boss = act index; only that act's boss drops them (any cycle), never other monsters or the shop
  varrokcrown:{name:"Varrok's Hollow Crown",type:'helm',cls:null,act:1,boss:0,pw:['boneNova']},
  tyrantchain:{name:'Shackles of the Ash Tyrant',type:'gloves',cls:null,act:2,boss:1,pw:['ashChain']},
  rotbrood:{name:'Brood of the Rot Mother',type:'ring',cls:null,act:3,boss:2,pw:['rotBurst']},
  frozenshard:{name:'Shard of the Frozen King',type:'amulet',cls:null,act:4,boss:3,pw:['rimeSkin']},
  cinderbrand:{name:'Brand of the Cinder King',type:'belt',cls:null,act:5,boss:4,pw:['kingsPyre']},
  // v1.0.99: one more of its own per act boss (each act boss's table: its trophy, these, and a Warden and an Arcanist unique)
  ossuary:{name:'Ossuary Mantle',type:'body',kind:'plate',cls:null,act:1,boss:0,pw:['boneWard']},
  tyrantstride:{name:"Tyrant's Stride",type:'boots',cls:null,act:2,boss:1,pw:['dodgeFury']},
  plaguelocket:{name:"Plaguebearer's Locket",type:'amulet',cls:null,act:3,boss:2,pw:['plagueSpread']},
  rimeseal:{name:'Rimebound Seal',type:'ring',cls:null,act:4,boss:3,pw:['coldBite']},
  cindergrasp:{name:'Grasp of the Cinder King',type:'gloves',cls:null,act:5,boss:4,pw:['emberStrike']},
  // v1.0.133: the Ranger's: one for each act boss, three that drop anywhere
  thornspine:{name:'Thornspine Longbow',type:'weapon',wt:'longbow',cls:'ranger',act:1,boss:0,pw:['ricochet']},
  wolfmother:{name:"The Wolfmother's Fang",type:'amulet',cls:'ranger',act:2,boss:1,pw:['wolfFang']},
  endlessrain:{name:'Quiver of Endless Rain',type:'quiver',cls:'ranger',act:3,boss:2,pw:['rainFollow']},
  stormstring:{name:'Stormstring',type:'weapon',wt:'recurve',cls:'ranger',act:4,boss:3,strong:1,pw:['thunderShot']},
  heartseeker:{name:'Heartseeker',type:'weapon',wt:'greatbow',cls:'ranger',act:5,boss:4,strong:1,pw:['heartseek']},
  snaretooth:{name:'Snaretooth Grips',type:'gloves',cls:'ranger',act:2,pw:['trapChain']},
  falconer:{name:"Falconer's Hood",type:'helm',cls:'ranger',act:3,pw:['arrowMark']},
  galeforce:{name:'Galeforce Treads',type:'boots',cls:'ranger',act:4,pw:['dodgeCaltrops']}
};
// Act boss drop tables (v1.0.99, like Diablo 2 / PoE2 bosses): BOSS_LOOT[act] = the uniques only that act's boss drops
// (any cycle; never other monsters, the shop or the set/unique guarantee). Each kill: BOSS_UQ_CH for one of them,
// picked among those your class can use (class uniques only for their class); and BOSS_SET_CH for a set piece.
const BOSS_LOOT=[0,1,2,3,4].map(a=>Object.keys(UNIQUES).filter(k=>UNIQUES[k].boss===a));
const BOSS_UQ_CH=0.4,BOSS_SET_CH=0.15;
// Powers that do nothing without a class-only skill (gemdefs.js GEM_OWN): nothing built on one drops for a class that
// can't cut that skill. Powers that cast the skill by themselves (skyfall, quake) work for anyone and are not listed.
const POW_NEEDS={whirlCrit:'whirlwind',pull:'whirlwind',oathspin:'whirlwind',eyeOfStorm:'whirlwind',riptide:'whirlwind',swornResolve:'whirlwind',
  shatterArmor:'earthshatter',faultline:'earthshatter',rubble:'earthshatter',meteorShower:'meteor',chainBlast:'chain_lightning',endless:'chain_lightning',stormweave:'chain_lightning'};
const powOk=(p,cls)=>!POW_NEEDS[p]||gemCanCut({cls},POW_NEEDS[p]);
const uqOk=(k,cls)=>(UNIQUES[k].diff||0)<=diffHere()&&powOk(UNIQUES[k].pw[0],cls);
const setOk=(S,cls)=>(S.diff||0)<=diffHere()&&(S.bonus||[]).flatMap(b=>b[1]||[]).concat(S.full||[]).every(a=>!a||!a.pw||powOk(a.pw,cls));
const bossLootFor=(a,cls)=>(BOSS_LOOT[a]||[]).filter(k=>uqOk(k,cls)).filter(k=>!UNIQUES[k].cls||UNIQUES[k].cls===cls||UNIQUES[k].cls===kin(cls));
// ---------- set items (rarity 5, green) ----------
// A set has 2–6 pieces in any slots. Each piece is a named item with its own fixed stat list (values rolled, like a
// unique's affixes). Wearing n different pieces of a set turns on, in green:
//   SETS[k].bonus  partial set bonuses [[n, stats]], for 2 .. pieces-1 worn
//   SETS[k].full   the full set bonus, with every piece worn
//   SET_ITEMS[i].sb  a piece's own set lines [[n, stats]]: only while that piece and n pieces of its set are worn
// aura = 'r,g,b' colour of the full-set aura in the dungeon, matching the set's theme.
// act/cls work like uniques: the act is also the first base tier it comes in. Sets whose full bonus is a power
// (the stronger ones) start in act 3 or later. zone:5 = only drops while in act 5 (and from the act 5 boss).
// act/cls work like uniques. Stat keys are affix keys, or the set-only ones in SET_STAT; {pw:key} grants a power (UPOW).
const SET_STAT={gold:'+{v}% Gold Found',rarity:'+{v}% Item Rarity'};
const SETS={
  wanderer:{aura:'255,206,72',name:"Wanderer's Fortune",cls:null,act:1,items:['wfband','wfsash'],bonus:[],full:[{k:'gold',v:20},{k:'rarity',v:25}]},
  cinderguard:{aura:'255,140,40',name:'Cinderguard Vow',cls:'warden',act:3,items:['cgblade','cgseal','cgplate','cgtreads','cggrips'],
    bonus:[[2,[{k:'dmg',v:15},{k:'loh',v:4}]]],full:[{pw:'cinderCleave'}]},
  hollowking:{aura:'140,255,215',name:'Bulwark of the Hollow King',cls:'warden',act:3,items:['hkcrown','hkpendant','hkaegis'],
    bonus:[[2,[{k:'block',v:8},{k:'armor',v:40}]]],full:[{pw:'kingsWrath'}]},
  frostbound:{aura:'150,225,255',name:'Frostbound Regalia',cls:'arcanist',act:4,items:['fbstaff','fbcirclet','fbrobe','fbslippers'],
    bonus:[[2,[{k:'cdr',v:8},{k:'res',v:25}]]],full:[{pw:'shatter'}]},
  stormweaver:{aura:'110,150,255',name:"Stormweaver's Coil",cls:'arcanist',act:3,items:['swwand','sworb','swtorc'],
    bonus:[[2,[{k:'spell',v:20},{k:'crit',v:4}]]],full:[{pw:'stormweave'}]},
  marshwalker:{aura:'150,210,70',name:"Marshwalker's Garb",cls:null,act:2,items:['mwhood','mwwraps','mwwaders'],
    bonus:[[2,[{k:'move',v:8},{k:'life',v:25}]]],full:[{k:'aspd',v:10},{k:'regen',v:3}]},
  oathsworn:{aura:'235,235,255',name:'Oathsworn Bastion',cls:'warden',act:4,items:['osmaul','oshelm','osmail','osgirdle'],
    bonus:[[2,[{k:'armor',v:60}]],[3,[{k:'dmg',v:10},{k:'life',v:40}]]],full:[{pw:'oathspin'}]},
  unseenhour:{aura:'190,90,255',name:'Veil of the Unseen Hour',cls:null,act:4,items:['uhband','uhlocket','uhgloves','uhsash'],
    bonus:[[2,[{k:'crit',v:5}]],[3,[{k:'critd',v:25}]]],full:[{pw:'veilCrit'}]},
  embercore:{aura:'255,70,30',name:'Relics of the Ember Core',cls:null,act:5,zone:5,items:['ecdiadem','eccarapace','ecgrasp','ecstriders','ecgirdle','echeart'],
    bonus:[[2,[{k:'life',v:60},{k:'dmg',v:10}]],[4,[{k:'cdr',v:10},{k:'crit',v:6},{k:'res',v:30}]]],full:[{k:'dmg',v:20},{pw:'coreFlare'}]},
  wildhunt:{aura:'140,200,90',name:'Trappings of the Wild Hunt',cls:'ranger',act:3,items:['whbow','whquiver','whcloak','whboots'], // v1.0.133
    bonus:[[2,[{k:'aspd',v:10},{k:'move',v:8}]],[3,[{k:'crit',v:5},{k:'life',v:40}]]],full:[{pw:'wildHunt'}]},
  // v1.0.240. full: filled in by traits.js (each set's power has set: its key). diff: Nightmare (1) or Hell (2) only.
  plaguerags:{aura:'138,224,90',name:"Plaguebearer's Rags",cls:'gravecaller',act:2,items:['prgloves','prboots','prbelt'],bonus:[[2,[{k:'life',v:35},{k:'pres',v:25}]]],full:[]},
  funeral:{aura:'200,235,210',name:'The Long Funeral',cls:'gravecaller',act:3,items:['lfhelm','lfrobe','lfring'],bonus:[[2,[{k:'spell',v:20},{k:'life',v:40}]]],full:[]},
  skyborn:{aura:'160,215,255',name:'Skyborn Harness',cls:'stormlancer',act:3,items:['shspear','shcoat','shboots'],bonus:[[2,[{k:'aspd',v:10},{k:'move',v:8}]]],full:[]},
  livingstorm:{aura:'255,226,74',name:'The Living Storm',cls:'stormlancer',act:5,diff:1,items:['lshelm','lsgloves','lsamulet'],bonus:[[2,[{k:'critd',v:30},{k:'life',v:60}]]],full:[]},
  lastbell:{aura:'255,176,96',name:'Vestments of the Last Bell',cls:'ashenmonk',act:3,items:['lbstaff','lbrobe','lbsash'],bonus:[[2,[{k:'dmg',v:15},{k:'life',v:40}]]],full:[]},
  steps:{aura:'169,180,189',name:'The Thousand Steps',cls:'ashenmonk',act:5,diff:2,items:['tsboots','tswraps','tsring'],bonus:[[2,[{k:'move',v:12},{k:'evade',v:6}]]],full:[]},
  quiethouse:{aura:'155,109,255',name:'The Quiet House',cls:'duskblade',act:3,items:['qhknife','qhcoat','qhgloves'],bonus:[[2,[{k:'crit',v:6},{k:'life',v:40}]]],full:[]},
  silent:{aura:'190,205,160',name:'The Silent Quiver',cls:'ranger',act:2,items:['sqquiver','sqhood','sqgloves'],bonus:[[2,[{k:'crit',v:6},{k:'life',v:30}]]],full:[]},
  gambler:{aura:'255,215,120',name:"Gambler's Ruin",cls:null,act:2,items:['grring','grlocket','grsash'],bonus:[[2,[{k:'gold',v:25},{k:'rarity',v:15}]]],full:[]},
  firstking:{aura:'255,110,90',name:'Ashes of the First King',cls:null,act:5,diff:2,items:['fkcrown','fkplate','fkamulet'],bonus:[[2,[{k:'life',v:90},{k:'res',v:30}]]],full:[]}
};
const SET_ITEMS={
  prgloves:{name:"Plaguebearer's Grips",set:"plaguerags",type:"gloves",affs:["life", "crit", "pres"]},
  prboots:{name:"Plaguebearer's Footwraps",set:"plaguerags",type:"boots",affs:["move", "life", "pres"]},
  prbelt:{name:"Plaguebearer's Cord",set:"plaguerags",type:"belt",affs:["life", "res", "pot"]},
  lfhelm:{name:"Mourner's Veil",set:"funeral",type:"helm",affs:["life", "cdr", "res"]},
  lfrobe:{name:"Funeral Shroud",set:"funeral",type:"body",kind:'robe',affs:["life", "res", "cdr"]},
  lfring:{name:"Ring of Last Words",set:"funeral",type:"ring",affs:["life", "crit", "regen"]},
  shspear:{name:"Skyborn Lance",set:"skyborn",type:"weapon",wt:'spear',affs:["dmg", "aspd", "critd"]},
  shcoat:{name:"Skyborn Coat",set:"skyborn",type:"body",kind:'leather',affs:["life", "evade", "lres"]},
  shboots:{name:"Skyborn Boots",set:"skyborn",type:"boots",affs:["move", "life", "evade"]},
  lshelm:{name:"Crown of the Living Storm",set:"livingstorm",type:"helm",affs:["life", "crit", "lres"]},
  lsgloves:{name:"Hands of the Living Storm",set:"livingstorm",type:"gloves",affs:["aspd", "crit", "critd"]},
  lsamulet:{name:"Heart of the Living Storm",set:"livingstorm",type:"amulet",affs:["dmg", "critd", "life"]},
  qhknife:{name:"Knife of the Quiet House",set:"quiethouse",type:"weapon",wt:'dagger',affs:["dmg", "critd", "loh"]},
  qhcoat:{name:"Coat of the Quiet House",set:"quiethouse",type:"body",kind:'leather',affs:["life", "evade", "pres"]},
  qhgloves:{name:"Gloves of the Quiet House",set:"quiethouse",type:"gloves",affs:["life", "crit", "aspd"]},
  lbstaff:{name:"Staff of the Last Bell",set:"lastbell",type:"weapon",wt:'quarterstaff',affs:["dmg", "critd", "loh"]},
  lbrobe:{name:"Robe of the Last Bell",set:"lastbell",type:"body",kind:'robe',affs:["life", "res", "fres"]},
  lbsash:{name:"Sash of the Last Bell",set:"lastbell",type:"belt",affs:["life", "armor", "res"]},
  tsboots:{name:"Sandals of a Thousand Steps",set:"steps",type:"boots",affs:["move", "life", "evade"]},
  tswraps:{name:"Wraps of a Thousand Steps",set:"steps",type:"gloves",affs:["aspd", "crit", "life"]},
  tsring:{name:"Ring of a Thousand Steps",set:"steps",type:"ring",affs:["crit", "critd", "life"]},
  sqquiver:{name:"The Silent Quiver",set:"silent",type:"quiver",affs:["aspd", "crit", "life"]},
  sqhood:{name:"Silent Hood",set:"silent",type:"helm",affs:["life", "crit", "res"]},
  sqgloves:{name:"Silent Gloves",set:"silent",type:"gloves",affs:["aspd", "critd", "life"]},
  grring:{name:"Loaded Ring",set:"gambler",type:"ring",affs:["crit", "critd", "life"]},
  grlocket:{name:"Gambler's Locket",set:"gambler",type:"amulet",affs:["crit", "dmg", "res"]},
  grsash:{name:"Cheater's Sash",set:"gambler",type:"belt",affs:["life", "res", "armor"]},
  fkcrown:{name:"Crown of the First King",set:"firstking",type:"helm",affs:["life", "armor", "res"]},
  fkplate:{name:"Plate of the First King",set:"firstking",type:"body",kind:'plate',affs:["life", "armor", "fres"]},
  fkamulet:{name:"Seal of the First King",set:"firstking",type:"amulet",affs:["dmg", "life", "crit"]},
  wfband:{name:"Wanderer's Lucky Band",set:'wanderer',type:'ring',affs:['life','crit','regen'],sb:[[2,[{k:'critd',v:15}]]]},
  wfsash:{name:"Wanderer's Coin Sash",set:'wanderer',type:'belt',affs:['life','armor','res'],sb:[[2,[{k:'move',v:8}]]]},
  cgblade:{name:'Cinderguard Oathblade',set:'cinderguard',type:'weapon',wt:'sword',affs:['dmg','critd','loh']},
  cgseal:{name:'Cinderguard Seal',set:'cinderguard',type:'ring',affs:['life','dmg','res']},
  cgplate:{name:'Cinderguard Plate',set:'cinderguard',type:'body',kind:'plate',affs:['life','armor','fres']},
  cgtreads:{name:'Cinderguard Treads',set:'cinderguard',type:'boots',affs:['move','life','armor']},
  cggrips:{name:'Cinderguard Gauntlets',set:'cinderguard',type:'gloves',affs:['aspd','crit','armor']},
  hkcrown:{name:'Crown of the Hollow King',set:'hollowking',type:'helm',affs:['life','armor','res']},
  hkpendant:{name:"Hollow King's Pendant",set:'hollowking',type:'amulet',affs:['life','block','regen']},
  hkaegis:{name:'Aegis of the Hollow King',set:'hollowking',type:'shield',affs:['armor','block','life']},
  fbstaff:{name:'Frostbound Staff',set:'frostbound',type:'weapon',wt:'staff',affs:['spell','crit','res']},
  fbcirclet:{name:'Frostbound Circlet',set:'frostbound',type:'helm',affs:['life','cdr','res']},
  fbrobe:{name:'Frostbound Robe',set:'frostbound',type:'body',kind:'robe',affs:['life','res','cdr']},
  fbslippers:{name:'Frostbound Slippers',set:'frostbound',type:'boots',affs:['move','life','cres']},
  swwand:{name:"Stormweaver's Wand",set:'stormweaver',type:'weapon',wt:'wand',affs:['spell','crit','cspd']},
  sworb:{name:"Stormweaver's Orb",set:'stormweaver',type:'focus',kind:'orb',affs:['spell','res','cdr']},
  swtorc:{name:"Stormweaver's Torc",set:'stormweaver',type:'amulet',affs:['spell','critd','life']},
  mwhood:{name:"Marshwalker's Hood",set:'marshwalker',type:'helm',affs:['life','pres','res']},
  mwwraps:{name:"Marshwalker's Wraps",set:'marshwalker',type:'gloves',affs:['aspd','life','loh']},
  mwwaders:{name:"Marshwalker's Waders",set:'marshwalker',type:'boots',affs:['move','life','pres']},
  osmaul:{name:'Oathsworn Maul',set:'oathsworn',type:'weapon',wt:'maul',affs:['dmg','critd','life']},
  oshelm:{name:'Oathsworn Greathelm',set:'oathsworn',type:'helm',affs:['life','armor','res']},
  osmail:{name:'Oathsworn Mail',set:'oathsworn',type:'body',kind:'chain',affs:['life','armor','lres']},
  osgirdle:{name:'Oathsworn Girdle',set:'oathsworn',type:'belt',affs:['life','armor','pot']},
  uhband:{name:'Band of the Unseen Hour',set:'unseenhour',type:'ring',affs:['crit','critd','life']},
  uhlocket:{name:'Locket of the Unseen Hour',set:'unseenhour',type:'amulet',affs:['crit','dmg','res']},
  uhgloves:{name:'Gloves of the Unseen Hour',set:'unseenhour',type:'gloves',affs:['crit','aspd','critd']},
  uhsash:{name:'Sash of the Unseen Hour',set:'unseenhour',type:'belt',affs:['life','res','fres']},
  ecdiadem:{name:'Ember Core Diadem',set:'embercore',type:'helm',affs:['life','crit','cdr']},
  eccarapace:{name:'Ember Core Carapace',set:'embercore',type:'body',affs:['life','armor','res']},
  ecgrasp:{name:'Ember Core Grasp',set:'embercore',type:'gloves',affs:['lres','aspd','critd']},
  ecstriders:{name:'Ember Core Striders',set:'embercore',type:'boots',affs:['move','life','armor']},
  ecgirdle:{name:'Ember Core Girdle',set:'embercore',type:'belt',affs:['life','fres','pot']},
  echeart:{name:'Heart of the Ember Core',set:'embercore',type:'amulet',affs:['dmg','life','crit']},
  whbow:{name:'Wild Hunt Longbow',set:'wildhunt',type:'weapon',wt:'longbow',affs:['dmg','aspd','critd']},
  whquiver:{name:'Wild Hunt Quiver',set:'wildhunt',type:'quiver',affs:['aspd','crit','life']},
  whcloak:{name:'Wild Hunt Cloak',set:'wildhunt',type:'body',kind:'leather',affs:['life','evade','res']},
  whboots:{name:'Wild Hunt Boots',set:'wildhunt',type:'boots',affs:['move','life','evade']}
};
// zone 5: in a dungeon depth of act 5 (any cycle), not in town (so no shop) and not anywhere else.
const inSetZone=S=>!S.zone||(!G.inTown&&G.depth>0&&actIdx(G.depth)+1===S.zone);
const setItemsFor=(type,cls,act)=>Object.keys(SET_ITEMS).filter(k=>{const I=SET_ITEMS[k],S=SETS[I.set];return I.type===type&&S.act<=act&&setOk(S,cls)&&(!S.cls||S.cls===cls||S.cls===kin(cls))&&inSetZone(S);});
// Boss trophies: every act boss can drop one of its own uniques (BOSS_LOOT), and has a good chance at a set piece.
// The endless depths add 10%. (Item Rarity doesn't change these: they are extra drops, not the rarity of a drop.)
function bossTrophy(e){const c=G.char,ks=bossLootFor(actIdx(G.depth),c.cls),k=ks.length?pick(ks):null,U=k&&UNIQUES[k],mul=1,plus=PD()>25?0.1:0;
  if(U&&Math.random()<Math.min(1,BOSS_UQ_CH*mul+plus)){const it=genItem(PD()+3,c.cls,0,U.type,3,U.wt,dropAct(PD()),null,k);dropItem(e.x+rand(-40,40),e.y+rand(-40,40),it);toast('Boss trophy!',U.name);}
  if(Math.random()<Math.min(1,BOSS_SET_CH*mul+plus/2)){const act=dropAct(PD()),ks=Object.keys(SET_ITEMS).filter(si=>{const S=SETS[SET_ITEMS[si].set];return S.act<=act&&setOk(S,c.cls)&&(!S.cls||S.cls===c.cls||S.cls===kin(c.cls))&&inSetZone(S);});
    if(ks.length)dropItem(e.x+rand(-40,40),e.y+rand(-40,40),genItem(PD()+3,c.cls,0,null,0,null,act,pick(ks)));}}
// v1.0.99 boss unique powers. Hooks: game.js hitEnemy (bossPwHitMul, bossPwAfter), killEnemy (plagueSpread),
// dmgPlayer (boneWardMul), tryDodge (Tyrant's Stride), bossPwTick (timers, from game.js), calcStats (Locket's poison chance).
const boneWardMul=()=>{const p=G.p;return p&&p.wardT>0&&hasPw('boneWard')?1-BONE_WARD*(p.wardN||0)/100:1;};
const direct=o=>!o.dot&&!o.splashed&&!o.haz&&!o.chained;
function bossPwHitMul(e,o){let m=1;const p=G.p;
  if(p.dfT>0&&p.dfN>0&&direct(o)&&hasPw('dodgeFury')){m*=FURY_MUL;if(--p.dfN<=0)p.dfT=0;}
  if((e.chillT>0||e.frozen>0)&&hasPw('coldBite'))m*=BITE_MUL;return m*trMul(e);} // traits.js
function bossPwAfter(e,o){if(!direct(o))return;const p=G.p;
  if(hasPw('coldBite')&&!e.dead&&e.hp>0)chillHit(e,BITE_SLOW,2,true);
  if(hasPw('emberStrike')){p.emberN=(p.emberN||0)+1;if(p.emberN>=EMBER_EVERY){p.emberN=0;const x=e.x,y=e.y;fxExplosion(x,y,EMBER_R);aoe(x,y,EMBER_R,EMBER_MULT,{splashed:true});}}}
function plagueSpread(e){if(!e.pois||!e.pois.length)return;const live=e.pois.filter(q=>q.t>0);if(!live.length)return;
  for(const o of G.enemies){if(o===e||o.dead||o.hidden||Math.hypot(o.x-e.x,o.y-e.y)>PLAGUE_R+o.r)continue;
    if(!o.pois)o.pois=[];for(const q of live)o.pois.push({dps:q.dps,t:q.t});if(o.pois.length>AIL_POISON_MAX)o.pois.splice(0,o.pois.length-AIL_POISON_MAX);}
  G.fx.push({type:'ring',x:e.x,y:e.y,r0:8,r1:PLAGUE_R,t:0,max:0.3,col:AIL_COL.poison});}
function bossPwTick(p,dt){if(p.wardT>0){p.wardT-=dt;if(p.wardT<=0)p.wardN=0;}if(p.dfT>0){p.dfT-=dt;if(p.dfT<=0)p.dfN=0;}}
// Trophy powers that trigger on a kill.
function trophyKill(e){const p=G.p;if(p.dead)return;
  if(hasPw('boneWard')){p.wardN=Math.min(BONE_WARD_MAX,(p.wardT>0?p.wardN||0:0)+1);p.wardT=BONE_WARD_T;}
  if(hasPw('kingsPyre')){p.pyreN=Math.min(10,(p.pyreT>0?p.pyreN||0:0)+1);p.pyreT=4;}
  if(hasPw('rotBurst')){const own=G.hazards.filter(h=>h.rot);if(own.length>=ROT_MAX)G.hazards.splice(G.hazards.indexOf(own[0]),1);G.hazards.push({sk:G.sk,x:e.x,y:e.y,r:75,t:3,tick:0.5,mult:ROT_MULT,rot:true,quiet:true});}
  if(hasPw('boneNova')){p.boneN=(p.boneN||0)+1;if(p.boneN>=BONE_KILLS){p.boneN=0;G.fx.push({type:'ring',x:p.x,y:p.y,r0:12,r1:180,t:0,max:0.4,col:'#e8e0c0'});burst(p.x,p.y,30,'#e8e0c0',260);aoe(p.x,p.y,175,BONE_MULT,{splashed:true});}}}
// Shackles of the Ash Tyrant: a direct hit may lash the nearest other enemy.
function ashChain(e){let o=null,bd=170;for(const x of G.enemies){if(x===e||x.dead||x.hidden||x.spawnT>0)continue;const d=Math.hypot(x.x-e.x,x.y-e.y);if(d<bd){bd=d;o=x;}}
  if(!o)return;G.fx.push({type:'lflash',x:e.x,y:e.y,a:Math.atan2(o.y-e.y,o.x-e.x),len:bd,w:8,t:0,max:0.2,col:'#e0a860'});hitEnemy(o,ASH_MULT,{splashed:true,chained:true});}
// Shard of the Frozen King: whoever hits you freezes.
function rimeSkin(src){if(!src||src.dead||G.time-(src.rimeAt??-99)<4)return;src.rimeAt=G.time;if(!freezeEnemy(src,1.5))return;
  floatText(src.x,src.y-src.r-16,'Frozen','#bfe4ff',false);burst(src.x,src.y,10,'#dff4ff',140);}
// The act 5 boss: 40% chance of one extra Relics of the Ember Core piece.
function emberCoreDrop(e){if(Math.random()>=0.4)return;const si=pick(SETS.embercore.items);dropItem(e.x+rand(-40,40),e.y+rand(-40,40),genItem(PD()+3,G.char.cls,0,null,0,null,5,si));}
const setOf=it=>it&&it.rarity===5&&SET_ITEMS[it.si]?SET_ITEMS[it.si].set:null;
// Different pieces of each set among these items (worn equipment): {setKey: count}.
function setCounts(items){const seen={},n={};for(const it of items){const s=setOf(it);if(!s||seen[it.si])continue;seen[it.si]=1;n[s]=(n[s]||0)+1;}return n;}
// Every set stat that is on for these worn items: partial bonuses, the full bonus, and each worn piece's own lines.
function activeSetStats(items){const n=setCounts(items),out=[],seen={};
  for(const k in n){const S=SETS[k];for(const [need,list] of S.bonus||[])if(n[k]>=need)out.push(...list);if(n[k]>=S.items.length)out.push(...(S.full||[]));}
  for(const it of items){const k=setOf(it);if(!k||seen[it.si])continue;seen[it.si]=1;for(const [need,list] of SET_ITEMS[it.si].sb||[])if(n[k]>=need)out.push(...list);}
  return out;}
function addSetStats(items,s){const n=setCounts(items);s.fullSets=Object.keys(n).filter(k=>n[k]>=SETS[k].items.length); // for the dungeon aura
  for(const a of activeSetStats(items)){if(a.pw)s.pw[a.pw]=true;else if(a.k==='skill')s.skill[a.s]+=a.v;else{const k=spdKey(a.k,s.cls);s[k]=(s[k]||0)+a.v;}}}
const setStatText=a=>a.pw?UPOW[a.pw].t:SET_STAT[a.k]?SET_STAT[a.k].replace('{v}',a.v):AFF[spdKey(a.k,G.char&&G.char.cls)].t.replace('{v}',a.v);
// Glow for a worn set piece: 'full' with the whole set on, 'on' while any of its set bonuses (or its own green lines)
// are active, '' otherwise (not a set piece, or not enough pieces worn yet).
function setGlow(it,c){const v=setView(it,c);if(!v||!v.pieces.find(p=>p.name===SET_ITEMS[it.si].name).worn)return '';
  if(v.n>=v.total)return 'full';return v.bonus.some(b=>b.on)||v.own.some(o=>o.on)?'on':'';}
// What an item card or tooltip shows for a set piece, against what character c wears now.
function setView(it,c){const k=setOf(it);if(!k)return null;const S=SETS[k],eq=EQ_SLOTS.map(s=>c.equip[s]).filter(Boolean),n=setCounts(eq)[k]||0;
  const worn=new Set(eq.filter(x=>setOf(x)===k).map(x=>x.si)),txt=l=>l.map(setStatText).join(', '),on=it.rarity===5&&worn.has(it.si);
  return {name:S.name,n,total:S.items.length,pieces:S.items.map(si=>({name:SET_ITEMS[si].name,worn:worn.has(si)})),
    own:(SET_ITEMS[it.si].sb||[]).map(([need,l])=>({need,text:txt(l),on:on&&n>=need})),
    bonus:(S.bonus||[]).map(([need,l])=>({need,text:txt(l),on:n>=need})).concat(S.full&&S.full.length?[{need:S.items.length,full:true,text:txt(S.full),on:n>=S.items.length}]:[])};}
// Uniques of this item type that can drop for a character of cls in act/tier `act`.
const uniquesFor=(type,cls,act)=>Object.keys(UNIQUES).filter(k=>{const U=UNIQUES[k];return U.boss==null&&U.type===type&&uqOk(k,cls)&&U.act<=act&&(!U.cls||U.cls===cls||U.cls===kin(cls));});
const itemPowers=it=>!it?[]:it.uq&&UNIQUES[it.uq]?uqPowers(it).concat(it.cpw&&UPOW[it.cpw]?[it.cpw]:[]):it.rb&&RUNEBINDS[it.rb]&&RUNEBINDS[it.rb].pw||[]; // uniques and Runebinds
// ---------- random extra traits (v1.0.197) ----------
// A unique's first power is its own; the rest are rolled for each copy (it.tr). A copy from before then has no it.tr and
// keeps the original ones (UNIQUES[..].pw). Normal uniques roll the lighter second traits (traits.js). Endgame uniques
// (boss is a name: maps, the Citadel, the Hollow Sun) roll the strong main powers. TR_BOUND only work beside their own
// unique's first power, so only it can have them.
const uqPowers=it=>it.tr?[UNIQUES[it.uq].pw[0],...it.tr]:UNIQUES[it.uq].pw;
const TR_EXTRA=['bleedHook','cryEcho','doorCharge'] /* light ones that are not in TRAITS */,TR_BOUND=['rubble','miasma','frostSeal','bleedHook','doorCharge'];
const uqEndgame=k=>typeof UNIQUES[k].boss==='string';
function traitPool(key){const U=UNIQUES[key],light=k=>!!TRAITS[k]||TR_EXTRA.includes(k);
  const pool=Object.keys(UPOW).filter(k=>(uqEndgame(key)?!light(k):light(k)&&!TR_BOUND.includes(k))&&!(TRAITS[k]&&(TRAITS[k].set||TRAITS[k].main)));
  return [...new Set(pool.concat(U.pw.slice(1)))].filter(k=>k!==U.pw[0]&&(!UPOW[k].cls||UPOW[k].cls===U.cls));}
function rollTraits(key){const n=UNIQUES[key].pw.length-1;if(n<1)return null;const P=traitPool(key).filter(k=>!G.char||powOk(k,G.char.cls)),out=[];
  while(out.length<n&&P.length)out.push(P.splice(randi(0,P.length-1),1)[0]);return out;}
const hasPw=k=>!!(G.stats&&G.stats.pw&&G.stats.pw[k]);
const pwRank=i=>Math.max(1,rk(i)); // powers that cast a skill use its rank (at least 1, even if unlearned)

// ---------- power effects (called from skills, combat and the update loop) ----------
// Tremorblade: a piercing shockwave along the Cleave direction.
function shockwave(ang,mult){const p=G.p;
  G.proj.push({x:p.x+Math.cos(ang)*20,y:p.y+Math.sin(ang)*20,vx:Math.cos(ang)*520,vy:Math.sin(ang)*520,r:13,col:'#ffd090',life:0.6,from:'p',mult:mult*0.6,pierce:99,wave:true});}
// The Butcher's Hook: the dead enemy's bleed jumps to the nearest others, which are dragged to where it fell.
function bleedHook(e){const got=new Set([e]);for(let k=0;k<HOOK_N;k++){const o=nearest(e.x,e.y,HOOK_R,got);if(!o)break;got.add(o);
  o.bleedDps=Math.max(o.bleedT>0?o.bleedDps:0,e.bleedDps*HOOK_KEEP);o.bleedT=3;
  const d=Math.hypot(e.x-o.x,e.y-o.y),a=Math.atan2(e.y-o.y,e.x-o.x),m=Math.max(0,d-o.r-12)*(o.type==='boss'?0.25:ETYPES[o.type].heavy?0.5:1);
  G.fx.push({type:'lflash',x:o.x,y:o.y,a,len:d,w:5,t:0,max:0.25,col:'#e04040'});moveEnt(o,Math.cos(a)*m,Math.sin(a)*m);}}
// Warlord's Visage: the echo is a weak War Cry, not a second full one.
function warEcho(){const p=G.p;if(p.dead)return;p.buffT=Math.max(p.buffT,4.5);healPlayer(G.stats.life*0.08);gainRes(10);playSfx('warcry');
  G.fx.push({type:'ring',x:p.x,y:p.y,r0:10,r1:160,t:0,max:0.5,col:'#ffcc55'});floatText(p.x,p.y-p.r-24,'Echo!','#ffcc55',false);}
// The Last Door: a block adds a charge; a Leap Slam landing spends them all.
function doorBlock(){const p=G.p;if((p.doorN||0)>=DOOR_MAX)return;p.doorN=(p.doorN||0)+1;floatText(p.x,p.y-p.r-26,`Door ${p.doorN}/${DOOR_MAX}`,'#ffd27a',false);}
function doorRelease(){const p=G.p,n=p.doorN||0;if(!n)return;p.doorN=0;const R=110+12*n;aoe(p.x,p.y,R,DOOR_MULT*n,{kb:60+10*n,splashed:true});
  G.shake=Math.max(G.shake,6+n);fxCracks(p.x,p.y,R);burst(p.x,p.y,12+4*n,'#ffd27a',300);for(const k of [1,0.65])G.fx.push({type:'ring',x:p.x,y:p.y,r0:12,r1:R*k,t:0,max:0.45,col:'#ffd27a'});}
// Maelstrom Grips: drag enemies toward the spinning player (heavy ones and bosses less).
function pullIn(r,step){const p=G.p;for(const e of G.enemies){if(e.dead||e.hidden)continue;const d=dist(e,p);if(d>r||d<p.r+e.r+6)continue;
  const k=e.type==='boss'?0.25:ETYPES[e.type].heavy?0.5:1,m=Math.min(step*k,d-p.r-e.r-6),a=Math.atan2(p.y-e.y,p.x-e.x);moveEnt(e,Math.cos(a)*m,Math.sin(a)*m);}}
// Bloodleap Greaves: Leap Slam's cost in Life (0 = normal Fury cost).
const lifeCost=i=>{const bl=isSk(skillId(G.char,i),'leap_slam')&&hasPw('bloodleap')?Math.round(G.stats.life*0.08):0;if(!hasKs('bloodmagic')&&!hasPw('uqCandle'))return bl; // passives.js: Blood Magic
  const cost=modCost(i,skillAt(G.char,i).cost);return Math.max(bl,cost>0?Math.max(1,Math.round(cost/Math.max(1,G.stats.res)*G.stats.life)):0);};
// The Last Door: shockwave on block.
function counterBlast(){const p=G.p;if(p.counterCd>0)return;p.counterCd=0.6;aoe(p.x,p.y,130,0.9,{kb:90,splashed:true});
  G.fx.push({type:'ring',x:p.x,y:p.y,r0:12,r1:135,t:0,max:0.3,col:'#cfd6dc'});}
// Worldbreaker: an Earthshatter at a fixed spot (Leap Slam landing).
function earthshatterAt(x,y){const r=pwRank(skId('earthshatter'));G.fx.push({type:'tele',x,y,r:165,t:0,max:0.35,col:'#ff7a2a',own:1});
  G.delayed.push({sk:G.sk,t:0.35,fn:()=>{aoe(x,y,165,3.2+0.4*(r-1),{stun:1.5});G.shake=14;G.hitStop=0.07;fxCracks(x,y,175);G.fx.push({type:'ring',x,y,r0:20,r1:175,t:0,max:0.4,col:'#ff7a2a'});burst(x,y,40,'#c8763a',260);}});}
// Rimeheart Vestment: a free Frost Nova when you get hit.
function autoNova(){const p=G.p;if(p.novaCd>0)return;p.novaCd=4;const r=pwRank(skId('frost_nova'));
  aoe(p.x,p.y,150,0.8+0.1*(r-1),{freeze:1.8+0.1*r});G.fx.push({type:'ring',x:p.x,y:p.y,r0:10,r1:155,t:0,max:0.4,col:'#9fe4ff'});burst(p.x,p.y,30,'#bff0ff',240);}
// Eye of the Falling Sky: a free Meteor.
function meteorAt(x,y){const r=pwRank(skId('meteor'));G.fx.push({type:'tele',x,y,r:120,t:0,max:0.8,col:'#ff5a1a',own:1,meteor:1});
  G.delayed.push({sk:G.sk,t:0.8,fn:()=>{aoe(x,y,120,3.8+0.45*(r-1),{});G.shake=12;G.hitStop=0.06;fxExplosion(x,y,120);burst(x,y,50,'#ff8a2a',300);G.fx.push({type:'ring',x,y,r0:20,r1:130,t:0,max:0.35,col:'#ffb04a'});
    G.hazards.push({sk:G.sk,x,y,r:110,t:3,tick:0,mult:0.3+0.04*(r-1)});}});}
// Litany of Ash: turn a bolt toward the nearest enemy.
function homeIn(q,dt){const e=nearest(q.x,q.y,320);if(!e)return;const sp=Math.hypot(q.vx,q.vy),a=Math.atan2(q.vy,q.vx),want=Math.atan2(e.y-q.y,e.x-q.x);
  let d=want-a;while(d>Math.PI)d-=TAU;while(d<-Math.PI)d+=TAU;const na=a+clamp(d,-7*dt,7*dt);q.vx=Math.cos(na)*sp;q.vy=Math.sin(na)*sp;}
// Heart of the Deep: emergency heal + knockback, before death is checked.
function lastBreath(){const p=G.p,s=G.stats;if(p.lbCd>0||p.hp<=0||p.hp>=s.life*0.3)return;const sw=combo('Second Wind');p.lbCd=sw?20:30;if(sw)p.rageT=5;
  healPlayer(s.life*0.3);aoe(p.x,p.y,170,0.5,{kb:150,splashed:true});G.shake=10;floatText(p.x,p.y-40,'Last Breath','#ff9a3a',true);
  G.fx.push({type:'ring',x:p.x,y:p.y,r0:10,r1:180,t:0,max:0.45,col:'#ff9a3a'});}
// Per-frame powers: cooldown timers, burning aura, fire trail, falling meteors.
function powerTick(dt){const p=G.p;if(p.dead)return;
  for(const k of ['counterCd','novaCd','lbCd','rageT','wrathT','beatT','pyreT'])if(p[k]>0)p[k]-=dt;
  if(G.inTown)return;
  trRun('tick',dt); // traits.js
  if(hasPw('burnAura')){p.auraT=(p.auraT||0)-dt;if(p.auraT<=0){p.auraT=0.5;aoe(p.x,p.y,AURA_R,AURA_MULT,{splashed:true,quiet:true,dot:true,ignite:combo('Bonfire')});}}
  if(hasPw('fireTrail')){const L=p.trail||(p.trail={x:p.x,y:p.y});if(Math.hypot(p.x-L.x,p.y-L.y)>26){L.x=p.x;L.y=p.y;
    const tr=G.hazards.filter(h=>h.trail);if(tr.length>=14)G.hazards.splice(G.hazards.indexOf(tr[0]),1);
    G.hazards.push({sk:G.sk,x:p.x,y:p.y,r:36,t:2.5,tick:0.25,mult:TRAIL_MULT,trail:true,quiet:true});}}
  if(hasPw('coreFlare')){p.flareT=(p.flareT==null?5:p.flareT)-dt;if(p.flareT<=0){p.flareT=5;aoe(p.x,p.y,170,1.6,{splashed:true});
    G.fx.push({type:'ring',x:p.x,y:p.y,r0:16,r1:175,t:0,max:0.4,col:'#ff6a1a'});burst(p.x,p.y,36,'#ffb04a',260);G.hazards.push({sk:G.sk,x:p.x,y:p.y,r:120,t:2,tick:0.25,mult:0.2,quiet:true});}}
  if(hasPw('skyfall')){p.skyT=(p.skyT==null?3:p.skyT)-dt;if(p.skyT<=0){const e=nearest(p.x,p.y,420);if(e){meteorAt(e.x,e.y);p.skyT=8;}else p.skyT=0.5;}}
}
const AURA_R=115;
// Pyre: set an enemy on fire (renews; the strongest fire wins).
function ignite(e){const dps=pwHit(IGNITE_MULT)*(1-(e.dr||0));e.burnDps=e.burnT>0?Math.max(e.burnDps,dps):dps;e.burnT=IGNITE_T;}
// Cometwake: the end of a dodge (Wildfire with Ashwalker Treads: burning ground there).
function cometImpact(){const p=G.p;aoe(p.x,p.y,90,1.2,{splashed:true});burst(p.x,p.y,26,'#ff8a2a',240);
  G.fx.push({type:'ring',x:p.x,y:p.y,r0:8,r1:95,t:0,max:0.3,col:'#ffaa44'});G.shake=Math.max(G.shake,5);
  if(combo('Wildfire'))G.hazards.push({sk:G.sk,x:p.x,y:p.y,r:70,t:3,tick:0.25,mult:WILD_MULT,quiet:true});}
// Tempest: a critical hit takes 0.25 s off every skill cooldown (4 times per second at most).
function stormbeat(){const p=G.p;if(p.beatT>0)return;p.beatT=0.25;for(let i=1;i<5;i++)if(p.cd[i]>0)p.cd[i]=Math.max(0,p.cd[i]-0.25);}
// Cinderguard Vow: a Cleave leaves a patch of burning ground in front of you (at most 8 patches at once).
function cinderPatch(ang,reach){const p=G.p,x=p.x+Math.cos(ang)*reach*0.6,y=p.y+Math.sin(ang)*reach*0.6;
  const own=G.hazards.filter(h=>h.cinder);if(own.length>=8)G.hazards.splice(G.hazards.indexOf(own[0]),1);
  G.hazards.push({sk:G.sk,x,y,r:48,t:2.5,tick:0.25,mult:CINDER_MULT,cinder:true,quiet:true});}
// Frostbound Regalia: a frozen enemy that dies bursts into 8 piercing ice shards.
function iceShards(e){const n=8;for(let k=0;k<n;k++){const a=k/n*TAU;
  G.proj.push({x:e.x,y:e.y,vx:Math.cos(a)*460,vy:Math.sin(a)*460,r:6,col:'#bff0ff',life:0.5,from:'p',mult:0.6,pierce:1,hits:new Set([e])});}
  burst(e.x,e.y,16,'#dff6ff',200);}
// ---------- v1.0.133: the Ranger's unique powers ----------
// After an arrow lands (game.js projectiles): Falconer's Hood Marks, Stormstring counts to its lightning.
function arrowAfter(q,e){if(e.dead&&!hasPw('thunderShot'))return;
  if(hasPw('arrowMark')&&!e.dead){e.markAmt=Math.max(e.markUntil>G.time&&e.markAmt||0,0.1);e.markUntil=Math.max(e.markUntil||0,G.time+2);}
  if(hasPw('thunderShot')){const p=G.p;p.tsN=(p.tsN||0)+1;if(p.tsN>=5&&!e.dead){p.tsN=0;G.fx.push({type:'bolt',pts:[{x:e.x+rand(-10,10),y:e.y-240},{x:e.x,y:e.y}],t:0,max:0.25});
    burst(e.x,e.y,14,'#a0d0ff',200);G.shake=Math.max(G.shake,4);hitEnemy(e,2,{splashed:true});}}}
// Thornspine Longbow: an Arrow Shot hit sends an arrow on to the nearest other enemy
function ricochet(e,m){if(!hasPw('ricochet')||!e)return;const t=nearest(e.x,e.y,250,new Set([e]));if(!t)return;const a=Math.atan2(t.y-e.y,t.x-e.x);
  G.proj.push({sk:G.sk,x:e.x,y:e.y,vx:Math.cos(a)*760,vy:Math.sin(a)*760,r:4,col:'#e8dcc4',life:0.5,from:'p',mult:m*0.6,weapon:true,pierce:0,arrow:true,hits:new Set([e])});}
