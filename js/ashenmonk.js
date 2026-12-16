'use strict';
// The Ashen Monk (v1.0.237): ten skills, four path skills and Embers, its own trick. Gear is the Warden's (items.js kin);
// the dashes reuse lanceEnd and lanceMove (stormlancer.js).
const MONK_EMB_EVERY=6,MONK_EMB_R=230,MONK_EMB_M=2.6,MONK_EMB_GAP=0.25;
const monkNeed=()=>hasPw('uqGong')?10:Math.max(3,MONK_EMB_EVERY-(hasPerk('quickEmbers')?1:0)-(hasPw('monkMind')?1:0));
// game.js hitEnemy, direct hits only. One charge per attack, however many enemies it hits (MONK_EMB_GAP).
function monkHit(e){const c=G.char,p=G.p;if(!c||c.cls!=='ashenmonk'||!p||p.dead)return;
  if(p.monkAt!=null&&G.time>=p.monkAt&&G.time-p.monkAt<MONK_EMB_GAP)return;p.monkAt=G.time;
  p.monkN=(p.monkN||0)+1;if(p.monkN<monkNeed())return;p.monkN=0;
  const big=hasPerk('greatToll'),gong=hasPw('uqGong'),R=MONK_EMB_R*(big?1.4:1)*(gong?1.6:1),m=MONK_EMB_M*(big?1.3:1)*(gong?3:1),x=e.x,y=e.y;
  aoe(x,y,R,m,{splashed:true,el:'fire'});fxExplosion(x,y,R,'#ff8a2a');G.fx.push({type:'ring',x,y,r0:20,r1:R*1.3,t:0,max:0.55,col:'#ffd36b'});G.shake=Math.max(G.shake,14);
  if(hasPw('setLastBell'))later(0.6,()=>{aoe(x,y,R,m,{splashed:true,el:'fire'});fxExplosion(x,y,R,'#ffd36b');});
  if(hasPerk('innerFire'))healPlayer(G.stats.life*0.06,true);
  if(hasPw('monkKnot'))trPatch(x,y,R*0.6,3,0.25,'fire');
  if(hasPw('monkSilk')){p.barrier=Math.max(p.barrier||0,G.stats.life*0.15);p.barrierT=Math.max(p.barrierT||0,4);}}
// render.js: the embers you have, circling your feet
function monkPips(){const c=G.char,p=G.p;if(!c||c.cls!=='ashenmonk'||!p||p.dead||!p.monkN)return;
  const n=monkNeed()-1,full=p.monkN>=n;ctx.save();
  for(let k=0;k<n;k++){const a=G.time*(full?3:1.2)+k/n*TAU,on=k<p.monkN;ctx.globalAlpha=on?0.95:0.25;ctx.fillStyle=on?(full?'#ffd36b':'#ff8a2a'):'#6a5a50';
    ctx.beginPath();ctx.arc(p.x+Math.cos(a)*30,p.y+10+Math.sin(a)*18,on?4:3,0,TAU);ctx.fill();}
  ctx.restore();}
// dash up to e, stopping at walls; false if a wall keeps you out of reach
function monkReach(e,max){const p=G.p,a=Math.atan2(e.y-p.y,e.x-p.x),d=Math.hypot(e.x-p.x,e.y-p.y),to=lanceEnd(a,Math.min(max,Math.max(0,d-e.r-p.r)));
  if(Math.hypot(e.x-to.x,e.y-to.y)>e.r+p.r+70)return false;lanceMove(to,a);p.face=a;return true;}
{const cls='ashenmonk',conv={},ch={},dmg=t=>p=>t.replace('#',p),res=` ${CLASSES[cls].res}.`;
  SKILLS[cls]=[];
  const mods=(id,L)=>{const C=L.map(([k,n,t])=>ARC_C(`m${id}_${k}`,n,t));ch[id]=[C.slice(0,2),C.slice(2,4),C.slice(4)];};
  const on=(id,k)=>hasMod(`m${id}_${k}`);
  shaped(cls,0,'Staff Strike','🥢','cone',{cd:0.6,cost:0,sfx:'swing',R:120,half:0.9,mult:M(1,0.12),text:dmg('A quick sweep of the staff for # weapon damage.')},'push',['fire','Cinder Strike'],conv,ch);
  mods(1,[['far','Long Step','Reaches 40% farther'],['wide','Open Palm','Hits a 50% wider area'],['stun','Still the Body','Stuns for 1.2s'],
    ['ground','Scorch Mark','Leaves fire on the ground'],['big','Iron Palm','35% more damage'],['heal','Breathe','Heals you for 5% of your Life']]);
  SKILLS[cls][1]={name:'Palm Strike',icon:'✋',cd:3,cost:20,sfx:'slam',mult:r=>wmul(2.3,0.28,r),
    desc:r=>`Dash to the nearest enemy and drive a burning palm into it for ${pct(wmul(2.3,0.28,r))} damage, Stunning briefly. Costs 20${res}`,
    cast(r){const p=G.p,o=k=>on(1,k),max=240*(o('far')?1.4:1),e=nearest(p.x,p.y,max+60);
      if(e){if(!monkReach(e,max))return;}
      const x=e?e.x:p.x+Math.cos(p.face)*60,y=e?e.y:p.y+Math.sin(p.face)*60,R=85*(o('wide')?1.5:1),m=wmul(2.3,0.28,r)*(o('big')?1.35:1);
      aoe(x,y,R,m,{stun:o('stun')?1.2:0.5,el:'fire'});fxExplosion(x,y,R,'#ff8a2a');p.arriveT=G.time+3;
      if(o('ground'))patch(x,y,3,m*0.12);if(o('heal'))healPlayer(G.stats.life*0.05,true);}};
  mods(2,[['more','More Shadows','2 more enemies'],['far','Long Shadows','Reaches 40% farther'],['stun','Dizzying','Each strike Stuns for 0.6s'],
    ['ground','Footprints of Fire','Each strike leaves fire on the ground'],['big','Heavy Shadows','35% more damage'],['heal','Borrowed Breath','Each strike heals you for 1.5% of your Life']]);
  SKILLS[cls][2]={name:'Flicker Step',icon:'💨',cd:6,cost:30,sfx:'swing',mult:r=>wmul(1.5,0.185,r),
    desc:r=>`Flicker between up to ${4+Math.floor((r-1)/5)} enemies, untouchable, striking each for ${pct(wmul(1.5,0.185,r))} damage. Costs 30${res}`,
    cast(r){const sk=G.sk,btn=G.btn,o=k=>on(2,k),m=wmul(1.5,0.185,r)*(o('big')?1.35:1),R=330*(o('far')?1.4:1),hit=new Set();
      const n=4+Math.floor((r-1)/5)+(o('more')?2:0)+(hasPerk('smokeSteps')?3:0);G.p.arriveT=G.time+3;
      if(hasPw('setSteps')){const sx=G.p.x,sy=G.p.y;let tick=0.3;arcZone(4,(z,p,dt)=>{if(fr(0,1)<0.5)part(sx+fr(-12,12),sy+fr(-30,6),0,-25,0.5,'#a9b4bd',4);
        tick-=dt;if(tick>0)return;tick=0.5;const q=nearest(sx,sy,230);if(q){G.fx.push({type:'bolt',pts:[{x:sx,y:sy},{x:q.x,y:q.y}],t:0,max:0.15});hitEnemy(q,0.6,{splashed:true});}});}
      const go=k=>{const p=G.p;if(k>=n||p.dead)return;const e=nearest(p.x,p.y,R,hit);if(!e)return;hit.add(e);
        if(monkReach(e,R)){const was=G.sk;G.sk=sk;p.dodge.dur=0.3;hitEnemy(e,m,o('stun')?{stun:0.6}:{});
          if(e.dead&&hasPw('monkFeet')&&btn!=null)later(0,()=>{p.cd[btn]=0;});
          if(o('ground'))patch(e.x,e.y,2.5,m*0.1);if(o('heal'))healPlayer(G.stats.life*0.015,true);G.sk=was;}
        later(0.11,()=>go(k+1));};
      go(0);}};
  mods(3,[['more','Long Echo','One more toll'],['wide','Great Bell','50% wider'],['stun','Deep Note','Each toll Stuns for 0.6s'],
    ['fast','Quick Hands','The tolls come twice as fast'],['big','Bronze','35% more damage'],['heal','Vespers','Each toll heals you for 2% of your Life']]);
  SKILLS[cls][3]={name:'Ash Bell',icon:'🔔',cd:9,cost:40,sfx:'meteor',mult:r=>wmul(1.6,0.2,r),
    desc:r=>`Set down a bell of ash that tolls 3 times, each a wider ring of fire for ${pct(wmul(1.6,0.2,r))} damage. Costs 40${res}`,
    cast(r){const sk=G.sk,o=k=>on(3,k),m=wmul(1.6,0.2,r)*(o('big')?1.35:1),t=aimPoint(360),x=t.x,y=t.y,n=3+(o('more')?1:0)+(hasPw('monkBell')?2:0);
      for(let k=0;k<n;k++)later(0.3+k*(o('fast')?0.35:0.7),()=>{const was=G.sk;G.sk=sk;const R=(110+30*k)*(o('wide')?1.5:1);
        aoe(x,y,R,m,o('stun')?{stun:0.6,el:'fire'}:{el:'fire'});G.fx.push({type:'ring',x,y,r0:15,r1:R,t:0,max:0.5,col:'#ffb060'});G.shake=Math.max(G.shake,6);
        if(o('heal'))healPlayer(G.stats.life*0.02,true);G.sk=was;});}};
  shaped(cls,4,'Sweeping Kick','🦵','cone',{cd:3,cost:15,sfx:'swing',R:150,half:1.4,mult:M(1.5,0.185),text:dmg('A low spinning kick for # weapon damage to everything around your front.')},'push',['cold','Frost Kick'],conv,ch);
  shaped(cls,5,'Cinder Burst','💥','nova',{cd:6,cost:25,sfx:'nova',R:155,mult:M(1.35,0.17),text:dmg('Embers burst from you for # damage.')},'ground',['light','Spark Burst'],conv,ch);
  shaped(cls,6,'Ember Fist','👊','shot',{cd:2.5,cost:20,sfx:'fireball',spd:720,rad:10,boom:75,mult:M(1.75,0.215),text:dmg('Punch a fist of fire across the room. It explodes for # damage.')},'burst',['pois','Smoke Fist'],conv,ch);
  shaped(cls,7,'Burning Circle','⭕','zone',{cd:9,cost:35,sfx:'fireball',R:135,dur:4,slow:true,mult:M(0.43,0.053),text:dmg('A circle of coals for 4s that slows enemies inside and burns them for # damage twice a second.')},'slow',['blood','Red Circle'],conv,ch);
  shaped(cls,8,'Incense Burner','🏺','totem',{cd:12,cost:35,sfx:'fireball',dur:6,mult:M(0.52,0.066),text:dmg('Set down a burner for 6s that scorches 2 enemies near it twice a second for # damage.')},'orbit',['pois','Bitter Incense'],conv,ch);
  mods(9,[['more','Longer Breath','Lasts 1.5s longer'],['wide','Long Arms','40% wider'],['stun','Numbing Palms','Every strike Stuns for 0.3s'],
    ['fast','Blur','Strikes 40% more often'],['big','Stone Palms','35% more damage'],['heal','Meditation','Each strike that lands heals you for 0.6% of your Life']]);
  SKILLS[cls][9]={name:'Thousand Palms',icon:'👐',cd:35,cost:60,sfx:'warcry',mult:r=>wmul(0.6,0.075,r),
    desc:r=>`For 3s you strike everything around you again and again, ${pct(wmul(0.6,0.075,r))} damage each time. You can keep moving. Costs 60${res}`,
    cast(r){const o=k=>on(9,k),m=wmul(0.6,0.075,r)*(o('big')?1.35:1),R=165*(o('wide')?1.4:1),every=o('fast')?0.18:0.25;let tick=0;
      arcZone((3+(o('more')?1.5:0))*(hasPw('monkLast')?2:1),(z,p,dt)=>{tick-=dt;if(tick>0)return;tick=every;
        const n=aoe(p.x,p.y,R,m,o('stun')?{stun:0.3,el:'fire'}:{el:'fire'}),a=fr(0,TAU);burst(p.x+Math.cos(a)*R*0.6,p.y+Math.sin(a)*R*0.6,6,'#ff8a2a',140);
        if(n&&o('heal'))healPlayer(G.stats.life*0.006,true);});G.shake=Math.max(G.shake,10);}};
  const T=addTree(cls,{br:{core:{name:'Staff',icon:'🥢',col:'#d8d0c0',ids:[0,2,4]},fire:{name:'Ash',icon:'🔥',col:'#ff8a2a',ids:[5,1,6,7,3,8,9]}},
    elem:['phys','fire','phys','fire','phys','fire','fire','fire','fire','fire'],conv,ch,basic:[0],coreReq:{0:[1,0],2:[1,0],4:[6,0]}});
  T.psk={};T.br.psk={name:'Path skills',icon:'🔱',col:'#ffd36b',ids:[]};
  [['stillflame','strike','Falling Bell','🔔','fire',{cd:9,cost:45,sfx:'meteor',R:135,delay:0.5,stun:1,mult:M(3.8,0.46),text:dmg('A great bell drops on your target for # damage and Stuns.')},'stun',['light','Thunder Bell']],
   ['stillflame','nova','Pyre Circle','🔥','fire',{cd:10,cost:45,sfx:'fireball',R:190,mult:M(2.6,0.32),text:dmg('A wall of flame rolls out from you for # damage.')},null,['cold','White Circle']],
   ['smokewalker','zone','Smoke Screen','🌫️','pois',{cd:12,cost:45,sfx:'nova',R:160,dur:6,slow:true,mult:M(0.6,0.075),text:dmg('Choking smoke for 6s that slows enemies and hits them for # damage twice a second.')},'slow',['fire','Burning Smoke']],
   ['smokewalker','cone','Cinder Fan','🪭','fire',{cd:5,cost:25,sfx:'swing',R:185,half:1.0,mult:M(2.8,0.35),text:dmg('Whip the staff through hot ash for # weapon damage in front of you.')},null,['blood','Red Fan']]
  ].forEach(([sub,shape,name,icon,el,o,drop,cv],n)=>{const id=10+n;shaped(cls,id,name,icon,shape,o,drop,cv,conv,ch);
    T.elem[id]=el;T.psk[id]=sub;T.req[id]=[20,0];T.br.psk.ids.push(id);});}
// painted icons, borrowed from the other classes' sheet (main.js)
const MONK_ART=['warden0','warden13','ranger6','warden3','warden16','arcanist25','arcanist1','arcanist6','warden28','warden7','warden27','arcanist10','arcanist18','warden12'];
