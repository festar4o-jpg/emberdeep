'use strict';
// The Gravecaller (v1.0.234): ten skills, and the skeletons. Gem keys, class-only rules and Spirit costs: gemdefs.js.
// Skeletons live in G.pets as kind 'skel' (ranger.js petTick calls skelTick). tag: what raised them.
const GRAVE_RISE=0.2,GRAVE_RISE_MAX=3,GRAVE_RISE_T=8,SKEL_SPD=175,SKEL_LEASH=330;
const SKEL_MODS={tough:['Thick Bones','They have 60% more Life'],hard:['Sharpened','They deal 40% more damage'],fast:['Restless','They strike 30% more often'],
  vamp:['Grave Tithe','Each of their hits heals you for 0.4% of your Life'],burst:['Brittle','One that falls explodes, hitting everything near it'],long:['Iron Joints','They have 30% more Life and deal 15% more damage']};
function skelMake(tag,sk,o){if(hasPw('uqTwin')&&!o.half){const h=Object.assign({},o,{half:true,life:o.life*0.5});skelMake(tag,sk,h);return skelMake(tag,sk,h);} /* Widow's Lantern */
  const p=G.p,on=k=>o.pre&&hasMod(o.pre+'_'+k);
  const big=hasPerk('bigArmy'),life=Math.round(G.stats.life*o.life*(on('tough')?1.6:1)*(on('long')?1.3:1)*(big?1.4:1)),b=rand(0,TAU);
  let x=p.x+Math.cos(b)*60,y=p.y+Math.sin(b)*60;if(blockedAt(x,y,14)){x=p.x;y=p.y;}
  const look=makeEnemy('archer',x,y,1,false,'skel',null);look.r=Math.round(look.r*(o.size||1));look.art='skel';
  const w={kind:'skel',tag,sk,x,y,r:look.r,hp:life,maxHp:life,look,m:o.m*(on('hard')?1.4:1)*(on('long')?1.15:1)*(big?1.25:1),every:(o.every||1)/(on('fast')?1.3:1),
    vamp:on('vamp'),boom:on('burst'),t:o.t||0,bite:0.4,walk:0,hurt:0,face:p.face};
  (G.pets||(G.pets=[])).push(w);G.fx.push({type:'ring',x,y,r0:6,r1:55,t:0,max:0.4,col:'#7fe0a0'});burst(x,y,16,'#9fe8b8',170);return w;}
function skelDie(w){w.hp=0;burst(w.x,w.y,18,'#d8d0b8',180);if(hasPerk('deathless'))G.p.boneRage=G.time+4;
  if(hasPw('setFuneral')&&!w.again)G.pets.push(Object.assign({},w,{hp:w.maxHp,again:true}));
  if(w.boom||hasPw('graveBoom')){const was=G.sk;G.sk=w.sk;aoe(w.x,w.y,100,w.m*3,{});G.sk=was;fxExplosion(w.x,w.y,100,'#9fe8b8');}}
function skelTick(w,dt){const p=G.p;w.hurt=Math.max(0,w.hurt-dt);w.bite-=dt;
  if(w.t>0){w.t-=dt;if(w.t<=0){skelDie(w);return;}}
  const dp=Math.hypot(p.x-w.x,p.y-w.y);if(dp>620||G.inTown&&dp>220){w.x=p.x;w.y=p.y;}
  const e=G.inTown?null:nearest(w.x,w.y,SKEL_LEASH);let gx=p.x+Math.cos(w.look.seed)*75,gy=p.y+Math.sin(w.look.seed)*55;
  if(e&&dp<520){const reach=e.r+w.r+10,d=Math.hypot(e.x-w.x,e.y-w.y);gx=e.x;gy=e.y;w.face=Math.atan2(e.y-w.y,e.x-w.x);
    if(d<=reach){gx=w.x;gy=w.y;if(w.bite<=0){w.bite=w.every;w.look._lunge=G.time; /* monart.js: the sword swing */const was=G.sk;G.sk=w.sk;hitEnemy(e,w.m*petMul()*(p.boneRage>G.time?1.3:1),{kb:15});G.sk=was;if(hasPw('graveCold')&&!e.dead)chillHit(e,0.25,1.5,true);if(w.vamp)healPlayer(G.stats.life*0.004,true);burst(e.x,e.y,5,'#d8d0b8',100);}}}
  const dx=gx-w.x,dy=gy-w.y,dd=Math.hypot(dx,dy);if(dd>10){const st=Math.min(dd,SKEL_SPD*dt);moveEnt(w,dx/dd*st,dy/dd*st);w.walk+=st;if(!e)w.face=Math.atan2(dy,dx);}
  for(const q of G.enemies){if(q.dead||q.hidden||!q.aggro||!(q.dmg>0)||Math.hypot(q.x-w.x,q.y-w.y)>q.r+w.r+8)continue;
    q.skelT=(q.skelT||0)-dt;if(q.skelT<=0){q.skelT=(ETYPES[q.type].cd||1.4)*1.3;w.hp-=q.dmg*0.6;w.hurt=0.15;if(w.hp<=0){skelDie(w);return;}}}}
function drawSkel(w){const L=w.look;L.x=w.x;L.y=w.y;L.face=w.face;L.hp=Math.max(1,w.hp);L.maxHp=w.maxHp;L.flash=w.hurt>0?0.05:0;L.aggro=true;
  ctx.save();ctx.strokeStyle='#7fe0a0';ctx.lineWidth=2;ctx.globalAlpha=0.75;ctx.beginPath();ctx.ellipse(w.x,w.y+w.r*0.55,w.r*1.25,w.r*0.6,0,0,TAU);ctx.stroke();ctx.restore();
  drawEnemy(L);}
const skelsOf=tag=>(G.pets||[]).filter(q=>q.kind==='skel'&&q.tag===tag&&q.hp>0);
// game.js killEnemy: the dead are remembered for Corpse Explosion, and for a Gravecaller some get back up.
function graveKill(e){if(e.summoned)return;const L=G.graves||(G.graves=[]);L.push({x:e.x,y:e.y,t:G.time});if(L.length>12)L.shift();
  if(hasPerk('graveFeast'))healPlayer(G.stats.life*0.015,true);
  const c=G.char,army=hasPerk('moreDead'),leg=hasPw('graveLegion')?2:1;
  if(c.cls!=='gravecaller'||G.inTown||e.type==='boss'||e.zb||Math.random()>=(army?1/3:GRAVE_RISE)*leg||skelsOf('risen').length>=(army?6:GRAVE_RISE_MAX)*(hasPw('uqTwin')?2:1))return;
  const w=skelMake('risen',c.skills[1]>0?1:0,{life:0.3,m:0.5+0.05*(c.skills[1]||1),t:GRAVE_RISE_T*leg});w.x=e.x;w.y=e.y;
  floatText(e.x,e.y-30,'Rises','#9fe8b8',false);}
{const cls='gravecaller',conv={},ch={},dmg=t=>p=>t.replace('#',p);
  SKILLS[cls]=[];
  const mods=(id,keys)=>{const L=keys.map(k=>ARC_C(`g${id}_${k}`,SKEL_MODS[k][0],SKEL_MODS[k][1]));ch[id]=[L.slice(0,2),L.slice(2,4),L.slice(4)];};
  const ALL=['tough','hard','fast','vamp','burst','long'],me=k=>skId(k),pre=k=>'g'+GEM_DEFS[k][1],res=` ${CLASSES[cls].res}.`;
  shaped(cls,0,'Bone Shard','🦴','shot',{cd:0.6,cost:5,sfx:'bolt',spd:720,rad:6,mult:M(0.95,0.12),text:dmg('Fire a shard of bone for # damage.')},'ground',['pois','Rotten Shard'],conv,ch);
  mods(1,ALL);
  SKILLS[cls][1]={name:'Raise Dead',icon:'💀',cd:6,cost:30,sfx:'nova',
    desc:r=>`Raise skeletons that fight for you until they fall: ${2+Math.floor((r-1)/4)} at once, each biting for ${pct(wmul(0.55,0.07,r))} damage. Casting again replaces them with fresh ones. Costs 30${res}`,
    cast(r){for(const w of skelsOf('raise_dead'))w.hp=0;G.pets=(G.pets||[]).filter(q=>q.hp>0);
      for(let n=2+Math.floor((r-1)/4)+(hasPw('graveExtra')?1:0);n>0;n--)skelMake('raise_dead',me('raise_dead'),{pre:pre('raise_dead'),life:0.35+0.02*(r-1),m:wmul(0.55,0.07,r)});}};
  {const L=[['wide','Wide','Explosions are 50% wider'],['more','Mass Grave','Up to 6 bodies at once'],['heal','Feast','Each explosion heals you for 2% of your Life'],
      ['pool','Fallout','Each explosion leaves its element on the ground'],['big','Ripe','35% more damage'],['stun','Concussive','Explosions Stun for 0.8s']].map(([k,n,t])=>ARC_C('g2_'+k,n,t));
    ch[2]=[L.slice(0,2),L.slice(2,4),L.slice(4)];}
  SKILLS[cls][2]={name:'Corpse Explosion',icon:'💥',cd:3,cost:20,sfx:'meteor',mult:r=>wmul(1.6,0.2,r),
    desc:r=>`Blow up to 3 enemies that died near you in the last 10s, each for ${pct(wmul(1.6,0.2,r))} damage around the body. With no bodies, it bursts around your target instead for half. Costs 20${res}`,
    cast(r){const p=G.p,on=k=>hasMod('g2_'+k),R=95*(on('wide')?1.5:1)*supArea(G.sk),m=wmul(1.6,0.2,r)*(on('big')?1.35:1),sk=G.sk;
      let L=(G.graves||[]).filter(q=>G.time-q.t<10&&Math.hypot(q.x-p.x,q.y-p.y)<460).slice(-((on('more')?6:3)+(hasPerk('volatile')?2:0))),k=1;
      if(L.length)G.graves=G.graves.filter(q=>!L.includes(q));else{const t=aimPoint(380);L=[{x:t.x,y:t.y}];k=0.5;}
      L.forEach((q,n)=>later(n*0.12,()=>{const was=G.sk;G.sk=sk;aoe(q.x,q.y,R,m*k,on('stun')?{stun:0.8}:{});fxExplosion(q.x,q.y,R,'#e04848');
        if(k===1&&hasPw('graveHarvest')&&skelsOf('harvest').length<4){const s=skelMake('harvest',sk,{life:0.3,m:0.5+0.05*(r-1),t:6});s.x=q.x;s.y=q.y;}
        if(on('heal'))healPlayer(G.stats.life*0.02,true);if(on('pool'))patch(q.x,q.y,3,m*0.12);G.sk=was;}));
      G.shake=Math.max(G.shake,6);}};
  shaped(cls,3,'Bone Spear','🗡️','shot',{cd:3,cost:20,sfx:'bolt',spd:820,rad:8,pierce:4,mult:M(1.9,0.23),text:dmg('Throw a spear of bone through your enemies for # damage.')},'pierce',['cold','Frozen Spear'],conv,ch);
  shaped(cls,4,'Grave Grasp','🫴','zone',{cd:9,cost:35,sfx:'nova',R:135,dur:4,slow:true,mult:M(0.42,0.052),text:dmg('Dead hands claw out of the ground for 4s, slowing enemies inside and hitting them for # damage twice a second.')},'slow',['cold','Frozen Grasp'],conv,ch);
  shaped(cls,5,'Death Nova','☠️','nova',{cd:6,cost:25,sfx:'nova',R:150,mult:M(1.35,0.17),text:dmg('A ring of rot bursts from you for # damage.')},'ground',['blood','Red Nova'],conv,ch);
  shaped(cls,6,'Soul Reap','🌙','cone',{cd:3,cost:15,sfx:'swing',R:150,half:0.95,mult:M(1.55,0.19),text:dmg('A scythe of souls sweeps in front of you for # damage.')},'push',['pois','Plague Scythe'],conv,ch);
  mods(7,ALL);
  SKILLS[cls][7]={name:'Bone Colossus',icon:'🦣',cd:12,cost:50,sfx:'nova',
    desc:r=>`A giant skeleton with ${pct(1.4+0.08*(r-1))} of your Life, smashing enemies for ${pct(wmul(1.5,0.19,r))} damage. Costs 50${res}`,
    cast(r){for(const w of skelsOf('bone_colossus'))w.hp=0;G.pets=(G.pets||[]).filter(q=>q.hp>0);
      skelMake('bone_colossus',me('bone_colossus'),{pre:pre('bone_colossus'),life:1.4+0.08*(r-1),m:wmul(1.5,0.19,r),every:1.4,size:1.75});}};
  mods(8,ALL);
  SKILLS[cls][8]={name:'Skeleton Warband',icon:'⚔️',cd:10,cost:40,sfx:'nova',
    desc:r=>`Three skeletons that fight beside you, each biting for ${pct(wmul(0.5,0.065,r))} damage. Costs 40${res}`,
    cast(r){for(const w of skelsOf('skeleton_warband'))w.hp=0;G.pets=(G.pets||[]).filter(q=>q.hp>0);
      for(let n=0;n<3;n++)skelMake('skeleton_warband',me('skeleton_warband'),{pre:pre('skeleton_warband'),life:0.3+0.02*(r-1),m:wmul(0.5,0.065,r)});}};
  mods(9,ALL);
  SKILLS[cls][9]={name:'Army of the Dead',icon:'🪦',cd:40,cost:60,sfx:'warcry',
    desc:r=>`Eight skeletons claw out of the ground and fight for 12s, each biting for ${pct(wmul(0.6,0.075,r))} damage. Costs 60${res}`,
    cast(r){for(let n=0;n<8;n++)skelMake('army_of_the_dead',me('army_of_the_dead'),{pre:pre('army_of_the_dead'),life:0.3,m:wmul(0.6,0.075,r),t:12});G.shake=Math.max(G.shake,10);}};
  const T=addTree(cls,{br:{core:{name:'Bone',icon:'🦴',col:'#e0d8c0',ids:[0,1,3,7,8,9]},blood:{name:'Blood',icon:'🩸',col:'#e04848',ids:[6,2]},pois:{name:'Rot',icon:'☠️',col:'#8ae05a',ids:[5,4]}},
    elem:['phys','phys','blood','phys','pois','pois','blood','phys','phys','phys'],conv,ch,basic:[0],coreReq:{0:[1,0],1:[1,0],3:[6,0],7:[12,0],8:[10,0],9:[18,0]}});
  T.psk={};T.br.psk={name:'Path skills',icon:'🔱',col:'#ffd36b',ids:[]};
  [['bonelord','strike','Bone Prison','⛓️','phys',{cd:8,cost:40,sfx:'slam',R:125,delay:0.5,stun:1.5,mult:M(3.4,0.42),text:dmg('A cage of bone slams shut on your target for # damage and Stuns.')},'stun',['cold','Ice Prison']],
   ['bonelord','zone','Marrow Storm','🌪️','phys',{cd:12,cost:50,sfx:'nova',R:150,dur:5,mult:M(0.65,0.08),text:dmg('Splinters of bone whirl over an area for 5s for # damage twice a second.')},'slow',['blood','Red Storm']],
   ['rotlord','zone','Plague Pit','🕳️','pois',{cd:12,cost:50,sfx:'nova',R:155,dur:6,slow:true,mult:M(0.6,0.075),text:dmg('A pit of rot for 6s that slows enemies and hits them for # damage twice a second.')},'slow',['blood','Blood Pit']],
   ['rotlord','det','Bloat','🎈','pois',{cd:6,cost:35,sfx:'meteor',of:'pois',mult:M(2.4,0.3),text:dmg('Burst every Poisoned enemy near you for # damage plus 1.5x the poison it had left. Poison them first.')},null,null]
  ].forEach(([sub,shape,name,icon,el,o,drop,cv],n)=>{const id=10+n;shaped(cls,id,name,icon,shape,o,drop,cv||null,conv,ch);
    T.elem[id]=el;T.psk[id]=sub;T.req[id]=[20,0];T.br.psk.ids.push(id);});}
// painted icons, borrowed from the other classes' sheet (main.js)
const GRAVE_ART=['arcanist17','arcanist19','warden10','arcanist12','arcanist18','ranger19','warden25','warden24','ranger28','arcanist20','warden20','arcanist13','arcanist28','arcanist29'];
// uniques.js: Shroud of the Unburied; subclasses.js perkTakenMul
const graveTakenMul=()=>hasPw('graveShroud')?1-Math.min(0.2,0.04*(G.pets||[]).filter(q=>q.kind==='skel'&&q.hp>0).length):1;
