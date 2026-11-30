'use strict';
// v1.0.198: the unique and set powers a mercenary can use (companion.js): the ones that need no skill, potion, dodge,
// cooldown or block. Same strengths as the hero's (uniques.js, traits.js), measured against the mercenary's own hit,
// and everything is counted from their own hits, kills and hurts. State lives on G.comp (a fresh one after a swap).
// Each entry may have: hit(m,e,d,crit) · kill(m,e) · hurt(m,src,d) · tick(m,dt) · mul(m,e) · taken(m)
const cpAvg=m=>(m.S.dmin+m.S.dmax)/2;
const cpNth=(m,k,n)=>{m.n=m.n||{};m.n[k]=(m.n[k]||0)+1;if(m.n[k]<n)return false;m.n[k]=0;return true;};
const cpReady=(m,k,s)=>{m.at=m.at||{};if(m.at[k]!=null&&G.time-m.at[k]<s)return false;m.at[k]=G.time;return true;};
const cpNear=(x,y,R,not)=>G.enemies.filter(e=>e!==not&&!e.dead&&!e.hidden&&!(e.spawnT>0)&&Math.hypot(e.x-x,e.y-y)<R+e.r);
// Damage around a spot. A side hit: it sets off no on-hit powers.
function cpBlast(m,x,y,R,mult,col,quiet){const a=cpNear(x,y,R);for(const e of a)compHit(e,cpAvg(m)*mult,false,null,{side:true,quiet});
  if(!quiet)G.fx.push({type:'ring',x,y,r0:8,r1:R,t:0,max:0.3,col});return a.length>0;}
const cpHeal=(m,f)=>{m.hp=Math.min(m.maxHp,m.hp+m.maxHp*f);};
const cpShield=(m,f)=>{m.barrier=Math.max(m.barrier||0,m.maxHp*f);};
const cpBurn=(m,e,mult)=>{if(e.dead)return;const dps=cpAvg(m)*mult*(1-(e.dr||0));e.burnDps=e.burnT>0?Math.max(e.burnDps||0,dps):dps;e.burnT=IGNITE_T;};
const cpBleed=(m,e,mult)=>{if(e.dead||e.hp==null)return;const dps=cpAvg(m)*mult*0.8/3;e.bleedDps=e.bleedT>0?Math.max(e.bleedDps,dps):dps;e.bleedT=3;};
const cpPoison=(m,e,mult)=>{if(e.dead)return;(e.pois||(e.pois=[])).push({dps:cpAvg(m)*mult/3,t:3});if(e.pois.length>AIL_POISON_MAX)e.pois.shift();};
const cpStack=(m,k,max,t)=>{const S=m.st||(m.st={}),q=S[k]||(S[k]={n:0,t:0});q.n=Math.min(max,q.n+1);q.t=t;};
const cpN=(m,k)=>m.st&&m.st[k]&&m.st[k].t>0?m.st[k].n:0;
// A patch on the ground that hurts monsters for a while (fire trail, rot cloud).
function cpZone(m,k,x,y,r,t,mult,col,max){const Z=m.zones||(m.zones=[]),own=Z.filter(z=>z.k===k);if(own.length>=max)Z.splice(Z.indexOf(own[0]),1);Z.push({k,x,y,r,t,tick:0.25,mult,col});}
const COMP_POWERS={
  ignite:{hit:(m,e)=>cpBurn(m,e,IGNITE_MULT)},
  kindling:{hit:(m,e,d,crit)=>{if(crit&&cpReady(m,'kindling',1))cpBurn(m,e,0.2);}},
  veilCrit:{hit:(m,e,d,crit)=>{if(crit)cpHeal(m,0.01);}},
  ashChain:{hit:(m,e)=>{if(Math.random()>=ASH_CH)return;const o=cpNear(e.x,e.y,170,e)[0];if(!o)return;
    G.fx.push({type:'lflash',x:e.x,y:e.y,a:Math.atan2(o.y-e.y,o.x-e.x),len:Math.hypot(o.x-e.x,o.y-e.y),w:8,t:0,max:0.2,col:'#e0a860'});compHit(o,cpAvg(m)*ASH_MULT,false,null,{side:true});}},
  coldBite:{hit:(m,e)=>chillHit(e,BITE_SLOW,2,true),mul:(m,e)=>e.chillT>0||e.frozen>0?BITE_MUL:1},
  emberStrike:{hit:(m,e)=>{if(cpNth(m,'ember',EMBER_EVERY))cpBlast(m,e.x,e.y,80,EMBER_MULT,'#ff7a2a');}},
  shackle:{hit:(m,e)=>{if(cpNth(m,'shackle',10))e.stun=Math.max(e.stun||0,e.type==='boss'?0.18:0.6);}},
  broodBite:{hit:(m,e)=>{if(cpNth(m,'brood',8))cpPoison(m,e,0.3);}},
  plagueSpread:{mul:()=>1+PLAGUE_ADD/100,hit:(m,e)=>{if(Math.random()*100<PLAGUE_CH)cpPoison(m,e,0.3);},kill:(m,e)=>plagueSpread(e)},
  miasma:{mul:(m,e)=>e.pois&&e.pois.length?1.08:1},
  bloodrage:{mul:m=>m.hp<m.maxHp*0.5?1.25:1,kill:m=>cpHeal(m,0.02)},
  soulHarvest:{kill:m=>cpStack(m,'souls',10,4),mul:m=>1+0.02*cpN(m,'souls')},
  kingsPyre:{kill:m=>cpStack(m,'pyre',10,4),mul:m=>1+0.03*cpN(m,'pyre')},
  boneWard:{kill:m=>cpStack(m,'ward',BONE_WARD_MAX,BONE_WARD_T),taken:m=>1-BONE_WARD*cpN(m,'ward')/100},
  boneNova:{kill:m=>{if(cpNth(m,'nova',BONE_KILLS))cpBlast(m,m.x,m.y,150,BONE_MULT,'#e8e0c8');}},
  coalBurst:{kill:(m,e)=>{if(cpNth(m,'coal',6))cpBlast(m,e.x,e.y,70,0.3,'#ff7a2a');}},
  soulMend:{kill:m=>{if(cpNth(m,'mend',10))cpHeal(m,0.04);}},
  hollowGuard:{kill:m=>{if(cpNth(m,'guard',15))cpShield(m,0.08);}},
  warTribute:{kill:(m,e)=>{if(e.elite||e.zb||e.type==='boss')cpStack(m,'tribute',1,6);},mul:m=>1+0.12*cpN(m,'tribute')},
  frostSeal:{kill:(m,e)=>{if(e.chillT>0||e.frozen>0)cpHeal(m,0.01);}},
  rotBurst:{kill:(m,e)=>cpZone(m,'rot',e.x,e.y,70,3,ROT_MULT,'#9fe04a',ROT_MAX)},
  deepCalm:{taken:m=>m.hp<m.maxHp*0.5?0.93:1},
  thornBurst:{hurt:m=>{if(cpReady(m,'thorns',1))cpBlast(m,m.x,m.y,110,0.6,'#8ac060');}},
  briarGrasp:{hurt:(m,src)=>{if(src)cpBleed(m,src,0.3);}},
  rimeSkin:{hurt:(m,src)=>{if(src&&!src.dead&&!(G.time-(src.rimeAt??-99)<4)){src.rimeAt=G.time;freezeEnemy(src,1.5);}}},
  graveShell:{hurt:(m,src,d)=>{if(d>m.maxHp*0.15&&cpReady(m,'shell',10))cpShield(m,0.08);}},
  lastBreath:{hurt:m=>{if(m.hp>0&&m.hp<m.maxHp*0.3&&cpReady(m,'breath',30)){cpHeal(m,0.3);cpBlast(m,m.x,m.y,170,0.5,'#ff9a3a');}}},
  burnAura:{tick:(m,dt)=>{m.auraT=(m.auraT||0)-dt;if(m.auraT<=0){m.auraT=0.5;cpBlast(m,m.x,m.y,AURA_R,AURA_MULT,'#ff7a2a',true);}}},
  fireTrail:{tick:m=>{const L=m.trail||(m.trail={x:m.x,y:m.y});if(Math.hypot(m.x-L.x,m.y-L.y)>26){L.x=m.x;L.y=m.y;cpZone(m,'fire',m.x,m.y,36,2.5,TRAIL_MULT,'#ff7a2a',14);}}},
  coreFlare:{tick:(m,dt)=>{m.flareT=(m.flareT==null?5:m.flareT)-dt;if(m.flareT<=0){m.flareT=5;cpBlast(m,m.x,m.y,170,1.6,'#ff6a1a');}}}};
const compWorks=k=>!!COMP_POWERS[k];
// Runs hook h of every power they carry. m.deep: a power's own kills may set off more, but only so far.
function cpRun(m,h,a,b,c){const pw=m&&m.S&&m.S.pw;if(!pw||(m.deep||0)>2)return;m.deep=(m.deep||0)+1;
  try{for(const k in pw){const P=pw[k]&&COMP_POWERS[k];if(P&&P[h])P[h](m,a,b,c);}}finally{m.deep--;}}
function cpMul(m,h,e){const pw=m&&m.S&&m.S.pw;let x=1;for(const k in pw||{}){const P=pw[k]&&COMP_POWERS[k];if(P&&P[h])x*=P[h](m,e);}return x;}
// Per frame while they stand: stacks fade, ground patches burn, the timed powers run.
function cpTick(m,dt){for(const k in m.st||{})m.st[k].t-=dt;
  if(G.inTown){m.zones=[];return;}
  for(const z of m.zones||[]){z.t-=dt;z.tick-=dt;if(z.tick<=0){z.tick=0.5;cpBlast(m,z.x,z.y,z.r,z.mult,z.col,true);}
    if(Math.random()<dt*8)G.parts.push({x:z.x+rand(-z.r,z.r)*0.7,y:z.y+rand(-z.r,z.r)*0.5,vx:0,vy:-35,life:0.5,max:0.5,col:z.col,s:3});}
  if(m.zones)m.zones=m.zones.filter(z=>z.t>0);
  cpRun(m,'tick',dt);}
// On an item's card for them: which of its powers work for a mercenary.
function compPwHtml(c,it){return itemPowers(it).map(k=>`<div class="${compWorks(k)?'up':'fdim'}" style="font-size:13px">${compWorks(k)?'✓ Works for '+esc(c.comp.name):'✗ Not for a mercenary'}: ${esc(UPOW[k].t)}</div>`).join('');}
