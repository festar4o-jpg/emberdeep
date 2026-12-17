'use strict';
// v1.0.272: buildup combat. Rares and bosses have a Heavy Stun bar (e.stagger / e.staggerMax, shared with bossfight.js);
// every enemy has a bar per element (e.bu). Over half on any bar = Primed. All the numbers are in BU.
const BU={stunT:2,stunTaken:1.3,grow:1.3,base:4,k:90,phys:1.5,melee:1.5,
  elBase:9,elK:160,decay:20,hold:2.5,freezeT:1.5,elecT:1.2,elecBoss:0.5,elecGrace:4,elecGraceBoss:10,sparks:3,sparkR:200,sparkMul:0.5,
  boomR:110,boomMul:1.2,hotGrace:2,bossStunMax:1,bossStunGrace:3};
const BU_COL={cold:'#9fd8ff',light:'#fff06a',fire:'#ff8a2a'};
const stunBar=e=>e.elite||e.type==='boss'||!!e.zb;
// a boss rearing back for a big attack (bossfight.js bigAttack): nothing stops it until the blow has landed
const bigWarn=e=>e.bigT>G.time;
function primed(e){const b=e.bu;return !!(b&&(b.cold>50||b.light>50||b.fire>50))||(e.stagger||0)>(e.staggerMax||100)/2;}
function heavyStun(e){e.staggerT=BU.stunT;e.stun=Math.max(e.stun||0,BU.stunT);e.stagger=0;e.staggerMax=(e.staggerMax||100)*BU.grow;e.staggers=(e.staggers||0)+1;
  e.busy=0;e.wind=0;e.act=null;e.tele=null;e.lockA=null;e.dash=0;
  G.shake=Math.max(G.shake,8);G.hitStop=Math.max(G.hitStop||0,0.08);playSfx('stagger');floatText(e.x,e.y-e.r*1.6,'HEAVY STUN','#ffd54a',true);
  G.fx.push({type:'ring',x:e.x,y:e.y,r0:e.r,r1:e.r*2.6,t:0,max:0.35,col:'#ffd54a'});}
function electrocute(e,mult){const b=isBossE(e);e.stun=Math.max(e.stun||0,b?BU.elecBoss:BU.elecT);e.elecT=e.stun;e.elecImm=b?BU.elecGraceBoss:BU.elecGrace;
  floatText(e.x,e.y-e.r-16,'Electrocuted',BU_COL.light,false);
  const hit=new Set([e]);for(let n=0;n<BU.sparks;n++){const o=nearest(e.x,e.y,BU.sparkR,hit);if(!o)break;hit.add(o);
    G.fx.push({type:'bolt',pts:[{x:e.x,y:e.y},{x:o.x,y:o.y}],t:0,max:0.2});hitEnemy(o,mult*BU.sparkMul,{chained:true,splashed:true,el:'light'});}}
function meleeHit(){const k=gemKeyAt(G.char,G.sk);return k?gemTags(k).includes('melee'):heldKinds()[0]==='melee';}
// game.js hitEnemy, after a direct hit of d damage has landed (hel: its element)
function buildupHit(e,d,hel,opts,mult,crit){if(e.dead||opts.dot||opts.haz||opts.splashed||e.type==='nest'||e.type==='thief')return;
  const s=G.stats;
  if(e.hot){e.hot=false;e.hotImm=BU.hotGrace;const R=BU.boomR;fxExplosion(e.x,e.y,R,BU_COL.fire);floatText(e.x,e.y-e.r-16,'Overheated',BU_COL.fire,false);
    aoe(e.x,e.y,R,mult*BU.boomMul,{splashed:true,el:'fire'});}
  if(e.dead)return;
  if(opts.breakBars&&primed(e)){const b=e.bu||(e.bu={});for(const k in BU_COL)if(b[k]>50)b[k]=100;if(stunBar(e)&&e.stagger>(e.staggerMax||100)/2)e.stagger=e.staggerMax||100;}
  if(stunBar(e)&&!(e.staggerT>0)&&!(e.transT>0)&&!(e.shieldT>0)){
    const phys=!hel||hel==='phys'||hel==='blood',melee=meleeHit()&&dist(G.p,e)<e.r+G.p.r+130,max=e.staggerMax||(e.staggerMax=100);
    e.stagger=Math.min(max,(e.stagger||0)+(BU.base+BU.k*d/e.maxHp*(crit||opts.kb>=95?1.6:1))*(phys?BU.phys:1)*(melee?BU.melee:1)*(1+(s.stunbu||0)/100));
    if(e.stagger>=max&&!bigWarn(e))heavyStun(e);}
  const b=e.bu||(e.bu={});e.buT=G.time;
  for(const k in BU_COL){const sh=hel===k?1:s[k+'Add']>0?0.5:0;if(!sh)continue;
    if(k==='fire'&&(e.hot||e.hotImm>0))continue;
    if(k==='light'&&e.elecImm>0)continue;
    if(k==='cold'&&freezeImmune(e))continue;
    b[k]=Math.min(100,(b[k]||0)+(BU.elBase+BU.elK*d/e.maxHp)*sh*(1+(s.elembu||0)/100));}
  if(b.cold>=100&&freezeEnemy(e,BU.freezeT)){b.cold=0;floatText(e.x,e.y-e.r-16,'Frozen',AIL_COL.chill,false);}
  if(b.light>=100&&!bigWarn(e)){b.light=0;electrocute(e,mult);}
  if(b.fire>=100){b.fire=0;e.hot=true;}}
// game.js update, for every living enemy, before the stun check
function buildupTick(e,dt){
  if(e.staggerT>0&&e.type!=='boss')e.staggerT-=dt; /* a boss's runs in bossFrame */
  if(e.elecT>0)e.elecT-=dt;if(e.elecImm>0)e.elecImm-=dt;if(e.hotImm>0)e.hotImm-=dt;
  const idle=G.time-(e.buT??-9)>BU.hold,b=e.bu;
  if(idle&&b)for(const k in b)if(b[k]>0)b[k]=Math.max(0,b[k]-BU.decay*dt);
  if(idle&&e.stagger>0&&e.type!=='boss')e.stagger=Math.max(0,e.stagger-12*dt);
  if(bigWarn(e)){e.stun=0;e.frozen=0;return;}
  if(!isBossE(e))return;
  // ordinary stuns on a boss last BU.bossStunMax at most and leave it immune for a while (a Heavy Stun is its own thing)
  if(e.stunImm>0&&!(e.stun>0))e.stunImm-=dt;
  if(e.staggerT>0||e.elecT>0)return;
  if(e.stun>0){if(e.stunImm>0&&!e.stunRun)e.stun=0;else{if(!e.stunRun){e.stunRun=BU.bossStunMax;}e.stunRun-=dt;if(e.stunRun<=0){e.stun=0;e.stunRun=0;e.stunImm=BU.bossStunGrace;}}}
  else if(e.stunRun){e.stunRun=0;e.stunImm=BU.bossStunGrace;}}
// render.js drawEnemy: the bars under the Life bar, and the white Primed mark
function drawBuildup(e,hy){const boss=e.type==='boss',w=boss?e.r*2.4:e.r*2,x=e.x-w/2;let y=hy-(boss?12:5);
  if(stunBar(e)&&!boss&&(e.stagger>0||e.staggerT>0||e.hp<e.maxHp)){ctx.fillStyle='#000a';ctx.fillRect(x,y,w,3);
    ctx.fillStyle=e.staggerT>0?'#fff6c0':'#f0c030';ctx.fillRect(x,y,w*(e.staggerT>0?1:Math.min(1,(e.stagger||0)/(e.staggerMax||100))),3);y+=4;}
  const b=e.bu;if(b)for(const k in BU_COL)if(b[k]>1){ctx.fillStyle='#0008';ctx.fillRect(x,y,w,2);ctx.fillStyle=BU_COL[k];ctx.fillRect(x,y,w*b[k]/100,2);y+=3;}
  if(e.hot){ctx.globalAlpha=0.55+0.35*Math.sin(G.time*12);ctx.strokeStyle=BU_COL.fire;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(e.x,e.y,e.r+4,0,TAU);ctx.stroke();ctx.globalAlpha=1;}
  if(primed(e)){const px=x-7,py=hy-(boss?11:8);ctx.fillStyle='#fff';ctx.strokeStyle='#000';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px,py-4.5);ctx.lineTo(px+4.5,py);ctx.lineTo(px,py+4.5);ctx.lineTo(px-4.5,py);ctx.closePath();ctx.fill();ctx.stroke();}}
// ---------- the three skill gems (hidden owner brk, like curses.js) and the two support gems ----------
SUPS.exploit={name:'Exploit',ic:'⚪',t:'60% more damage to Primed enemies',dmg:e=>primed(e)?1.6:0.85,price:'15% less damage to the rest'};
SUPS.breaker={name:'Breaker',ic:'💥',t:'Hitting a Primed enemy fills every bar that is over half: it is stunned, frozen, electrocuted or overheated at once',cost:1.35,dmg:()=>0.85,price:'15% less damage',
  hit:(e,d,mult,opts)=>{const b=e.bu||{};for(const k in BU_COL)if(b[k]>50)b[k]=100;if(stunBar(e)&&e.stagger>(e.staggerMax||100)/2)e.stagger=e.staggerMax;
    if(b.cold>=100&&freezeEnemy(e,BU.freezeT))b.cold=0;if(b.light>=100&&!bigWarn(e)){b.light=0;electrocute(e,mult);}if(b.fire>=100){b.fire=0;e.hot=true;}
    if(stunBar(e)&&e.stagger>=e.staggerMax&&!(e.staggerT>0)&&!bigWarn(e))heavyStun(e);}};
SUPPORT_TAGS.exploit=DMG_SUP;SUPPORT_TAGS.breaker=DMG_SUP;
Object.assign(GEM_DEFS,{breaking_blow:['brk',0,'any','attack area physical'],shatterpoint:['brk',1,'any','spell area cold'],overload:['brk',2,'any','spell lightning']});
CLS_BASE.brk=900;CLS_OF[9]='brk';GEM_AT.brk=['breaking_blow','shatterpoint','overload'];
{const P=v=>Math.round(v*100)+'%',
  // the enemy a cast goes for: the nearest one in reach
  aim=R=>{const p=G.p,e=nearest(p.x,p.y,R);if(e)p.face=Math.atan2(e.y-p.y,e.x-p.x);return e;},
  each=(x,y,R,fn)=>{for(const o of G.enemies)if(!o.dead&&!o.hidden&&Math.hypot(o.x-x,o.y-y)<R*supArea(G.sk)+o.r)fn(o);};
  const S=[
    {name:'Breaking Blow',art:'warden4',icon:'🔨',cd:4,cost:25,sfx:'slam',mult:r=>wmul(1.7,0.21,r),
      desc:r=>`A crushing blow on the enemies around your target for ${P(wmul(1.7,0.21,r))} damage. Primed enemies take 2.5 times as much. Costs 25 Mana.`,
      cast(r){const e=aim(230);if(!e)return;const x=e.x,y=e.y,m=wmul(1.7,0.21,r);G.fx.push({type:'ring',x,y,r0:12,r1:110,t:0,max:0.3,col:'#e8d0a0'});G.shake=Math.max(G.shake,7);
        each(x,y,110,o=>hitEnemy(o,m*(primed(o)?2.5:1),{el:'phys'}));}},
    {name:'Shatterpoint',art:'arcanist12',icon:'🧊',cd:6,cost:30,sfx:'nova',mult:r=>wmul(1.4,0.17,r),
      desc:r=>`A spike of frost bursts under your target for ${P(wmul(1.4,0.17,r))} damage. A Primed enemy is broken at once: every bar over half fills. Costs 30 Mana.`,
      cast(r){const e=aim(380);if(!e)return;const x=e.x,y=e.y,m=wmul(1.4,0.17,r);G.fx.push({type:'ring',x,y,r0:10,r1:120,t:0,max:0.35,col:BU_COL.cold});
        each(x,y,110,o=>hitEnemy(o,m,{el:'cold',breakBars:true}));}},
    {name:'Overload',art:'arcanist14',icon:'🌩️',cd:6,cost:35,sfx:'chain',mult:r=>wmul(1.6,0.2,r),
      desc:r=>`Lightning strikes up to 4 enemies for ${P(wmul(1.6,0.2,r))} damage each. A Primed enemy takes 3 times as much. Costs 35 Mana.`,
      cast(r){const hit=new Set(),m=wmul(1.6,0.2,r);let from=G.p,o=aim(400);for(let n=0;o&&n<4;n++){hit.add(o);G.fx.push({type:'bolt',pts:[{x:from.x,y:from.y},{x:o.x,y:o.y}],t:0,max:0.2});
        hitEnemy(o,m*(primed(o)?3:1),{el:'light'});from=o;o=nearest(from.x,from.y,240,hit);}}}];
  const hide=(o,v)=>Object.defineProperty(o,'brk',{value:v}); // not enumerable
  hide(SKILLS,S);hide(TREES,{elem:['phys','cold','light'],conv:{},ch:S.map(()=>[]),basic:[],psk:{},br:{}});hide(CLASSES,{name:'Any class',res:'Mana'});}
// ---------- passive nodes: two short branches inward from the inner ring (new ids, nothing existing moves) ----------
Object.assign(PAS_SMALL,{stunbu:['stunbu',8],elembu:['elembu',8],primedmg:['primedmg',4]});
{const N=PAS_NODES,add=(id,r,a,t,o)=>N[id]=Object.assign({id,x:Math.round(Math.cos(a)*r),y:Math.round(-Math.sin(a)*r),t,adj:[]},o),
  link=(a,b)=>{N[a].adj.push(b);N[b].adj.push(a);PAS_EDGES.push([a,b]);},sm=k=>({st:[PAS_SMALL[k].slice()],th:k});
  [['i0',0,'stunbu','Concussive Force',[['stunbu',30]],'Cracked Guard',[['primedmg',15]]],['i8',Math.PI,'elembu','Deep Charge',[['elembu',30]],'Opportunist',[['primedmg',15]]]].forEach(([from,a,k,n1,s1,n2,s2],i)=>{
    let prev=from;[[240,0.2,'small',sm(k)],[190,0.34,'notable',{name:n1,st:s1}],[235,-0.22,'small',sm('primedmg')],[180,-0.36,'notable',{name:n2,st:s2}]].forEach(([r,o,t,d],j)=>{
      if(j===2)prev=from;const id=`bu:${i}_${j}`;add(id,r,a+o,t,d);link(prev,id);prev=id;});});}
