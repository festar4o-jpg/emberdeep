'use strict';
// Definitions for weapons, skill gems and support gems: the one place that says what needs what. Tune here.
//
// WEAPON_KIND: every weapon type is one kind. NEED: what a skill's `needs` accepts, and the words the game shows.
const WEAPON_KIND={sword:'melee',axe:'melee',mace:'melee',dagger:'melee',greatsword:'melee',maul:'melee',scimitar:'melee',spear:'melee',quarterstaff:'melee',flail:'melee',greataxe:'melee',runeblade:'melee',demonblade:'melee',rapier:'melee',katana:'melee',scythe:'melee',halberd:'melee',executioner:'melee',titanblade:'melee',reaper:'melee',skullwand:'caster',crystalstaff:'caster',voidstaff:'caster',hornbow:'bow',warbow:'bow',dragonbow:'bow',
  wand:'caster',scepter:'caster',staff:'caster',rod:'caster',thornstaff:'caster',runewand:'caster',spellblade:'caster',demonstaff:'caster',
  shortbow:'bow',longbow:'bow',crossbow:'bow',recurve:'bow',repeater:'bow',greatbow:'bow'};
const NEED={any:{kinds:null,t:'Any weapon',ic:''},melee:{kinds:['melee'],t:'Melee weapon',ic:'⚔️'},bow:{kinds:['bow'],t:'Bow',ic:'🏹'},caster:{kinds:['caster'],t:'Wand, scepter or staff',ic:'🪄'}};
// Every skill gem: key: [class it comes from, its number in that class's SKILLS, needs, tags].
// To make a skill need a different weapon, change the third value to any / melee / bow / caster.
// Tags decide which support gems fit. poison, blood and arcane also count as chaos (gemTags).
const GEM_DEFS={
  // warden
  cleave:['warden',0,'melee','attack melee area physical'],
  leap_slam:['warden',1,'melee','attack melee area movement lightning'],
  whirlwind:['warden',2,'melee','attack melee area duration blood'],
  war_cry:['warden',3,'any','spell warcry buff duration physical'],
  earthshatter:['warden',4,'melee','attack melee area fire'],
  rending_strike:['warden',5,'melee','attack melee blood'],
  charge:['warden',6,'melee','attack melee movement lightning'],
  blade_fan:['warden',7,'melee','attack projectile blood'],
  battle_banner:['warden',8,'any','spell buff duration area physical'],
  seismic_wave:['warden',9,'melee','attack melee area fire'],
  blood_nova:['warden',10,'melee','attack melee area blood'],
  hemorrhage:['warden',11,'melee','attack melee area detonate blood'],
  searing_slash:['warden',12,'melee','attack melee area fire'],
  molten_hammer:['warden',13,'melee','attack projectile area fire'],
  eruption:['warden',14,'melee','attack melee area fire'],
  thunder_spear:['warden',15,'melee','attack projectile lightning'],
  thunderclap:['warden',16,'melee','attack melee area lightning'],
  storm_totem:['warden',17,'any','spell totem duration lightning'],
  rime_cleave:['warden',18,'melee','attack melee area cold'],
  ice_javelin:['warden',19,'melee','attack projectile cold'],
  glacier_smash:['warden',20,'melee','attack melee area cold'],
  permafrost:['warden',21,'any','spell area duration cold'],
  frostquake:['warden',22,'melee','attack melee area cold'],
  shield_slam:['warden',23,'melee','attack melee area physical'],
  bastion:['warden',24,'melee','attack melee area physical'],
  reaping_arc:['warden',25,'melee','attack melee area blood'],
  blood_rite:['warden',26,'melee','attack melee area blood'],
  magma_slam:['warden',27,'melee','attack melee area fire'],
  ember_banner:['warden',28,'any','spell totem duration fire'],
  storm_aura:['warden',29,'any','spell area duration lightning'],
  skybreaker:['warden',30,'melee','attack projectile lightning'],
  frozen_bastion:['warden',31,'melee','attack melee area cold'],
  icebreaker:['warden',32,'melee','attack melee area cold'],
  // arcanist
  arcane_bolt:['arcanist',0,'any','spell projectile arcane'],
  fireball:['arcanist',1,'any','spell projectile area fire'],
  frost_nova:['arcanist',2,'any','spell area cold'],
  chain_lightning:['arcanist',3,'any','spell lightning'],
  meteor:['arcanist',4,'any','spell area fire'],
  ice_shards:['arcanist',5,'any','spell projectile cold'],
  firewall:['arcanist',6,'any','spell area duration fire'],
  ice_barrier:['arcanist',7,'any','spell area buff duration cold'],
  storm_orb:['arcanist',8,'any','spell duration lightning'],
  black_hole:['arcanist',9,'any','spell area duration arcane'],
  flame_wave:['arcanist',10,'any','spell area fire'],
  combustion:['arcanist',11,'any','spell area detonate fire'],
  glacial_spike:['arcanist',12,'any','spell projectile cold'],
  blizzard:['arcanist',13,'any','spell area duration cold'],
  thunderstrike:['arcanist',14,'any','spell area lightning'],
  storm_step:['arcanist',15,'any','spell area movement lightning'],
  static_field:['arcanist',16,'any','spell area duration lightning'],
  venom_dart:['arcanist',17,'any','spell projectile poison'],
  toxic_cloud:['arcanist',18,'any','spell area duration poison'],
  plague_hex:['arcanist',19,'any','spell area duration poison'],
  serpent_swarm:['arcanist',20,'any','spell projectile poison'],
  rupture:['arcanist',21,'any','spell area detonate poison'],
  judgement:['arcanist',22,'any','spell area lightning'],
  tesla_coil:['arcanist',23,'any','spell totem duration lightning'],
  inferno:['arcanist',24,'any','spell area duration fire'],
  phoenix_burst:['arcanist',25,'any','spell area fire'],
  absolute_zero:['arcanist',26,'any','spell area cold'],
  glacier_prison:['arcanist',27,'any','spell area duration cold'],
  pestilence:['arcanist',28,'any','spell area duration poison'],
  rot_bloom:['arcanist',29,'any','spell area detonate poison'],
  // ranger
  arrow_shot:['ranger',0,'bow','attack projectile physical'],
  multishot:['ranger',1,'bow','attack projectile physical'],
  spike_trap:['ranger',2,'any','attack trap area physical'],
  call_of_the_wild:['ranger',3,'any','spell minion duration physical'],
  rain_of_arrows:['ranger',4,'bow','attack area duration physical'],
  piercing_shot:['ranger',5,'bow','attack projectile physical'],
  vault:['ranger',6,'any','spell movement area duration physical'],
  fire_trap:['ranger',7,'any','attack trap area duration fire'],
  hawk:['ranger',8,'any','spell minion duration physical'],
  explosive_arrow:['ranger',9,'bow','attack projectile area fire'],
  flame_arrow:['ranger',10,'bow','attack projectile fire'],
  cinder_volley:['ranger',11,'bow','attack area fire'],
  kindled_burst:['ranger',12,'any','spell area detonate fire'],
  frost_arrow:['ranger',13,'bow','attack projectile cold'],
  frost_fan:['ranger',14,'bow','attack area cold'],
  freezing_snare:['ranger',15,'any','attack trap area cold'],
  hail_storm:['ranger',16,'bow','attack area duration cold'],
  winter_ward:['ranger',17,'any','spell area cold'],
  venom_arrow:['ranger',18,'bow','attack projectile poison'],
  noxious_burst:['ranger',19,'any','spell area poison'],
  spore_rain:['ranger',20,'bow','attack area duration poison'],
  viper_fan:['ranger',21,'bow','attack area poison'],
  toxin_burst:['ranger',22,'any','spell area detonate poison'],
  lightning_arrow:['ranger',23,'bow','attack projectile lightning'],
  thunder_volley:['ranger',24,'bow','attack area lightning'],
  tempest_trap:['ranger',25,'any','attack trap area lightning'],
  static_rain:['ranger',26,'bow','attack area duration lightning'],
  shock_nova:['ranger',27,'any','spell area lightning'],
  spirit_wolves:['ranger',28,'any','spell minion totem duration physical'],
  rending_pounce:['ranger',29,'any','attack minion area physical'],
  sniper_shot:['ranger',30,'bow','attack projectile physical'],
  arrow_barrage:['ranger',31,'bow','attack area physical'],
  inferno_arrow:['ranger',32,'bow','attack projectile area fire'],
  rain_of_fire:['ranger',33,'bow','attack area duration fire'],
  glacial_arrow:['ranger',34,'bow','attack projectile cold'],
  frozen_field:['ranger',35,'bow','attack area duration cold'],
  plague_arrow:['ranger',36,'bow','attack projectile area poison'],
  death_cloud:['ranger',37,'any','spell area duration poison'],
  thunderbolt:['ranger',38,'bow','attack projectile lightning'],
  storm_barrage:['ranger',39,'bow','attack area lightning'],
  // gravecaller
  bone_shard:['gravecaller',0,'any','spell projectile physical'],
  raise_dead:['gravecaller',1,'any','spell minion physical'],
  corpse_explosion:['gravecaller',2,'any','spell area blood'],
  bone_spear:['gravecaller',3,'any','spell projectile physical'],
  grave_grasp:['gravecaller',4,'any','spell area duration poison'],
  death_nova:['gravecaller',5,'any','spell area poison'],
  soul_reap:['gravecaller',6,'any','spell area blood'],
  bone_colossus:['gravecaller',7,'any','spell minion physical'],
  skeleton_warband:['gravecaller',8,'any','spell minion physical'],
  army_of_the_dead:['gravecaller',9,'any','spell minion duration physical'],
  bone_prison:['gravecaller',10,'any','spell area physical'],
  marrow_storm:['gravecaller',11,'any','spell area duration physical'],
  plague_pit:['gravecaller',12,'any','spell area duration poison'],
  bloat:['gravecaller',13,'any','spell area poison'],
  // stormlancer
  spear_jab:['stormlancer',0,'melee','attack melee area physical'],
  lightning_throw:['stormlancer',1,'melee','attack projectile area movement lightning'],
  static_vault:['stormlancer',2,'any','attack area movement lightning'],
  storm_call:['stormlancer',3,'any','spell area lightning'],
  spear_sweep:['stormlancer',4,'melee','attack melee area physical'],
  static_ring:['stormlancer',5,'any','spell area lightning'],
  gale_javelin:['stormlancer',6,'melee','attack projectile cold'],
  charged_ground:['stormlancer',7,'any','spell area duration lightning'],
  lightning_rod:['stormlancer',8,'any','spell totem duration lightning'],
  tempest:['stormlancer',9,'any','spell area duration lightning'],
  javelin_fan:['stormlancer',10,'melee','attack area lightning'],
  thunderfall:['stormlancer',11,'any','spell area lightning'],
  arc_lance:['stormlancer',12,'melee','attack melee area lightning'],
  eye_of_the_storm:['stormlancer',13,'any','spell area duration lightning'],
  // ashen monk
  staff_strike:['ashenmonk',0,'melee','attack melee area physical'],
  palm_strike:['ashenmonk',1,'any','attack melee area movement fire'],
  flicker_step:['ashenmonk',2,'any','attack melee movement physical'],
  ash_bell:['ashenmonk',3,'any','spell area duration fire'],
  sweeping_kick:['ashenmonk',4,'melee','attack melee area physical'],
  cinder_burst:['ashenmonk',5,'any','spell area fire'],
  ember_fist:['ashenmonk',6,'any','spell projectile area fire'],
  burning_circle:['ashenmonk',7,'any','spell area duration fire'],
  incense_burner:['ashenmonk',8,'any','spell totem duration fire'],
  thousand_palms:['ashenmonk',9,'any','attack melee area duration fire'],
  falling_bell:['ashenmonk',10,'any','spell area fire'],
  pyre_circle:['ashenmonk',11,'any','spell area fire'],
  smoke_screen:['ashenmonk',12,'any','spell area duration poison'],
  cinder_fan:['ashenmonk',13,'melee','attack melee area fire'],
  // duskblade
  twin_cut:['duskblade',0,'melee','attack melee area physical'],
  jaw_trap:['duskblade',1,'any','attack area duration physical'],
  shadow_step:['duskblade',2,'any','spell movement duration physical'],
  knife_fan:['duskblade',3,'any','attack area physical'],
  venom_edge:['duskblade',4,'melee','attack melee area poison'],
  smoke_bomb:['duskblade',5,'any','spell area duration poison'],
  flash_trap:['duskblade',6,'any','attack area duration physical'],
  throat_cut:['duskblade',7,'melee','attack melee area physical'],
  blade_snare:['duskblade',8,'any','spell area duration physical'],
  night_of_knives:['duskblade',9,'any','attack area duration physical'],
  heartpiercer:['duskblade',10,'any','spell area physical'],
  eclipse:['duskblade',11,'any','spell area physical'],
  powder_keg:['duskblade',12,'any','spell area fire'],
  razor_field:['duskblade',13,'any','spell area duration physical'],
  // curses, marks and heralds (curses.js): any class
  frailty:['hex',0,'any','spell area duration curse hex'],
  lethargy:['hex',1,'any','spell area duration curse hex'],
  flammability:['hex',2,'any','spell area duration curse hex fire'],
  explosive_mark:['hex',3,'any','spell area duration mark hex fire'],
  leeching_mark:['hex',4,'any','spell duration mark hex blood'],
  storm_mark:['hex',5,'any','spell duration mark hex lightning'],
  herald_of_ash:['hex',6,'any','spell area herald fire'],
  herald_of_ice:['hex',7,'any','spell area herald cold'],
  herald_of_blood:['hex',8,'any','spell area herald hex blood'],
};
// Class-only gems: no other class can cut them, and for their own class they deal OWN_PER more damage per gem level.
const OWN_PER=0.03,GEM_OWN=new Set(['whirlwind','earthshatter','seismic_wave','meteor','black_hole','chain_lightning','call_of_the_wild','rain_of_arrows','explosive_arrow',
  'raise_dead','corpse_explosion','bone_colossus','skeleton_warband','army_of_the_dead',
  'lightning_throw','static_vault','storm_call','tempest',
  'palm_strike','flicker_step','ash_bell','thousand_palms',
  'jaw_trap','shadow_step','flash_trap','night_of_knives']);
const gemCanCut=(c,k)=>!GEM_OWN.has(k)||GEM_DEFS[k][0]===c.cls;
function ownMul(id){const c=G.char;if(!c||id==null)return 1;const k=gemKeyAt(c,id);return k&&GEM_OWN.has(k)&&GEM_DEFS[k][0]===c.cls?1+OWN_PER*(c.skills[id]||0):1;}
const ownLine=(c,k)=>!GEM_OWN.has(k)?'':`<div class="gemspi">⭐ ${CLASSES[GEM_DEFS[k][0]].name} only${GEM_DEFS[k][0]===c.cls?` · ${Math.round(OWN_PER*100)}% more damage per gem level (now +${Math.round(OWN_PER*100*(c.skills[gemIdOf(c,k)]||1))}%)`:''}</div>`;
// Every support gem: the tags a skill must have (need) or must not have (not). What each one does is in support.js.
const DMG_SUP={need:['damage']},SUPPORT_TAGS={ember:DMG_SUP,frost:DMG_SUP,storm:DMG_SUP,venom:DMG_SUP,leech:DMG_SUP,execute:DMG_SUP,chain:DMG_SUP,haste:DMG_SUP,
  split:{need:['projectile']},spread:{need:['area','damage']},focus:{need:['area','damage']},echo:{need:['damage'],not:['movement','minion','detonate','buff','mark','herald']},
  potent:{need:['hex']},exposing:DMG_SUP,corrupting:DMG_SUP,
  brutal:{need:['minion']},sturdy:{need:['minion']},swift:{need:['minion']},empower:{need:['buff']},lasting:{need:['duration']}};
// Every skill has the damage tag except these, which only buff you.
const NO_DAMAGE=['war_cry','battle_banner','frailty','lethargy','flammability','leeching_mark'];
// single exceptions to the tags, where the support would do nothing
const NO_PET=['spirit_wolves','rending_pounce'],SUPPORT_NEVER={echo:['whirlwind'],brutal:NO_PET,swift:NO_PET,sturdy:NO_PET.concat('hawk'),lasting:['call_of_the_wild','plague_hex','ash_bell'],haste:['herald_of_ash','herald_of_ice','herald_of_blood'],spread:['explosive_mark','herald_of_ash','herald_of_ice','herald_of_blood'],focus:['explosive_mark','herald_of_ash','herald_of_ice','herald_of_blood'],chain:['herald_of_blood'],ember:['herald_of_blood'],frost:['herald_of_blood'],storm:['herald_of_blood'],venom:['herald_of_blood'],leech:['herald_of_blood'],execute:['herald_of_blood'],exposing:['herald_of_blood'],corrupting:['herald_of_blood']};
const GEM_AT={};for(const k in GEM_DEFS){const [cls,id]=GEM_DEFS[k];(GEM_AT[cls]||(GEM_AT[cls]=[]))[id]=k;}
const gemTags=k=>{const t=GEM_DEFS[k][3].split(' ');if(!NO_DAMAGE.includes(k))t.push('damage');return t.some(x=>x==='poison'||x==='blood'||x==='arcane')?t.concat('chaos'):t;};
// why support s can't go on gem k, in words; '' when it fits
function supportWhyNot(s,k){if((SUPPORT_NEVER[s]||[]).includes(k))return 'Not on this skill';
  const R=SUPPORT_TAGS[s],t=gemTags(k),miss=(R.need||[]).find(x=>!t.includes(x)),bad=(R.not||[]).find(x=>t.includes(x));
  return miss?`Needs a skill with ${miss}`:bad?`Not for ${bad} skills`:'';}
const supportFitsGem=(s,k)=>!supportWhyNot(s,k);
// Skill ids: a hero's own class's skills keep their numbers (0-99); a gem from another class is its number there plus
// that class's base. Everything that stores or passes a skill id (c.skills, c.bar, c.sm, c.sup, G.sk) uses these.
const CLS_BASE={warden:100,arcanist:200,ranger:300,gravecaller:400,stormlancer:500,ashenmonk:600,hex:700,duskblade:800},CLS_OF=[null,'warden','arcanist','ranger','gravecaller','stormlancer','ashenmonk','hex','duskblade'];
const skOwner=(c,id)=>id<100?c.cls:CLS_OF[Math.floor(id/100)],skLocal=id=>id%100;
const skDef=(c,id)=>id==null?null:(SKILLS[skOwner(c,id)]||[])[skLocal(id)]||null;
const skTree=(c,id)=>TREES[skOwner(c,id)];
const gemKeyAt=(c,id)=>id==null?null:(GEM_AT[skOwner(c,id)]||[])[skLocal(id)]||null;
const gemIdOf=(c,k)=>{const D=GEM_DEFS[k];return D[0]===c.cls?D[1]:CLS_BASE[D[0]]+D[1];};
// The skill id a key has for the hero being played, and whether id is that skill.
const skId=k=>G.char?gemIdOf(G.char,k):-1;
const isSk=(id,k)=>id!=null&&id===skId(k);
// What the hero is holding, as kinds (empty hands are fists: melee), and whether that lets them use skill `id`.
function heldKinds(e=G.char.equip){const k=[e.mainhand,e.offhand].map(it=>it&&it.slot==='weapon'&&WEAPON_KIND[it.wt]).filter(Boolean);return k.length?k:['melee'];}
function skillNeed(id){const k=gemKeyAt(G.char,id),N=k&&NEED[GEM_DEFS[k][2]];return N&&N.kinds&&!heldKinds(setEquip(G.char,id)).some(x=>N.kinds.includes(x))?N:null;}
let reqMsgAt=0;
function sayNeed(N){const t=Date.now();if(t-reqMsgAt<1200)return;reqMsgAt=t;floatText(G.p.x,G.p.y-G.p.r-24,'Requires: '+N.t,'#ff9a8a',false);}
// Spirit skills: switched on instead of cast, and reserve this much Spirit while on (spirit.js). Tune here.
const SPIRIT_BASE=60,SPIRIT_PER_BOSS=15;
const SPIRIT_SKILLS={
  battle_banner:{cost:30,t:'The banner follows you and never runs out.'},
  hawk:{cost:30,t:'The hawk never leaves. It replaces your wolf.',not:'call_of_the_wild'},
  static_field:{cost:40,t:'The field around you never stops.'},
  ice_barrier:{cost:40,t:'The barrier stays until it breaks, then comes back by itself after 8s.',wait:8},
  call_of_the_wild:{cost:50,t:'When your wolf falls, a new one comes by itself after 6s. It replaces your hawk.',wait:6,not:'hawk'},
  bone_colossus:{cost:50,t:'A giant skeleton walks with you. If it falls, it rises again after 8s.',wait:8},
  skeleton_warband:{cost:40,t:'Three skeletons walk with you. When all three have fallen, they rise again after 6s.',wait:6},
  herald_of_ash:{cost:30,t:'Goes off by itself when you kill an enemy.',herald:1},
  herald_of_ice:{cost:30,t:'Goes off by itself when you kill an enemy.',herald:1},
  herald_of_blood:{cost:30,t:'Goes off by itself when you kill an enemy.',herald:1}};
