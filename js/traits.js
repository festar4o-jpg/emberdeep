'use strict';
// v1.0.189: a second trait for every unique that had one power, and one more for each power set (act 3+).
// All numbers start LOW on purpose (the user's call): raise them from play, one line each.
// TRAITS[key]: u = the unique (or set: the set) it is added to · cls · t = card text · n = weapon-damage multiple shown on
// the card (or d = card note) · hooks, each returning true when it did something:
//   kill(e) · hit(e,o,crit) direct hits only · hurt(src) · block() · dodge() · cast(id,sk,r,big) · potion() · tick(dt)
//   mul(e) damage multiplier · taken() damage-taken multiplier
// Every effect is splashed (not a direct hit), so traits never set each other or themselves off.

// ---------- helpers ----------
// true on every n-th call for key k
const trNth=(k,n)=>{const c=G.p.trC||(G.p.trC={});c[k]=(c[k]||0)+1;if(c[k]<n)return false;c[k]=0;return true;};
// true at most once every s seconds for key k
const trReady=(k,s)=>{const c=G.p.trAt||(G.p.trAt={});if(c[k]!=null&&G.time-c[k]<s)return false;c[k]=G.time;return true;};
function trBlast(x,y,R,m,col,o){aoe(x,y,R,m,Object.assign({splashed:true},o));G.fx.push({type:'ring',x,y,r0:8,r1:R,t:0,max:0.3,col});return true;}
const trNear=(R,x=G.p.x,y=G.p.y,not)=>G.enemies.filter(e=>e!==not&&!e.dead&&!e.hidden&&!(e.spawnT>0)&&Math.hypot(e.x-x,e.y-y)<R+e.r);
// a zap on the nearest other enemy
function trZap(from,m,col,R=200){const o=trNear(R,from.x,from.y,from).sort((a,b)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(b.x-from.x,b.y-from.y))[0];if(!o)return false;
  G.fx.push({type:'bolt',pts:[{x:from.x,y:from.y},{x:o.x,y:o.y}],t:0,max:0.18,col});hitEnemy(o,m,{splashed:true,chained:true});return true;}
const trPatch=(x,y,r,t,mult,el)=>{if(G.hazards.filter(h=>h.trp).length>=6)G.hazards.splice(G.hazards.findIndex(h=>h.trp),1);G.hazards.push({sk:null,x,y,r,t,tick:0.25,mult,el,trp:true,quiet:true});return true;};
// a short damage bonus (+f) under key k; a newer one renews it
const trBuff=(k,f,t)=>{(G.p.trB||(G.p.trB={}))[k]={f,until:G.time+t};return true;};
const trGuard=(k,f,t)=>{(G.p.trG||(G.p.trG={}))[k]={f,until:G.time+t};return true;};
const trSum=o=>{let s=0;for(const k in o||{})if(o[k].until>G.time)s+=o[k].f;return s;};
const trShield=f=>{const p=G.p;p.barrier=Math.max(p.barrier||0,G.stats.life*f);p.barrierT=Math.max(p.barrierT||0,4);return true;};
const trHeal=f=>{healPlayer(G.stats.life*f,true);return true;};
const trRes=v=>{gainRes(v);return true;};
// take s seconds off every running cooldown
const trCdCut=s=>{let any=false;const cd=G.p.cd;for(let i=0;i<cd.length;i++)if(cd[i]>0){cd[i]=Math.max(0,cd[i]-s);any=true;}return any;};
const trBleed=(e,m)=>{if(e.dead)return false;bleedOn(e,rollDmg(m).d);return true;};
const trChill=(e,t=1.5)=>{if(e.dead)return false;chillHit(e,0.25,t,true);return true;};
const trStun=(e,t)=>{if(e.dead)return false;e.stun=Math.max(e.stun||0,e.type==='boss'?t*0.3:t);return true;};
const trShot=(a,m,col,extra)=>{const p=G.p,face=p.face;shoot({x:p.x+Math.cos(a)*100,y:p.y+Math.sin(a)*100},640,5,col,Object.assign({mult:m,pierce:1},extra));p.face=face;return true;};
const trBurst=(n,m,col,extra)=>{for(let k=0;k<n;k++)trShot(k/n*TAU,m,col,extra);return true;};
// a storm that follows you (Tome of Endless Winter): skillalts.js skzTick runs it through RZ
RZ.snow=(z,p,dt)=>{z.x=p.x;z.y=p.y;z.tick-=dt;if(fr(0,1)<0.8)part(z.x+fr(-z.R,z.R),z.y+fr(-z.R,z.R)-30,fr(-30,30),90,0.3,'#dff4ff',2);
  if(z.tick<=0){z.tick=0.5;for(const e of trNear(z.R,z.x,z.y)){chillHit(e,0.2,0.8,true);hitEnemy(e,z.m,{splashed:true,quiet:true,el:'cold'});}}};

const TRAITS={
  // ---------- v1.0.241: 28 uniques, each a main power (main: never rolled on another unique) and a second trait ----------
  uqTwin:{u:'widowlantern',main:1,cls:'gravecaller',t:"You raise twice as many skeletons, but each has half the Life",d:'Risen ones too'},
  uqTwin2:{u:'widowlantern',cls:'gravecaller',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('uqTwin2',8)&&trHeal(0.02)},
  uqMend:{u:'bonewhisper',main:1,cls:'gravecaller',t:"Every kill heals your skeletons",d:'15% of their Life',kill:()=>{let any=false;for(const w of G.pets||[])if(w.kind==='skel'&&w.hp>0){w.hp=Math.min(w.maxHp,w.hp+w.maxHp*0.15);any=true;}return any;}},
  uqMend2:{u:'bonewhisper',cls:'gravecaller',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('uqMend2',10)&&trShield(0.06)},
  uqSexton:{u:'sexton',main:1,cls:'gravecaller',t:"Being hit calls a skeleton up beside you for 6s (every 5s at most)",d:'It bites like a risen monster',hurt:()=>{if(!trReady('uqSexton',5))return false;skelMake('risen',0,{life:0.3,m:0.8,t:6});return true;}},
  uqSexton2:{u:'sexton',cls:'gravecaller',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('uqSexton2',10)&&(trCdCut(0.5),true)},
  uqReturn:{u:'returningpoint',main:1,cls:'stormlancer',t:"Your thrown spear flies back and hits everything again",d:'Same damage on the way back'},
  uqReturn2:{u:'returningpoint',cls:'stormlancer',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('uqReturn2',10)&&(trCdCut(0.5),true)},
  uqRain:{u:'rainmaker',main:1,cls:'stormlancer',t:"Static Vault also drops lightning on 3 enemies",n:0.9,cast:id=>{if(!isSk(id,'static_vault'))return false;for(const e of trNear(330).slice(0,3))lanceStrike(e,0.9,{splashed:true});return true;}},
  uqRain2:{u:'rainmaker',cls:'stormlancer',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('uqRain2',8)&&trHeal(0.02)},
  uqBolt:{u:'grounding',main:1,cls:'stormlancer',t:"A critical hit calls a lightning bolt down on the enemy (once a second at most)",n:1.2,hit:(e,o,crit)=>{if(!crit||e.dead||!trReady('uqBolt',1))return false;lanceStrike(e,1.2,{splashed:true});return true;}},
  uqBolt2:{u:'grounding',cls:'stormlancer',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('uqBolt2',10)&&trShield(0.06)},
  uqGong:{u:'hollowgong',main:1,cls:'ashenmonk',t:"Your ember blast needs 10 attacks, and is three times as big",d:'Triple damage, 60% wider'},
  uqGong2:{u:'hollowgong',cls:'ashenmonk',t:'Every 8th hit jumps a spark to a nearby enemy',n:0.5,hit:e=>trNth('uqGong2',8)&&trZap(e,0.5,'#ffd36b')},
  uqPrayer:{u:'cinderprayer',main:1,cls:'ashenmonk',t:"You deal 6% more damage for each ember circling you",d:'Up to +30% when you are one attack from the blast',mul:()=>1+0.06*(G.p.monkN||0)},
  uqPrayer2:{u:'cinderprayer',cls:'ashenmonk',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('uqPrayer2',10)&&(trCdCut(0.5),true)},
  uqTongue:{u:'ashentongue',main:1,cls:'ashenmonk',t:"Palm Strike also bursts around you",n:1.6,cast:id=>isSk(id,'palm_strike')&&trBlast(G.p.x,G.p.y,185,1.6,'#ff8a2a')},
  uqTongue2:{u:'ashentongue',cls:'ashenmonk',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('uqTongue2',8)&&trHeal(0.02)},
  uqBounce:{u:'crowbargain',main:1,cls:'ranger',t:"Your arrows bounce off walls",d:'Up to 3 times'},
  uqBounce2:{u:'crowbargain',cls:'ranger',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('uqBounce2',10)&&trShield(0.06)},
  uqStill:{u:'patience',main:1,cls:'ranger',t:"After standing still for a second, you deal 35% more damage",d:'+35% damage until you move',tick:()=>{const p=G.p;if(p.uqX==null||Math.hypot(p.x-p.uqX,p.y-p.uqY)>4){p.uqX=p.x;p.uqY=p.y;p.uqSince=G.time;}return false;},mul:()=>G.p.uqSince!=null&&G.time-G.p.uqSince>=1?1.35:1},
  uqStill2:{u:'patience',cls:'ranger',t:'Every 8th hit jumps a spark to a nearby enemy',n:0.5,hit:e=>trNth('uqStill2',8)&&trZap(e,0.5,'#ffd36b')},
  uqFinish:{u:'lastword',main:1,cls:'ranger',t:"Your hits finish off enemies below 15% Life",d:'Not bosses',hit:e=>{if(e.dead||e.type==='boss'||e.zb||e.hp<=0||e.hp>e.maxHp*0.15)return false;e.hp=0;floatText(e.x,e.y-e.r-20,'Finished','#ffd36b',false);killEnemy(e);return true;}},
  uqFinish2:{u:'lastword',cls:'ranger',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('uqFinish2',10)&&(trCdCut(0.5),true)},
  uqStubborn:{u:'stubborndoor',main:1,cls:'warden',t:"You can't be Frozen",d:'You can still be chilled'},
  uqStubborn2:{u:'stubborndoor',cls:'warden',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('uqStubborn2',8)&&trHeal(0.02)},
  uqFirstCut:{u:'widowmaker',main:1,cls:'warden',t:"Enemies above 90% Life take 60% more damage from you",d:'+60% on the opening blow',mul:e=>e&&e.hp>e.maxHp*0.9?1.6:1},
  uqFirstCut2:{u:'widowmaker',cls:'warden',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('uqFirstCut2',10)&&trShield(0.06)},
  uqReach:{u:'longreach',main:1,cls:'warden',t:"Every 4th hit sends a shockwave around the enemy",n:1.2,hit:e=>trNth('uqReach',4)&&trBlast(e.x,e.y,130,1.2,'#ffd090')},
  uqReach2:{u:'longreach',cls:'warden',t:'Every 8th hit jumps a spark to a nearby enemy',n:0.5,hit:e=>trNth('uqReach2',8)&&trZap(e,0.5,'#ffd36b')},
  uqCandle:{u:'candle',main:1,cls:'arcanist',t:"Your skills cost Life instead of Mana, and you deal 40% more damage",d:'+40% damage',mul:()=>1.4},
  uqCandle2:{u:'candle',cls:'arcanist',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('uqCandle2',10)&&(trCdCut(0.5),true)},
  uqClock:{u:'frozenclock',main:1,cls:'arcanist',t:"Every 6th skill you use takes 1.5s off your cooldowns",d:'1.5s off each',cast:()=>trNth('uqClock',6)&&(trCdCut(1.5),true)},
  uqClock2:{u:'frozenclock',cls:'arcanist',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('uqClock2',8)&&trHeal(0.02)},
  uqSong:{u:'voidsong',main:1,cls:'arcanist',t:"Killing an enemy fires 6 void bolts outward (every second at most)",n:0.6,kill:()=>trReady('uqSong',1)&&trBurst(6,0.6,'#a050ff')},
  uqSong2:{u:'voidsong',cls:'arcanist',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('uqSong2',10)&&trShield(0.06)},
  uqCrown:{u:'borrowedcrown',main:1,t:"Your highest skill gem gets +3 levels",d:'Whichever it is at the time'},
  uqCrown2:{u:'borrowedcrown',t:'Every 8th hit jumps a spark to a nearby enemy',n:0.5,hit:e=>trNth('uqCrown2',8)&&trZap(e,0.5,'#ffd36b')},
  uqMiser:{u:'miserteeth',main:1,t:"You deal 1% more damage for every 10,000 gold you carry",d:'Up to +40%',mul:()=>1+Math.min(0.4,Math.floor((G.char.gold||0)/1e4)/100)},
  uqMiser2:{u:'miserteeth',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('uqMiser2',10)&&(trCdCut(0.5),true)},
  uqSnack:{u:'breakfast',main:1,t:"Drinking a potion gives you 25% more damage for 6s",d:'+25% damage for 6s',potion:()=>trBuff('uqSnack',0.25,6)},
  uqSnack2:{u:'breakfast',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('uqSnack2',8)&&trHeal(0.02)},
  uqGlass:{u:'glasspromise',main:1,t:"You deal 35% more damage, and take 20% more",d:'Both, always',mul:()=>1.35,taken:()=>1.2},
  uqGlass2:{u:'glasspromise',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('uqGlass2',10)&&trShield(0.06)},
  uqSoles:{u:'pilgrim',main:1,t:"Dodging heals you (every 3s at most)",d:'4% of your Life',dodge:()=>trReady('uqSoles',3)&&trHeal(0.04)},
  uqSoles2:{u:'pilgrim',t:'Every 8th hit jumps a spark to a nearby enemy',n:0.5,hit:e=>trNth('uqSoles2',8)&&trZap(e,0.5,'#ffd36b')},
  uqButter:{u:'butterfingers',main:1,t:"Every 25th kill drops an extra item",d:'Any rarity',kill:e=>{if(!trNth('uqButter',25))return false;dropItem(e.x,e.y,rollDrop(G.char,PD(),1,0,{act:dropAct(PD())}));return true;}},
  uqButter2:{u:'butterfingers',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('uqButter2',10)&&(trCdCut(0.5),true)},
  uqSecond:{u:'understudy',main:1,t:"Dropping below 25% Life heals you for 40% of it (once a minute)",d:'40% of your Life',tick:()=>G.p.hp>0&&G.p.hp<G.stats.life*0.25&&trReady('uqSecond',60)&&trHeal(0.4)},
  uqSecond2:{u:'understudy',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('uqSecond2',8)&&trHeal(0.02)},
  uqCoat:{u:'thundercoat',main:1,t:"Being hit zaps up to 3 enemies near you (every 2s at most)",n:0.7,hurt:()=>{if(!trReady('uqCoat',2))return false;for(const e of trNear(220).slice(0,3)){G.fx.push({type:'bolt',pts:[{x:G.p.x,y:G.p.y},{x:e.x,y:e.y}],t:0,max:0.18});hitEnemy(e,0.7,{splashed:true,chained:true});}return true;}},
  uqCoat2:{u:'thundercoat',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('uqCoat2',10)&&trShield(0.06)},
  uqKnot:{u:'hangmanknot',main:1,t:"Bosses take 30% more damage from you",d:'+30% against bosses',mul:e=>e&&(e.type==='boss'||e.zb)?1.3:1},
  uqKnot2:{u:'hangmanknot',t:'Every 8th hit jumps a spark to a nearby enemy',n:0.5,hit:e=>trNth('uqKnot2',8)&&trZap(e,0.5,'#ffd36b')},
  uqPage:{u:'lastpage',main:1,t:"Every skill you use has an 8% chance to reset all your cooldowns",d:'8% chance',cast:()=>{if(Math.random()>=0.08)return false;later(0,()=>G.p.cd.fill(0));return true;}},
  uqPage2:{u:'lastpage',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('uqPage2',10)&&(trCdCut(0.5),true)},
  // ---------- v1.0.240: the main power of each new set (some effects live in the class's own file) ----------
  setPlague:{set:'plaguerags',cls:'gravecaller',t:'Poisoned enemies explode when they die',n:0.9,kill:e=>{if(!(e.pois&&e.pois.length))return false;const x=e.x,y=e.y;later(0.1,()=>trBlast(x,y,105,0.9,'#8ae05a'));return true;}},
  setFuneral:{set:'funeral',cls:'gravecaller',t:'Each of your skeletons gets up once more after it falls',d:'At full Life'},
  setSkyborn:{set:'skyborn',cls:'stormlancer',t:'Lightning Throw throws three spears in a fan',d:'All three hit in full. You land with the middle one'},
  setLiving:{set:'livingstorm',cls:'stormlancer',t:'Your Static lightning always crits, and strikes a second time',d:'The second strike comes 0.25s later'},
  setLastBell:{set:'lastbell',cls:'ashenmonk',t:'Your ember blast goes off twice',d:'0.6s later, same damage'},
  setSteps:{set:'steps',cls:'ashenmonk',t:'Flicker Step leaves a shadow of you that keeps fighting for 4s',n:0.6},
  setQuiet:{set:'quiethouse',cls:'duskblade',t:'Stealth gives you three sure crits instead of one',d:'You stay hidden until the third, or until it runs out'},
  setSilent:{set:'silent',cls:'ranger',t:'Your first arrow into an unhurt enemy deals double damage',d:'Against enemies at full Life'},
  setGambler:{set:'gambler',t:'A critical hit sometimes knocks gold or an item out of the enemy',d:'15% on a crit, every 3s at most',hit:(e,o,crit)=>{if(!crit||!trReady('setGambler',3)||Math.random()>=0.15)return false;dropGold(e.x,e.y,PD()*12);if(Math.random()<0.2)dropItem(e.x,e.y,rollDrop(G.char,PD(),1,0,{act:dropAct(PD())}));return true;}},
  setFirstKing:{set:'firstking',t:'Below half Life, you deal 40% more damage and take 20% less',d:'+40% damage, 20% less taken',mul:()=>G.p.hp<G.stats.life*0.5?1.4:1,taken:()=>G.p.hp<G.stats.life*0.5?0.8:1},
  // ---------- Duskblade (v1.0.268) ----------
  quietCut:{u:'secondsilence',cls:'duskblade',t:'Every 8th hit jumps a knife to a nearby enemy',n:0.5,hit:e=>trNth('quietCut',8)&&trZap(e,0.5,'#9b6dff')},
  faceless:{u:'unseenface',cls:'duskblade',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('faceless',10)&&trShield(0.06)},
  oilFingers:{u:'tinkerfingers',cls:'duskblade',t:'Casting Jaw Trap gives back some Focus',d:'12 Focus',cast:id=>isSk(id,'jaw_trap')&&trRes(12)},
  widowDue:{u:'widowkiss',cls:'duskblade',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('widowDue',8)&&trHeal(0.02)},
  skinShed:{u:'nightskin',cls:'duskblade',t:'Your dodge cuts everything around you (every 4s at most)',n:0.6,dodge:()=>trReady('skinShed',4)&&trBlast(G.p.x,G.p.y,100,0.6,'#9b6dff')},
  lastLook:{u:'lastlight',cls:'duskblade',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('lastLook',10)&&(trCdCut(0.5),true)},
  // ---------- Ashen Monk (v1.0.237) ----------
  matins:{u:'morningbell',cls:'ashenmonk',t:'Every 8th hit bursts fire around the enemy',n:0.5,hit:e=>trNth('matins',8)&&trBlast(e.x,e.y,90,0.5,'#ff8a2a')},
  coalWalk:{u:'ashfeet',cls:'ashenmonk',t:'Your dodge leaves burning coals behind (every 4s at most)',n:0.1,dodge:()=>trReady('coalWalk',4)&&trPatch(G.p.x,G.p.y,60,2,0.1)},
  unshaken:{u:'quietmind',cls:'ashenmonk',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('unshaken',10)&&trShield(0.06)},
  rosary:{u:'prayerknot',cls:'ashenmonk',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('rosary',8)&&trHeal(0.02)},
  silkBreath:{u:'cindersilk',cls:'ashenmonk',t:'Casting Ash Bell gives back some Focus',d:'12 Focus',cast:id=>isSk(id,'ash_bell')&&trRes(12)},
  lastRites:{u:'lastember',cls:'ashenmonk',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('lastRites',10)&&(trCdCut(0.5),true)},
  // ---------- Stormlancer (v1.0.236) ----------
  needleSpark:{u:'skyneedle',cls:'stormlancer',t:'Every 8th hit jumps lightning to a nearby enemy',n:0.5,hit:e=>trNth('needleSpark',8)&&trZap(e,0.5,'#ffe24a')},
  galeSpring:{u:'galesteps',cls:'stormlancer',t:'Your dodge gives you 8% more damage for 3s',d:'+8% damage for 3s',dodge:()=>trBuff('galeSpring',0.08,3)},
  browBolt:{u:'thunderbrow',cls:'stormlancer',t:'Being hit bursts lightning around you (every 4s at most)',n:0.5,hurt:()=>trReady('browBolt',4)&&trBlast(G.p.x,G.p.y,120,0.5,'#ffe24a')},
  baton:{u:'conductor',cls:'stormlancer',t:'Casting Storm Call gives back some Focus',d:'12 Focus',cast:id=>isSk(id,'storm_call')&&trRes(12)},
  hideSpark:{u:'stormhide',cls:'stormlancer',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('hideSpark',8)&&trHeal(0.02)},
  splitSky:{u:'heavensplit',cls:'stormlancer',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('splitSky',10)&&(trCdCut(0.5),true)},
  // ---------- Gravecaller (v1.0.235) ----------
  marrowInk:{u:'marrowbook',cls:'gravecaller',t:'Casting Corpse Explosion gives back some Mana',d:'8 Mana',cast:id=>isSk(id,'corpse_explosion')&&trRes(8)},
  graveTithe:{u:'gravespade',cls:'gravecaller',t:'Every 8th kill heals you',d:'2% of your Life',kill:()=>trNth('graveTithe',8)&&trHeal(0.02)},
  splinters:{u:'charnelcrown',cls:'gravecaller',t:'Being hit bursts bone splinters around you (every 4s at most)',n:0.5,hurt:()=>trReady('splinters',4)&&trBlast(G.p.x,G.p.y,120,0.5,'#e0d8c0')},
  graveFrost:{u:'coldhands',cls:'gravecaller',t:'Every 5th kill sends frost into a nearby enemy',n:0.5,kill:e=>trNth('graveFrost',5)&&trZap(e,0.5,'#9fe4ff')},
  burialVeil:{u:'unburied',cls:'gravecaller',t:'Being hit wraps you in a barrier (every 10s at most)',d:'Barrier of 6% of your Life',hurt:()=>trReady('burialVeil',10)&&trShield(0.06)},
  deathKnell:{u:'finalbell',cls:'gravecaller',t:'Every 10th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('deathKnell',10)&&(trCdCut(0.5),true)},
  // ---------- Warden ----------
  magmaStep:{u:'emberfall',cls:'warden',t:'Your dodge leaves burning ground behind (every 4s at most)',n:0.1,dodge:()=>trReady('magmaStep',4)&&trPatch(G.p.x,G.p.y,60,2,0.1)},
  eyeOfStorm:{u:'cyclone',cls:'warden',t:'While spinning, you take 8% less damage',d:'8% less damage during Whirlwind',taken:()=>G.p.spin>0?0.92:1},
  rubble:{u:'quakeplate',cls:'warden',t:'Hitting an armour-broken enemy gives you a small barrier (every 6s at most)',d:'Barrier of 6% of your Life',hit:e=>e.brokenUntil>G.time&&trReady('rubble',6)&&trShield(0.06)},
  aftershock:{u:'tremorblade',cls:'warden',t:'Every 8th hit cracks the ground and stuns around the target',n:0.35,hit:e=>trNth('aftershock',8)&&trBlast(e.x,e.y,70,0.35,'#ffd090',{stun:0.4})},
  riptide:{u:'maelstrom',cls:'warden',t:'Whirlwind heals you a little for each enemy it kills',d:'1.5% Life for each kill while spinning',kill:()=>G.p.spin>0&&trHeal(0.015)},
  redLanding:{u:'bloodleap',cls:'warden',t:'Leap Slam makes enemies around your landing Bleed',n:0.35,cast:(id)=>{if(!isSk(id,'leap_slam'))return false;G.delayed.push({sk:id,t:0.45,fn:()=>{for(const e of trNear(110))trBleed(e,0.35);}});return true;}},
  // ---------- Arcanist ----------
  wandEcho:{u:'echoes',cls:'arcanist',t:'Every 5th skill (not your basic attack) happens twice',d:'Every 5th skill',cast:(id,sk,r,big)=>{if(!big||isSk(id,'storm_step')||!trNth('wandEcho',5))return false; /* 15: Storm Step would move you again */
    G.delayed.push({sk:id,t:0.35,fn:()=>{if(!G.p.dead){sk.cast(r);floatText(G.p.x,G.p.y-G.p.r-24,'Echo!','#c48bff',false);}}});return true;}},
  snowstorm:{u:'winter',cls:'arcanist',t:'Frost Nova leaves a snowstorm that follows you for 3s',n:0.12,cast:id=>{if(!isSk(id,'frost_nova'))return false;G.skz=G.skz.filter(z=>z.k!=='snow');G.skz.push({k:'snow',x:G.p.x,y:G.p.y,t:3,tick:0,R:110,m:0.12,sk:id});return true;}},
  manaSurge:{u:'sorrows',cls:'arcanist',t:'At full Mana, your next skill (not your basic attack) spends 20% more of your Mana and you deal 20% more damage for 1.5s',d:'+20% damage for 1.5s',
    cast:(id,sk,r,big,full)=>{if(!big||!full)return false;G.p.res=Math.max(0,G.p.res-G.stats.res*0.2);floatText(G.p.x,G.p.y-G.p.r-24,'Surge','#9ab0ff',false);return trBuff('manaSurge',0.2,1.5);}},
  starEmbers:{u:'starcaller',cls:'arcanist',t:'Every 4th enemy you kill bursts into burning ash',n:0.35,kill:e=>trNth('starEmbers',4)&&trBlast(e.x,e.y,70,0.35,'#ff8a2a')},
  staticCharge:{u:'stormband',cls:'arcanist',t:'Every 6th hit arcs lightning to another enemy',n:0.3,hit:e=>trNth('staticCharge',6)&&trZap(e,0.3,'#ffe24a')},
  ninthCircle:{u:'ninth',cls:'arcanist',t:'Every 12th hit releases a circle of 9 small bolts',n:0.15,hit:()=>trNth('ninthCircle',12)&&trBurst(9,0.15,'#d8a0ff')},
  cinderTrail:{u:'scattering',cls:'arcanist',t:'Every 5th kill leaves burning ground',n:0.1,kill:e=>trNth('cinderTrail',5)&&trPatch(e.x,e.y,55,2.5,0.1,'fire')},
  rimeShell:{u:'rimeheart',cls:'arcanist',t:'Frost Nova wraps you in an ice barrier',d:'Barrier of 8% of your Life',cast:id=>isSk(id,'frost_nova')&&trShield(0.08)},
  stormTap:{u:'stormcaller',cls:'arcanist',t:'Critical hits give back Mana (twice a second at most)',d:'+3 Mana',hit:(e,o,crit)=>crit&&trReady('stormTap',0.5)&&trRes(3)},
  starGazer:{u:'fallingsky',cls:'arcanist',t:'Standing near 4 or more enemies, you deal 10% more damage',d:'+10% damage',tick:()=>trNear(180).length>=4&&trBuff('starGazer',0.1,0.5)},
  // ---------- Ranger ----------
  splinter:{u:'thornspine',cls:'ranger',t:'Every 6th hit throws thorns that make nearby enemies Bleed',n:0.3,hit:e=>{if(!trNth('splinter',6))return false;for(const o of trNear(80,e.x,e.y))trBleed(o,0.3);G.fx.push({type:'ring',x:e.x,y:e.y,r0:8,r1:80,t:0,max:0.3,col:'#8ac060'});return true;}},
  secondWolf:{u:'wolfmother',cls:'ranger',t:'A second, young wolf answers your call (40% damage, half the Life)',d:'40% damage, 50% Life'}, // ranger.js callWolf
  cloudburst:{u:'endlessrain',cls:'ranger',t:'Every 10th kill, a short burst of arrows falls where the enemy died',n:0.4,kill:e=>trNth('cloudburst',10)&&trBlast(e.x,e.y,90,0.4,'#e8dcc4')},
  stormStep:{u:'stormstring',cls:'ranger',t:'Your dodge zaps the nearest enemy',n:0.4,dodge:()=>trZap(G.p,0.4,'#a0d0ff')},
  executioner:{u:'heartseeker',cls:'ranger',t:'You deal 12% more damage to enemies below 25% Life',d:'+12% damage below 25% Life',mul:e=>e.hp<e.maxHp*0.25?1.12:1},
  snarePull:{u:'snaretooth',cls:'ranger',t:'A trap that springs first drags nearby enemies into its middle',d:'Reaches 4 tiles; heavy monsters and bosses move less'}, // ranger.js RZ.trap
  talonRain:{u:'falconer',cls:'ranger',t:'When your hawk hits an enemy that is already Marked, arrows rain around it',n:0.35}, // ranger.js hawkTick
  tailwind:{u:'galeforce',cls:'ranger',t:'After a dodge you deal 10% more damage for 2s',d:'+10% damage for 2s',dodge:()=>trBuff('tailwind',0.1,2)},
  // ---------- anyone ----------
  soulMend:{u:'soulcage',t:'Every 10th kill releases a soul that heals you',d:'Heals 4% of your Life',kill:()=>trNth('soulMend',10)&&trHeal(0.04)},
  briarGrasp:{u:'briar',t:'An enemy that hits you starts to Bleed',n:0.3,hurt:src=>!!src&&src.hp!=null&&trBleed(src,0.3)},
  coalBurst:{u:'coalheart',t:'Every 6th kill bursts into hot coals',n:0.3,kill:e=>trNth('coalBurst',6)&&trBlast(e.x,e.y,70,0.3,'#ff7a2a')},
  deepCalm:{u:'deepheart',t:'Below 50% Life you take 7% less damage',d:'7% less damage',taken:()=>G.p.hp<G.stats.life*0.5?0.93:1},
  hotFeet:{u:'ashwalker',t:'After a dodge you take 10% less damage for 2s',d:'10% less damage for 2s',dodge:()=>trGuard('hotFeet',0.1,2)},
  volatile:{u:'alchemist',t:'Drinking a potion bursts fumes around you',n:0.5,potion:()=>trBlast(G.p.x,G.p.y,110,0.5,'#8ae05a')},
  tailBite:{u:'ouroboros',t:'Every 8th kill takes 0.5s off your cooldowns',d:'0.5s off each',kill:()=>trNth('tailBite',8)&&(trCdCut(0.5),true)},
  hollowGuard:{u:'varrokcrown',t:'Every 15th kill raises a bone barrier',d:'Barrier of 8% of your Life',kill:()=>trNth('hollowGuard',15)&&trShield(0.08)},
  shackle:{u:'tyrantchain',t:'Every 10th hit shackles the enemy, stunning it',d:'Stun for 0.6s (bosses much less)',hit:e=>trNth('shackle',10)&&trStun(e,0.6)},
  broodBite:{u:'rotbrood',t:'Every 8th hit Poisons the enemy',n:0.3,hit:e=>{if(!trNth('broodBite',8)||e.dead)return false;(e.pois||(e.pois=[])).push({dps:rollDmg(0.3).d/3,t:3});if(e.pois.length>AIL_POISON_MAX)e.pois.shift();return true;}},
  frostbite:{u:'frozenshard',t:'Your dodge Chills enemies around you',d:'Chill for 1.5s',dodge:()=>{const a=trNear(110);for(const e of a)trChill(e);return a.length>0;}},
  warTribute:{u:'cinderbrand',t:'Killing a champion or boss gives 12% more damage for 6s',d:'+12% damage for 6s',kill:e=>(e.elite||e.zb||e.type==='boss')&&trBuff('warTribute',0.12,6)},
  graveShell:{u:'ossuary',t:'A hit that takes over 15% of your Life raises a barrier (every 10s at most)',d:'Barrier of 8% of your Life',hurt:(src,d)=>d>G.stats.life*0.15&&trReady('graveShell',10)&&trShield(0.08)},
  tyrantPace:{u:'tyrantstride',t:'Each kill takes a little off your dodge cooldown',d:'0.2s per kill',kill:()=>{const p=G.p;if(!(p.dodgeCd>0))return false;p.dodgeCd=Math.max(0,p.dodgeCd-0.2);return true;}},
  miasma:{u:'plaguelocket',t:'You deal 8% more damage to Poisoned enemies',d:'+8% damage',mul:e=>e.pois&&e.pois.length?1.08:1},
  frostSeal:{u:'rimeseal',t:'Chilled and Frozen enemies you kill give back Life',d:'1% of your Life',kill:e=>(e.chillT>0||e.frozen>0)&&trHeal(0.01)},
  kindling:{u:'cindergrasp',t:'Critical hits set the enemy burning (once a second at most)',n:0.2,hit:(e,o,crit)=>{if(!crit||e.dead||!trReady('kindling',1))return false;ignite(e);return true;}},
  // ---------- sets: one more piece of the full bonus (act 3+) ----------
  emberOath:{set:'cinderguard',cls:'warden',t:'Every 8th kill gives you 10% more damage for 4s',d:'+10% damage for 4s',kill:()=>trNth('emberOath',8)&&trBuff('emberOath',0.1,4)},
  royalGuard:{set:'hollowking',cls:'warden',t:'Blocking heals you a little (every 2s at most)',d:'2% of your Life',block:()=>trReady('royalGuard',2)&&trHeal(0.02)},
  winterHeart:{set:'frostbound',cls:'arcanist',t:'You take 10% less damage for 3s after casting Frost Nova',d:'10% less damage for 3s',cast:id=>isSk(id,'frost_nova')&&trGuard('winterHeart',0.1,3)},
  liveWire:{set:'stormweaver',cls:'arcanist',t:'Being hit zaps a nearby enemy (every 3s at most)',n:0.5,hurt:()=>trReady('liveWire',3)&&trZap(G.p,0.5,'#6a96ff')},
  swornResolve:{set:'oathsworn',cls:'warden',t:'While spinning you deal 8% more damage',d:'+8% damage during Whirlwind',mul:()=>G.p.spin>0?1.08:1},
  stolenTime:{set:'unseenhour',t:'Every 10th critical hit takes 0.5s off your cooldowns',d:'0.5s off each',hit:(e,o,crit)=>crit&&trNth('stolenTime',10)&&(trCdCut(0.5),true)},
  emberWard:{set:'embercore',t:'Every 12s the Ember Core wraps you in a barrier',d:'Barrier of 8% of your Life',tick:()=>trReady('emberWard',12)&&trShield(0.08)},
  packBond:{set:'wildhunt',cls:'ranger',t:'Every 6th kill heals you and your wolf',d:'2% Life, wolf 15%',kill:()=>{if(!trNth('packBond',6))return false;for(const w of G.pets||[])if(w.kind==='wolf')w.hp=Math.min(w.maxHp,w.hp+w.maxHp*0.15);return trHeal(0.02);}}
};
// Cards and drops use the same lists as every other power.
for(const k in TRAITS){const T=TRAITS[k];UPOW[k]={cls:T.cls||null,t:T.t,d:()=>T.n?pwDet(T.n):T.d};if(T.u)UNIQUES[T.u].pw.push(k);else SETS[T.set].full.push({pw:k});}

// ---------- the hooks (game.js, skills.js, ui.js, uniques.js) ----------
// Runs hook h of every worn trait.
function trRun(h,a,b,c,d,e){const pw=G.stats&&G.stats.pw;if(!pw||!G.p||G.p.dead)return;
  for(const k in pw){const T=TRAITS[k];if(T&&T[h]&&T[h](a,b,c,d,e))(G.p.trOn||(G.p.trOn={}))[k]=1;}} // trOn: which fired (tests)
function trMul(e){let m=1+trSum(G.p.trB);const pw=G.stats.pw;for(const k in pw){const T=TRAITS[k];if(T&&T.mul){const x=T.mul(e);if(x!==1){m*=x;(G.p.trOn||(G.p.trOn={}))[k]=1;}}}return m;}
function trTaken(){let m=Math.max(0.8,1-trSum(G.p.trG));const pw=G.stats.pw;for(const k in pw){const T=TRAITS[k];if(T&&T.taken){const x=T.taken();if(x!==1){m*=x;(G.p.trOn||(G.p.trOn={}))[k]=1;}}}return m;}
