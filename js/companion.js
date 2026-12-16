'use strict';
// v1.0.179: a hired fighter, one per hero. v1.0.193: mercenaries with their own stats, like Diablo 2's: one type per act,
// hired in that act's town (acts 3-5 come later). c.comp = {name, type, pick, gear:{weapon, helm, body, gloves, boots}}.
// Their level is yours. Their damage, Life, armour and resistances come from their level and their own gear (the same
// item stats as yours, and the powers that need no skill: comppowers.js), and monster hits, shots and ground fire hurt them
// through their armour and resistances. They fall after a while (back after COMP_REVIVE seconds or in town).
// A hero who hired before the types (type null) picks one for free; until then they wait.
const COMP_SLOTS=['weapon','helm','body','gloves','boots'],COMP_REVIVE=20,COMP_SWING=0.35,COMP_BITE=1.2,COMP_LEASH=270,COMP_FAR=620,COMP_SPD=205;
// act: whose town hires them (0 = Act 1). fig: whose painted figure. wts: the weapons they can use. hit, life: how hard
// they strike and how tough they are. range: 0 fights up close. bare: what they wear and hold before you give them gear.
const COMP_TYPES={
  scout:{act:0,title:'Crypt Scout',fig:'ranger',names:['Mira','Sefa','Ilse'],wts:['shortbow','longbow','crossbow','recurve','repeater','greatbow','hornbow','warbow','dragonbow'],use:'bows and crossbows',hit:0.85,life:0.9,range:250,
    d:'Shoots from a distance with fire or frost arrows.',bare:{body:{kind:'leather'},boots:{kind:'treads'},weapon:{slot:'weapon',wt:'shortbow'}},shot:'arrow',picks:['fire','cold'],aura:'aim'},
  guard:{act:1,title:'Dune Guard',fig:'warden',names:['Garrick','Dunn','Torren'],wts:['spear','greataxe','halberd','scythe'],use:'spears and great axes',hit:1.1,life:1.25,range:0,
    d:'Fights up close with a long weapon and carries an aura that helps you both.',bare:{body:{kind:'chain'},boots:{kind:'treads'},weapon:{slot:'weapon',wt:'spear'}},picks:['might','defy','prayer','thorns','frost']},
  // v1.0.202: Acts 3-5. The Knight has no shield slot yet (the Dune Guard's aura list, tougher); the Reaver hits hardest.
  mystic:{act:2,title:'Marsh Mystic',fig:'arcanist',names:['Veyra','Oshun','Maelis'],wts:['wand','scepter','staff','rod','thornstaff','runewand','skullwand','crystalstaff','voidstaff'],use:'wands, scepters and staves',hit:0.95,life:0.85,range:230,
    d:'Casts fire, frost or lightning bolts from a distance and keeps you mended with Prayer.',bare:{body:{kind:'robe'},boots:{kind:'striders'},weapon:{slot:'weapon',wt:'staff'}},shot:'bolt',picks:['fire','cold','lightning'],aura:'prayer'},
  knight:{act:3,title:'Citadel Knight',fig:'warden',names:['Aldric','Brandt','Corvin'],wts:['sword','mace','axe','scimitar','flail','rapier'],use:'swords, maces and axes',hit:1,life:1.5,range:0,
    d:'A sturdy fighter up close with an aura of your choice. The toughest of the three melee mercenaries.',bare:{body:{kind:'plate'},boots:{kind:'greaves'},weapon:{slot:'weapon',wt:'sword'}},picks:['might','defy','prayer','thorns','frost']},
  reaver:{act:4,title:'Ember Reaver',fig:'warden',names:['Kharn','Vulk','Zaru'],wts:['greatsword','maul','greataxe','spear','katana','scythe','halberd','executioner','titanblade','reaper'],use:'two-handed weapons',hit:1.35,life:1.1,range:0,
    d:'Hits hardest of all with a two-handed weapon and carries an aura of might, thorns or frost.',bare:{body:{kind:'chain'},boots:{kind:'treads'},weapon:{slot:'weapon',wt:'greatsword'}},picks:['might','thorns','frost']}};
// v1.0.194: auras, like Diablo 2's Act 2 mercenaries. They help you and the mercenary while they stand (not in town) and
// grow with your level up to 40. v(level): the strength.
const compGrow=(a,b,l)=>a+(b-a)*Math.min(1,l/40);
const COMP_AURAS={
  might:{name:'Might',col:'#ff5a3a',v:l=>compGrow(0.08,0.15,l),d:v=>`+${Math.round(v*100)}% damage`},
  defy:{name:'Defiance',col:'#8ab8ff',v:l=>compGrow(0.2,0.4,l),d:v=>`+${Math.round(v*100)}% armour`},
  prayer:{name:'Prayer',col:'#6ee87a',v:l=>compGrow(0.005,0.01,l),d:v=>`heals ${(v*100).toFixed(1)}% of Life every second`},
  thorns:{name:'Thorns',col:'#d9a441',v:l=>Math.round(8+4*l),d:v=>`attackers take ${v} damage`},
  frost:{name:'Holy Frost',col:'#bfe8ff',v:l=>compGrow(0.15,0.25,l),d:v=>`monsters close to them move ${Math.round(v*100)}% slower`},
  aim:{name:'Keen Eye',col:'#ffe45a',v:l=>compGrow(3,6,l),d:v=>`+${v.toFixed(1)}% crit chance`}};
const FROST_R=150,COMP_SHOTS={fire:'Fire (sets monsters burning)',cold:'Frost (slows monsters)',lightning:'Lightning (strikes hard)'};
// What c.comp.pick may be for their type (the first is the default): an aura, or the element of arrows and bolts (T.shot).
const compPicks=type=>COMP_TYPES[type].picks;
const compPicked=c=>{const L=compPicks(c.comp.type);return L.includes(c.comp.pick)?c.comp.pick:L[0];};
const compAuraKey=c=>!compType(c)?null:compType(c).shot?compType(c).aura:compPicked(c);
// The strength of aura k right now, or 0: used where damage, armour, thorns and crits are worked out (game.js).
function compAura(k){const c=G.char,m=G.comp;return !m||m.dead||G.inTown||!c||compAuraKey(c)!==k?0:COMP_AURAS[k].v(c.lvl);}
function compSetPick(k){const c=G.char;if(!compType(c)||!compPicks(c.comp.type).includes(k))return false;c.comp.pick=k;saveChar();return true;}
const compCost=c=>Math.round(200+c.lvl*120);
const compType=c=>c&&c.comp&&COMP_TYPES[c.comp.type]||null;
// The type this town hires, or null (not in town, or no mercenaries in this act yet).
const compOffer=()=>G.inTown?Object.keys(COMP_TYPES).find(k=>COMP_TYPES[k].act===actIdx(G.depth))||null:null;
const compCanUse=(type,s,it)=>!!it&&it.slot===s&&it.rarity!==4&&(s!=='weapon'||COMP_TYPES[type].wts.includes(it.wt));
const compCanWear=(c,it)=>!!it&&!!compType(c)&&COMP_SLOTS.includes(it.slot)&&compCanUse(c.comp.type,it.slot,it);
// Their stat sheet: built like the hero's from their own level and gear. dmin, dmax: one hit; rate: attacks a second.
function compStats(c){const T=compType(c)||COMP_TYPES.guard,g=c.comp.gear,L=c.lvl,s={skill:Array(40).fill(0),pw:{}};
  for(const k in AFF)s[k]=0;
  Object.assign(s,{cls:'merc',life:100+18*(L-1),armor:3*L,crit:5,critd:50,mh:null,oh:null,dr:0});
  const eq={mainhand:g.weapon,helm:g.helm,body:g.body,gloves:g.gloves,boots:g.boots};
  addItemStats(s,eq,'merc');addSetStats(EQ_SLOTS.map(k=>eq[k]).filter(Boolean),s);
  const w=s.mh||{dmin:4,dmax:7,spd:1},added=Object.keys(ADD_ELEM).reduce((a,k)=>a+Math.min(ADD_CAP,s[k]||0),0);
  const k=(1+0.05*(L-1))*(1+s.dmg/100)*(1+added/100)*T.hit;
  s.lvl=L;s.dmin=Math.max(1,Math.round(w.dmin*k));s.dmax=Math.max(1,Math.round(w.dmax*k));s.rate=w.spd*(1+Math.min(100,s.aspd)/100)/COMP_BITE;
  s.life=Math.round((s.life*(1+s.lifepct/100))*T.life);s.armor=Math.round(s.armor);s.block=Math.min(50,s.block);s.evade=Math.min(40,s.evade);s.dr=Math.min(30,s.dr);return s;}
const compRed=S=>{const a=S.armor*(1+compAura('defy'));return Math.min(0.75,a/(a+30+10*PD()));};
const compDps=S=>(S.dmin+S.dmax)/2*(1+Math.min(100,S.crit)/100*S.critd/100)*S.rate;
// One number for "is this piece better for them": damage a second times the root of how much they can take.
const compPower=S=>compDps(S)*Math.sqrt(S.life/(1-compRed(S))/(1-S.block/100)/(1-S.evade/100)/(1-S.dr/100)*(1+RES_KEYS.reduce((a,k)=>a+Math.max(0,resOf(S,k)+100),0)/600));
// Hurt the mercenary: evade, block, armour, then the element's resistance (like dmgPlayer). A close hit has thorns back.
function compHurt(m,raw,src,el){const S=m.S;if(!S||m.dead)return;
  if(S.evade>0&&Math.random()*100<S.evade){floatText(m.x,m.y-30,'Evade','#a8e0c0',false);return;}
  if(S.block>0&&Math.random()*100<S.block){floatText(m.x,m.y-30,'Block','#cfd6dc',false);return;}
  const E=el||src&&src.elem,sh=el?1:src&&src.elemS||1,rm=E?1-sh*resOf(S,E)/100:1;
  let d=Math.max(1,raw*(1-compRed(S))*rm*(1-S.dr/100)*cpMul(m,'taken'));if(m.barrier>0){const a=Math.min(m.barrier,d);m.barrier-=a;d-=a;}
  m.hp-=d;m.hurt=0.15;cpRun(m,'hurt',src,d);}
// A monster shot that reaches the mercenary stops there.
function compBlocks(q){const m=G.comp;if(!m||m.dead||G.inTown||Math.hypot(m.x-q.x,m.y-q.y)>=m.r+q.r)return false;compHurt(m,q.dmg,q.src);return true;}
// Their own hit on a monster: their numbers and their powers only, none of the hero's. o.side: from one of their powers
// or thorns (no on-hit powers); o.quiet: no number or spray.
function compHit(e,d,crit,el,o={}){const m=G.comp;
  if(e.dead||e.hidden||e.spawnT>0||e.introT>0||e.transT>0)return;if(e.shieldT>0){aggroPack(e);return;}
  if(m&&m.S){if(m.S.bossdmg&&(e.type==='boss'||e.zb))d*=1+m.S.bossdmg/100;if(m.S.loh)m.hp=Math.min(m.maxHp,m.hp+m.S.loh);}
  if(e.dr)d*=1-e.dr;if(e.arm)d*=1-e.arm;if(m)d*=cpMul(m,'mul',e);d=dmgTo(e,Math.max(1,Math.round(d)),crit,o.quiet?{dot:true}:{});e.hp-=d;bossGate(e);e.lastHit=G.time;aggroPack(e);
  if(!o.quiet){e.flash=0.1;recoil(e,m?Math.atan2(e.y-m.y,e.x-m.x):0,crit);burst(e.x,e.y,4,el==='fire'?'#ff8a2a':el==='cold'?'#bfe8ff':'#d8d0c0',90);floatText(e.x+rand(-8,8),e.y-e.r-6,d,DMG_COL[el]||'#fff',crit);}
  if(el==='fire'){const dps=d*0.4/3;e.burnDps=e.burnT>0?Math.max(e.burnDps||0,dps):dps;e.burnT=3;}else if(el==='cold')chillHit(e,0.3,2,true);
  if(!o.side&&m)cpRun(m,'hit',e,d,crit);
  if(e.hp<=0&&!e.dead){killEnemy(e);if(m)cpRun(m,'kill',e);}}
function compInit(c){G.comp=null;if(!c.comp||typeof c.comp!=='object'||!c.comp.gear){c.comp=null;return;}const g=c.comp.gear;
  for(const s of COMP_SLOTS)if(g[s])try{g[s]=migrateItem(g[s]);}catch(e){}else g[s]=null;
  if(!COMP_TYPES[c.comp.type]){c.comp.type=null;setTimeout(()=>{if(G.char===c)toast(c.comp.name+' awaits a new calling','In town: Inventory, then ⚔ Merc');},2500);}}
// Gear the new type can't use goes back to the bag. False (and nothing changes) when the bag has no room for it.
function compSwitch(c,type){const g=c.comp.gear,off=COMP_SLOTS.filter(s=>g[s]&&!compCanUse(type,s,g[s]));
  if(c.bag.length+off.length>BAG_SIZE)return false;for(const s of off){c.bag.push(g[s]);g[s]=null;}
  c.comp.type=type;c.comp.pick=null;G.comp=null;return true;}
// Hire the type this town offers. Replacing another keeps the gear the new one can use.
function compHire(){const c=G.char,type=compOffer();if(!type||c.gold<compCost(c)||c.comp&&(!c.comp.type||c.comp.type===type))return false;
  const had=c.comp;if(!had)c.comp={name:'',type,gear:Object.fromEntries(COMP_SLOTS.map(s=>[s,null]))};
  if(!compSwitch(c,type))return false;c.comp.name=pick(COMP_TYPES[type].names);c.gold-=compCost(c);saveChar();return true;}
// A mercenary hired before the types takes one for free and keeps their name.
function compCall(type){const c=G.char;if(!c.comp||c.comp.type||!COMP_TYPES[type]||!compSwitch(c,type))return false;saveChar();return true;}
// Gear in: the bag item goes into the slot of its type, the old piece back to the bag. Out: back to the bag.
function compGive(it){const c=G.char;if(!compCanWear(c,it))return false;const old=c.comp.gear[it.slot],i=c.bag.indexOf(it);if(i<0)return false;
  c.bag.splice(i,1);c.comp.gear[it.slot]=it;if(old)c.bag.push(old);equipSfx(it);G.comp=null;saveChar();return true;}
function compTake(slot){const c=G.char;if(!c.comp||!c.comp.gear[slot]||c.bag.length>=BAG_SIZE)return false;c.bag.push(c.comp.gear[slot]);c.comp.gear[slot]=null;G.comp=null;saveChar();return true;}
function compDismiss(){const c=G.char;if(!c.comp)return false;if(c.bag.length+COMP_SLOTS.filter(s=>c.comp.gear[s]).length>BAG_SIZE)return false;
  for(const s of COMP_SLOTS)if(c.comp.gear[s])c.bag.push(c.comp.gear[s]);c.comp=null;G.comp=null;saveChar();return true;}
function compTick(dt){const c=G.char,p=G.p,T=compType(c);if(!T||!p||p.dead)return;let m=G.comp;
  if(!m){const S=compStats(c);m=G.comp={kind:'merc',x:p.x-30,y:p.y+10,r:13,hp:S.life,maxHp:S.life,S,face:0,bite:0,walk:0,hurt:0,dead:false,back:0};}
  if(m.S.lvl!==c.lvl){const k=m.hp/m.maxHp;m.S=compStats(c);m.maxHp=m.S.life;m.hp=m.maxHp*k;}
  const S=m.S;
  if(m.dead){m.back-=dt;if(m.back<=0||G.inTown){m.dead=false;m.hp=m.maxHp;m.x=p.x;m.y=p.y;}return;}
  if(!G.inTown)for(const h of G.ehaz||[])if(Math.hypot(m.x-h.x,m.y-h.y)<h.r+m.r*0.4)m.hp-=h.dps*dt*0.5*(1-resOf(S,HAZ_RES[h.kind])/100);
  if(m.hp<=0){m.dead=true;m.diedAt=G.time;m.back=COMP_REVIVE;m.st={};m.zones=[];m.barrier=0;burst(m.x,m.y,16,'#8a8070',180);floatText(m.x,m.y-20,c.comp.name+' falls','#c8b088',false);return;}
  cpTick(m,dt); // comppowers.js
  const heal=compAura('prayer');if(heal)p.hp=Math.min(G.stats.life,p.hp+G.stats.life*heal*dt);
  m.hurt=Math.max(0,m.hurt-dt);m.bite-=dt;m.hp=Math.min(m.maxHp,m.hp+(m.maxHp*(0.02+heal)+S.regen)*dt);
  const slow=compAura('frost');if(slow)for(const e of G.enemies)if(!e.dead&&!e.hidden&&Math.hypot(e.x-m.x,e.y-m.y)<FROST_R+e.r)chillHit(e,slow,0.3,true);
  const dp=Math.hypot(p.x-m.x,p.y-m.y);if(dp>COMP_FAR||G.inTown&&dp>200){m.x=p.x;m.y=p.y;}
  const t=G.inTown?null:nearest(p.x,p.y,COMP_LEASH+(T.range?60:0));let gx=p.x+Math.cos(p.face+2.4)*40,gy=p.y+Math.sin(p.face+2.4)*40;
  if(t){const reach=T.range||t.r+m.r+16,d=Math.hypot(t.x-m.x,t.y-m.y);gx=t.x;gy=t.y;m.face=Math.atan2(t.y-m.y,t.x-m.x);
    if(d<=reach){gx=m.x;gy=m.y;if(T.range&&d<90){gx=m.x-(t.x-m.x);gy=m.y-(t.y-m.y);} /* too close for a bow: step back */
      if(m.bite<=0){m.bite=1/S.rate;m.swing=COMP_SWING;compStrike(c,m,t,T);}}}
  const dx=gx-m.x,dy=gy-m.y,dd=Math.hypot(dx,dy);if(dd>8){const st=Math.min(dd,COMP_SPD*(t?1.1:dp>120?1.3:1)*dt);moveEnt(m,dx/dd*st,dy/dd*st);m.walk+=st;if(!t)m.face=Math.atan2(dy,dx);}
  m.swing=Math.max(0,(m.swing||0)-dt);
  for(const e of G.enemies){if(e.dead||e.hidden||!e.aggro||!(e.dmg>0))continue;if(Math.hypot(e.x-m.x,e.y-m.y)>e.r+m.r+8)continue;
    e.compT=(e.compT||0)-dt;if(e.compT<=0){e.compT=(ETYPES[e.type].cd||1.4)*1.3;compHurt(m,e.dmg*0.8,e);const th=S.thorns+compAura('thorns');if(th)compHit(e,th,false,null,{side:true});if(m.hp<=0)break;}}}
// One attack: a blow up close, or an arrow.
function compStrike(c,m,t,T){const S=m.S,crit=Math.random()*100<S.crit+compAura('aim'),d=rand(S.dmin,S.dmax)*(1+compAura('might'))*(crit?1+S.critd/100:1);
  if(!T.range){compHit(t,d,crit);return;}
  const a=Math.atan2(t.y-m.y,t.x-m.x),el=compPicked(c),arrow=T.shot==='arrow',col={cold:'#bfe8ff',lightning:'#ffe45a'}[el]||'#ff9a3a';
  G.proj.push({x:m.x+Math.cos(a)*16,y:m.y+Math.sin(a)*16,vx:Math.cos(a)*560,vy:Math.sin(a)*560,r:arrow?6:8,col,life:0.7,from:'m',arrow,dmg:d*(el==='lightning'?1.15:1),crit,el});}
// Drawn: painted (heroart.js), else shapes: shadow, legs, body, head, a weapon that swings when they strike; name, Life.
const COMP_FALL=1.4; // seconds a fallen mercenary is still seen: the fall, then a fade
const compShown=m=>!m.dead||G.time-m.diedAt<COMP_FALL;
function drawMerc(m){const c=G.char;if(!compShown(m)||!compType(c))return;const x=ctx,g=c.comp.gear,sh=g.body?0.8:0.35,st=Math.sin(m.walk/9)*3;
  if(m.dead){const t=G.time-m.diedAt;x.save();x.globalAlpha=Math.min(1,(COMP_FALL-t)/0.5);
    if(!drawCompArt(m,g,c.comp.type)){x.translate(m.x,m.y);x.rotate(1.5*Math.min(1,t/0.4));x.fillStyle='#6a5a48';x.fillRect(-9,-34,18,34);} // drawn look: topples over
    x.restore();return;}
  x.save();x.fillStyle='rgba(0,0,0,.35)';x.beginPath();x.ellipse(m.x,m.y+2,12,5,0,0,TAU);x.fill();
  const k=compAuraKey(c);if(k&&!G.inTown){const A=COMP_AURAS[k],w=Math.sin(G.time*3); /* their aura: a pulsing ring */
    x.save();x.globalCompositeOperation='lighter';x.strokeStyle=A.col;x.globalAlpha=0.35+0.15*w;x.lineWidth=2.5;x.beginPath();x.ellipse(m.x,m.y+2,24+2*w,11+w,0,0,TAU);x.stroke();
    x.globalAlpha=0.12;x.lineWidth=7;x.stroke();x.restore();}
  if(m.hurt>0)x.globalAlpha=0.6;
  const painted=drawCompArt(m,g,c.comp.type),top=painted?-66:-54;x.translate(m.x,m.y);
  if(!painted){
  x.fillStyle='#3a3228';x.fillRect(-6,-14,5,14+st);x.fillRect(1,-14,5,14-st);
  x.fillStyle=`rgb(${Math.round(90+90*sh)},${Math.round(95+85*sh)},${Math.round(105+80*sh)})`;x.fillRect(-9,-34,18,22);
  x.fillStyle='#d8b890';x.beginPath();x.arc(0,-40,6,0,TAU);x.fill();
  x.fillStyle=g.helm?'#aab0b8':'#6a4a30';x.beginPath();x.arc(0,-42,6.5,Math.PI,TAU);x.fill();
  const a=Math.cos(m.face)>=0?1:-1,sw=m.swing>0?Math.sin((1-m.swing/COMP_SWING)*Math.PI)*1.4:0.2;x.strokeStyle=g.weapon?'#e0e4ea':'#8a7a62';x.lineWidth=3;
  x.beginPath();x.moveTo(a*8,-26);x.lineTo(a*(8+16*Math.cos(sw)),-26-16*Math.sin(sw)-4);x.stroke();}
  x.globalAlpha=1;x.font='bold 10px Georgia';x.textAlign='center';x.lineWidth=3;x.strokeStyle='#000';x.fillStyle='#e8d8b0';x.strokeText(c.comp.name,0,top);x.fillText(c.comp.name,0,top);
  const f=m.hp/m.maxHp;x.fillStyle='#300';x.fillRect(-14,top+3,28,3);x.fillStyle='#5ac85a';x.fillRect(-14,top+3,28*Math.max(0,f),3);x.restore();}
// ---------- the screen ----------
// v1.0.192: laid out like the hero's inventory: the mercenary painted large, their gear slots, their stat sheet, and the
// bag pieces they can wear. A tap opens the usual item card.
const COMP_SLOT={weapon:'Weapon',helm:'Helm',body:'Body',gloves:'Gloves',boots:'Boots'};
// Their numbers with item it in slot s (null: the slot empty).
function compWith(c,s,it){const g=c.comp.gear,old=g[s];g[s]=it;try{return compStats(c);}finally{g[s]=old;}}
const compRes=S=>RES_KEYS.map(k=>`<span style="color:${RES_COL[k]}">${RES_NAME[k]} ${Math.round(resOf(S,k))}%</span>`).join(' · ');
const compRows=S=>[['Level',S.lvl],['Hit',`${S.dmin}–${S.dmax}`],['Attacks a second',S.rate.toFixed(2)],['Damage a second',Math.round(compDps(S))],['Crit',`${Math.round(S.crit)}% (+${Math.round(S.critd)}%)`],
  ['Life',S.life],['Armor',`${S.armor} (${Math.round(compRed(S)*100)}% less)`]].concat(S.block?[['Block',Math.round(S.block)+'%']]:[],S.evade?[['Evade',Math.round(S.evade)+'%']]:[]);
// "▲ +12" style chips for a change from stats A to B.
function compDelta(A,B){const chip=(name,d,unit)=>d?`<span class="${d>0?'up':'dn'}">${name} ${d>0?'▲ +':'▼ −'}${Math.abs(d)}${unit}</span>`:'';
  return [chip('Damage a second',Math.round(compDps(B))-Math.round(compDps(A)),''),chip('Life',B.life-A.life,''),chip('Armor',B.armor-A.armor,'')]
    .concat(RES_KEYS.map(k=>chip(RES_NAME[k],Math.round(resOf(B,k))-Math.round(resOf(A,k)),'%'))).filter(Boolean).join(' · ')||'<span class="fdim">No change for them</span>';}
const compBetter=(c,it)=>compPower(compWith(c,it.slot,it))>compPower(compStats(c))*1.01;
function compCell(c,it,label,s){if(!it)return `<div class="cell empty">${slotIcon(s==='weapon'?'mainhand':s,c.cls)}<span class="lbl">${label}</span></div>`;
  const h=cellHtml(it,label||' '),plain=label?h:h.replace('<span class="better">▲</span>',''); /* ui.js marks what is better for you: not here */
  return !label&&compBetter(c,it)?plain.slice(0,-6)+'<span class="better">▲</span></div>':plain;}
const compBag=c=>c.bag.filter(it=>compCanWear(c,it));
const compWhere=()=>Object.values(COMP_TYPES).map(T=>`the ${T.title} in ${TOWNS[T.act].name} (Act ${T.act+1})`).join(', ');
// The whole screen as text (so the tests can read it).
function compHtml(c){const offer=compOffer(),ok=c.gold>=compCost(c);
  const hireBtn=(id,text)=>`<div class="btn wide${ok?'':' dis'}" id="${id}">${text} for ${compCost(c)} gold</div>${ok?'':'<p class="fdim">Not enough gold</p>'}`;
  if(!c.comp){const T=offer&&COMP_TYPES[offer];return T?`<p class="sub"><b>${T.title}</b>: ${T.d} Uses ${T.use}.</p>${hireBtn('compHire','Hire')}`
    :`<p class="sub">No mercenary looks for work here. Hire ${compWhere()}.</p>`;}
  if(!c.comp.type)return `<p class="sub">${esc(c.comp.name)} is ready for a new calling. Choose once, for free. Gear they can no longer use goes back to your bag.</p>`+
    Object.keys(COMP_TYPES).map(k=>`<p class="sub"><b>${COMP_TYPES[k].title}</b>: ${COMP_TYPES[k].d} Uses ${COMP_TYPES[k].use}.</p><div class="btn wide compCall" id="compCall_${k}">Become a ${COMP_TYPES[k].title}</div>`).join('');
  const T=compType(c),S=compStats(c),G2=c.comp.gear,bag=compBag(c),m=G.comp;
  const names=COMP_SLOTS.map(s=>`<div><span>${COMP_SLOT[s]}</span><b>${G2[s]?`<span style="color:${itCol(G2[s])}">${esc(G2[s].name)}</span>`:'<span class="fdim">empty</span>'}</b></div>`).join('');
  const rows=compRows(S).concat([['Now',m&&m.dead?`Down, back in ${Math.ceil(m.back)}s`:m?`${Math.max(0,Math.round(m.hp))} / ${m.maxHp} Life`:'Ready']]);
  const other=offer&&offer!==c.comp.type?`<p class="sub" style="margin-top:12px"><b>${COMP_TYPES[offer].title}</b>: ${COMP_TYPES[offer].d} Uses ${COMP_TYPES[offer].use}.</p>${hireBtn('compSwap',`Replace ${esc(c.comp.name)} with a ${COMP_TYPES[offer].title}`)}`:'';
  return `<div class="cols"><div class="col"><h3 style="margin:0;text-align:center">${esc(c.comp.name)} <span class="fdim">${T.title}</span></h3>
    <div class="doll" id="compDoll"><canvas id="compDollCv"></canvas><span class="fdim">tap to turn</span></div>
    <div class="eqgrid compgrid" id="compEq">${COMP_SLOTS.map(s=>compCell(c,G2[s],COMP_SLOT[s],s)).join('')}</div>
    <div class="stats">${names}</div>
    <div class="stats">${rows.map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join('')}</div><p class="compres">${compRes(S)}</p>
    ${Object.keys(S.pw).some(compWorks)?`<div class="stats">${Object.keys(S.pw).filter(compWorks).map(k=>`<div class="up" style="font-size:13px">✓ ${esc(UPOW[k].t)}</div>`).join('')}</div>`:''}
    <p class="fdim">Their level is yours. Their gear's stats count for them as for you, and so do unique and set powers that need no skill, potion, dodge or cooldown. Uses ${T.use}.</p>
    </div><div class="col">${compPickHtml(c)}<div class="row" style="justify-content:space-between;margin-top:0"><b style="color:var(--gold)">They can wear, from your bag</b><span class="fdim">▲ stronger for them</span></div>
    ${bag.length?`<div class="bag" id="compBag">${bag.map(it=>compCell(c,it,'')).join('')}</div>`:`<p class="fdim">Nothing in your bag that they can wear: ${T.use}, helms, body armour, gloves or boots.</p>`}
    ${other}<div class="btn sm red" id="compBye" style="margin-top:14px">Dismiss</div></div></div>`;}
// The aura (Guard) or arrow (Scout) choice, with what it does at your level.
function compPickHtml(c){const T=compType(c),guard=!T.shot,now=compPicked(c),A=COMP_AURAS[compAuraKey(c)],noun=T.shot==='arrow'?'arrows':'bolts',cap=k=>k==='cold'?'Frost':k[0].toUpperCase()+k.slice(1);
  const btns=compPicks(c.comp.type).map(k=>`<div class="btn sm"${k===now?' style="border-color:var(--gold);color:var(--gold)"':''} id="compPick_${k}">${k===now?'✓ ':''}${guard?COMP_AURAS[k].name:cap(k)+' '+noun}</div>`).join('');
  return `<b style="color:var(--gold)">${guard?'Aura':noun[0].toUpperCase()+noun.slice(1)}</b><div class="row" style="flex-wrap:wrap;margin:6px 0">${btns}</div>
    <p class="fdim">${guard?'':COMP_SHOTS[now]+'. Always on: '}<span style="color:${A.col}">${A.name}</span>: ${A.d(A.v(c.lvl))}, for you both while they stand.</p>`;}
function compPickBind(c){for(const k of compPicks(c.comp.type))$('compPick_'+k).onclick=()=>{compSetPick(k);renderComp();};}
// The item card: what they wear (take it back) or a bag piece next to theirs (give it).
function openCompItem(s,it){const c=G.char,cur=c.comp.gear[s],worn=cur===it,S=compStats(c),after=compWith(c,s,worn?null:it);
  let h=`<div class="cvsum"><b>${worn?'If you take it back':'If '+esc(c.comp.name)+' wears it'}:</b> ${compDelta(S,after)}${compPwHtml(c,it)}</div>`;
  h+=!worn&&cur?`<div class="tipcmp"><div class="tipcol"><div class="tiplab">New</div>${tipCard(it,c)}</div><div class="tipcol"><div class="tiplab">They wear</div>${tipCard(cur,c)}</div></div>`:tipCard(it,c);
  h+=`<div class="row"><div class="btn sm" id="compDo">${worn?'Take back':'Give to '+esc(c.comp.name)}</div><div class="btn sm" id="iClose">Close</div></div>`;
  const o=$('itemOv');o.style.zIndex=15; /* over this screen; closeItem puts it back */
  $('itemPanel').innerHTML=h;$('itemPanel').classList.toggle('cvp',!worn&&!!cur);o.classList.remove('hidden');setPause();
  $('compDo').onclick=()=>{if(worn){if(!compTake(s)){toast('Bag is full','');return;}}else compGive(it);closeItem();renderComp();renderInv();};$('iClose').onclick=closeItem;}
function renderComp(){const c=G.char,H=$('compBody');H.innerHTML=compHtml(c);
  const hire=()=>{if(compHire()){toast(c.comp.name+' joins you','Give them gear from your bag');renderComp();renderInv();}else if(c.gold>=compCost(c))toast('Bag is full','Make room for the gear they hand back');};
  if(!c.comp){if(compOffer())$('compHire').onclick=hire;return;}
  if(!c.comp.type){for(const k in COMP_TYPES)$('compCall_'+k).onclick=()=>{if(!compCall(k))toast('Bag is full','Make room for the gear they hand back');renderComp();renderInv();};return;}
  if(compOffer()&&compOffer()!==c.comp.type){let sure=false;$('compSwap').onclick=()=>{if(!sure){sure=true;$('compSwap').textContent='Replace them? Tap again';return;}hire();};}
  compPickBind(c);
  [...($('compEq').children||[])].forEach((el,i)=>el.onclick=()=>{const s=COMP_SLOTS[i];if(c.comp.gear[s])openCompItem(s,c.comp.gear[s]);else toast('Empty slot','Pick a piece from your bag');});
  const bag=compBag(c);if(bag.length)[...($('compBag').children||[])].forEach((el,i)=>el.onclick=()=>openCompItem(bag[i].slot,bag[i]));
  let armed=false;$('compBye').onclick=()=>{if(!armed){armed=true;$('compBye').textContent='Dismiss? Tap again';return;}if(!compDismiss())toast('Bag is full','Make room for their gear first');renderComp();};}
function openComp(){if(!G.char||!G.inTown){toast('Only in town','');return;}$('compOv').classList.remove('hidden');renderComp();setPause();}
tap('compBtn',openComp);tap('bagCompBtn',openComp);tap('compClose',()=>{$('compOv').classList.add('hidden');setPause();});
