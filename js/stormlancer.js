'use strict';
// The Stormlancer (v1.0.236): ten skills, four path skills and Static, its own trick. Gear is the Warden's (items.js kin).
const STATIC_EVERY=6,STATIC_N=3,STATIC_M=0.4,THROW_DIST=330,THROW_W=38;
// game.js hitEnemy, direct hits only: every few hits, lightning jumps to the enemies around you.
function stormHit(){const c=G.char,p=G.p;if(!c||c.cls!=='stormlancer'||!p||p.dead)return;
  const oc=hasPerk('overcharge');p.staticN=(p.staticN||0)+1;if(p.staticN<(oc?4:STATIC_EVERY))return;p.staticN=0;
  const hit=new Set(),n=(oc?5:STATIC_N)+(hasPw('lanceFork')?3:0);
  const live=hasPw('setLiving'),jolt=e=>{G.fx.push({type:'bolt',pts:[{x:p.x,y:p.y},{x:e.x,y:e.y}],t:0,max:0.18});G.forceCrit=live;try{hitEnemy(e,STATIC_M,{splashed:true,chained:true,el:'light'});}finally{G.forceCrit=false;}};
  for(let k=0;k<n;k++){const e=nearest(p.x,p.y,260,hit);if(!e)break;hit.add(e);jolt(e);}
  if(live&&hit.size)later(0.25,()=>{for(const e of hit)if(!e.dead)jolt(e);});
  if(hit.size&&hasPerk('faraday')){p.barrier=Math.max(p.barrier||0,G.stats.life*0.06);p.barrierT=Math.max(p.barrierT||0,4);}}
// where you end up going dist along angle a: the last open spot before a wall, like Blink
function lanceEnd(a,dist){const p=G.p;let x=p.x,y=p.y;
  for(let d=8;d<=dist;d+=8){const nx=p.x+Math.cos(a)*d,ny=p.y+Math.sin(a)*d;if(blockedAt(nx,ny,p.r))break;x=nx;y=ny;}return {x,y};}
function lanceMove(to,a){const p=G.p;burst(p.x,p.y,16,'#9fd8ff',180);p.x=to.x;p.y=to.y;p.dodge={t:0,dur:0.25,a,blink:true};burst(p.x,p.y,16,'#ffe24a',200);}
// every enemy in the corridor from x0,y0 along a to the point `to`
function lanceLine(x0,y0,a,to,W,m){const L=Math.hypot(to.x-x0,to.y-y0);
  for(const e of G.enemies.slice()){if(e.dead||e.hidden)continue;const u=(e.x-x0)*Math.cos(a)+(e.y-y0)*Math.sin(a),v=Math.abs((e.x-x0)*Math.sin(a)-(e.y-y0)*Math.cos(a));
    if(u>-e.r&&u<L+e.r&&v<W+e.r)hitEnemy(e,m,{el:'light'});}
  G.fx.push({type:'bolt',pts:[{x:x0,y:y0},{x:to.x,y:to.y}],t:0,max:0.3});}
function lanceStrike(e,m,o){G.fx.push({type:'bolt',pts:[{x:e.x,y:e.y-260},{x:e.x,y:e.y}],t:0,max:0.22});hitEnemy(e,m,Object.assign({el:'light'},o));}
{const cls='stormlancer',conv={},ch={},dmg=t=>p=>t.replace('#',p),res=` ${CLASSES[cls].res}.`;
  SKILLS[cls]=[];
  const mods=(id,L)=>{const C=L.map(([k,n,t])=>ARC_C(`s${id}_${k}`,n,t));ch[id]=[C.slice(0,2),C.slice(2,4),C.slice(4)];};
  const on=(id,k)=>hasMod(`s${id}_${k}`);
  shaped(cls,0,'Spear Jab','🔱','cone',{cd:0.7,cost:0,sfx:'stab',R:150,half:0.4,mult:M(1,0.12),text:dmg('A long stab that hits everything in a line in front of you for # weapon damage.')},'push',['cold','Frost Jab'],conv,ch);
  mods(1,[['far','Long Arm','Flies 30% farther'],['wide','Broad Head','The throw and the landing are 40% wider'],['stun','Thunderous','The landing Stuns for 1s'],
    ['ground','Scorched Landing','Leaves lightning on the ground where you land'],['big','Heavy Spear','35% more damage'],['heal','Second Wind','Landing heals you for 6% of your Life']]);
  SKILLS[cls][1]={name:'Lightning Throw',icon:'⚡',cd:4,cost:25,sfx:'chain',mult:r=>wmul(1.8,0.22,r),
    desc:r=>`Throw your spear through everything in its path for ${pct(wmul(1.8,0.22,r))} damage, then appear where it lands in a blast of the same. Costs 25${res}`,
    cast(r){const p=G.p,sk=G.sk,o=k=>on(1,k),long=hasPerk('longThrow')?1.4:1,W=THROW_W*(o('wide')?1.4:1),m=wmul(1.8,0.22,r)*(o('big')?1.35:1);
      const max=THROW_DIST*long*(o('far')?1.3:1),t=aimPoint(max),a=p.face;
      /* a little past the target, so you come out behind the pack */
      let far=0;if(t.e)for(const e of G.enemies){if(e.dead||e.hidden)continue;const u=(e.x-p.x)*Math.cos(a)+(e.y-p.y)*Math.sin(a),v=Math.abs((e.x-p.x)*Math.sin(a)-(e.y-p.y)*Math.cos(a));if(u>0&&u<=max&&v<W+e.r)far=Math.max(far,u);}
      const to=lanceEnd(a,far?Math.min(max,far+50):max),x0=p.x,y0=p.y,L=Math.hypot(to.x-x0,to.y-y0);
      for(const e of G.enemies.slice()){if(e.dead||e.hidden)continue;const u=(e.x-x0)*Math.cos(a)+(e.y-y0)*Math.sin(a),v=Math.abs((e.x-x0)*Math.sin(a)-(e.y-y0)*Math.cos(a));
        if(u>-e.r&&u<L+e.r&&v<W+e.r){hitEnemy(e,m,{el:'light'});if(e.dead&&hasPw('lanceRefund'))p.lanceFree=true;}}
      if(hasPw('uqReturn'))later(0.35,()=>{const was=G.sk;G.sk=sk;lanceLine(to.x,to.y,a+Math.PI,{x:x0,y:y0},W,m);G.sk=was;});
      if(hasPw('setSkyborn'))for(const b of [a-0.4,a+0.4])lanceLine(x0,y0,b,lanceEnd(b,max),W,m);
      G.fx.push({type:'bolt',pts:[{x:x0,y:y0},{x:to.x,y:to.y}],t:0,max:0.3});lanceMove(to,a);p.arriveT=G.time+3;
      const R=95*long*(o('wide')?1.4:1),land=()=>{const was=G.sk;G.sk=sk;aoe(to.x,to.y,R,m,o('stun')?{stun:1,el:'light'}:{el:'light'});fxExplosion(to.x,to.y,R,'#ffe24a');G.sk=was;};
      land();if(hasPw('lanceEcho'))later(0.6,land);
      if(o('ground'))patch(to.x,to.y,3,m*0.12);if(o('heal'))healPlayer(G.stats.life*0.06,true);
      if(hasPw('lanceWard')){p.barrier=Math.max(p.barrier||0,G.stats.life*0.15);p.barrierT=Math.max(p.barrierT||0,4);}
      if(hasPw('ascField'))G.hazards.push({sk,x:to.x,y:to.y,r:R,t:3,tick:0.5,mult:m*0.15,zap:true,el:'light'});
      if(hasPw('ascThird')&&G.btn!=null&&(p.throwN=(p.throwN||0)+1)%3===0)p.lanceFree=true;
      if(p.lanceFree){p.lanceFree=false;const b=G.btn;if(b!=null)later(0,()=>{p.cd[b]=0;});}
      G.shake=Math.max(G.shake,8);}};
  mods(2,[['far','Long Vault','Jumps 40% farther'],['wide','Wide Discharge','The discharge is 50% wider'],['stun','Numbing','The discharge Stuns for 1s'],
    ['ground','Residue','Leaves lightning on the ground behind you'],['big','High Voltage','40% more damage'],['heal','Catch Breath','Heals you for 6% of your Life']]);
  SKILLS[cls][2]={name:'Static Vault',icon:'🌀',cd:5,cost:20,sfx:'chain',mult:r=>wmul(1.4,0.17,r),
    desc:r=>`Spring away from the nearest enemy, untouchable, and leave a discharge where you stood for ${pct(wmul(1.4,0.17,r))} damage. Costs 20${res}`,
    cast(r){const p=G.p,o=k=>on(2,k),e=nearest(p.x,p.y,320),a=e?Math.atan2(p.y-e.y,p.x-e.x):p.face+Math.PI,x0=p.x,y0=p.y,R=130*(o('wide')?1.5:1),m=wmul(1.4,0.17,r)*(o('big')?1.4:1);
      aoe(x0,y0,R,m,o('stun')?{stun:1,el:'light'}:{el:'light'});fxExplosion(x0,y0,R,'#9fd8ff');
      lanceMove(lanceEnd(a,230*(o('far')?1.4:1)),a);if(o('ground'))patch(x0,y0,3,m*0.12);if(o('heal'))healPlayer(G.stats.life*0.06,true);}};
  mods(3,[['more','Gathering Clouds','3 more bolts'],['far','Wide Sky','Reaches 40% farther'],['stun','Thunderstruck','Bolts Stun for 0.6s'],
    ['fast','Downpour','The bolts fall twice as fast'],['big','Heavy Weather','35% more damage'],['heal','Rain Drink','Each bolt heals you for 1% of your Life']]);
  SKILLS[cls][3]={name:'Storm Call',icon:'🌩️',cd:8,cost:40,sfx:'chain',mult:r=>wmul(1.7,0.21,r),
    desc:r=>`Call ${5+Math.floor((r-1)/4)} bolts of lightning down on the enemies around you, each for ${pct(wmul(1.7,0.21,r))} damage. Costs 40${res}`,
    cast(r){const sk=G.sk,o=k=>on(3,k),m=wmul(1.7,0.21,r)*(o('big')?1.35:1),n=5+Math.floor((r-1)/4)+(o('more')?3:0)+(hasPw('lanceRod')?4:0),R=380*(o('far')?1.4:1);
      for(let k=0;k<n;k++)later(k*(o('fast')?0.06:0.12),()=>{const p=G.p,L=G.enemies.filter(e=>!e.dead&&!e.hidden&&Math.hypot(e.x-p.x,e.y-p.y)<R);if(!L.length)return;
        const was=G.sk;G.sk=sk;lanceStrike(L[k%L.length],m,o('stun')?{stun:0.6}:{});if(o('heal'))healPlayer(G.stats.life*0.01,true);G.sk=was;});}};
  shaped(cls,4,'Spear Sweep','🌙','cone',{cd:3,cost:15,sfx:'swing',R:175,half:1.25,mult:M(1.5,0.185),text:dmg('Swing the spear in a wide arc for # weapon damage.')},'push',['light','Static Sweep'],conv,ch);
  shaped(cls,5,'Static Ring','💫','nova',{cd:6,cost:25,sfx:'nova',R:155,mult:M(1.35,0.17),text:dmg('A ring of lightning bursts from you for # damage.')},'ground',['fire','Flare Ring'],conv,ch);
  shaped(cls,6,'Gale Javelin','🎐','shot',{cd:3,cost:20,sfx:'twang',spd:880,rad:7,pierce:4,mult:M(1.8,0.22),text:dmg('Hurl a javelin of freezing wind through your enemies for # weapon damage.')},'pierce',['light','Storm Javelin'],conv,ch);
  shaped(cls,7,'Charged Ground','🟡','zone',{cd:9,cost:35,sfx:'chain',R:135,dur:4,slow:true,mult:M(0.43,0.053),text:dmg('The ground crackles for 4s, slowing enemies inside and hitting them for # damage twice a second.')},'slow',['cold','Frozen Ground'],conv,ch);
  shaped(cls,8,'Lightning Rod','🗼','totem',{cd:12,cost:35,sfx:'chain',dur:6,mult:M(0.52,0.066),text:dmg('Plant a rod for 6s that strikes 2 enemies near it twice a second for # damage.')},'orbit',['fire','Burning Rod'],conv,ch);
  mods(9,[['more','Black Clouds','Strikes 2 more enemies at a time'],['far','Wide Front','Reaches 40% farther'],['stun','Deafening','Bolts Stun for 0.4s'],
    ['fast','Gale Force','Strikes 40% more often'],['big','Eye Wall','35% more damage'],['heal','Lifestorm','Each volley heals you for 1% of your Life']]);
  SKILLS[cls][9]={name:'Tempest',icon:'⛈️',cd:35,cost:60,sfx:'warcry',mult:r=>wmul(0.75,0.095,r),
    desc:r=>`A storm follows you for 6s, striking 3 enemies near you again and again for ${pct(wmul(0.75,0.095,r))} damage. Costs 60${res}`,
    cast(r){const o=k=>on(9,k),m=wmul(0.75,0.095,r)*(o('big')?1.35:1),n=3+(o('more')?2:0),R=330*(o('far')?1.4:1),every=o('fast')?0.3:0.42;let tick=0;
      arcZone(6*(hasPw('lanceTempest')?2:1),(z,p,dt)=>{tick-=dt;if(tick>0)return;tick=every;const hit=new Set();
        for(let k=0;k<n;k++){const e=nearest(p.x,p.y,R,hit);if(!e)break;hit.add(e);lanceStrike(e,m,o('stun')?{stun:0.4}:{});}
        if(hit.size&&o('heal'))healPlayer(G.stats.life*0.01,true);});G.shake=Math.max(G.shake,10);}};
  const T=addTree(cls,{br:{core:{name:'Spear',icon:'🔱',col:'#d8d0c0',ids:[0,4]},light:{name:'Storm',icon:'⚡',col:'#ffe24a',ids:[5,1,2,7,3,8,9]},cold:{name:'Gale',icon:'❄️',col:'#9fe4ff',ids:[6]}},
    elem:['phys','light','light','light','phys','light','cold','light','light','light'],conv,ch,basic:[0],coreReq:{0:[1,0],4:[6,0]}});
  T.req[1]=[1,0];
  T.psk={};T.br.psk={name:'Path skills',icon:'🔱',col:'#ffd36b',ids:[]};
  [['skypiercer','cone','Javelin Fan','🪭','light',{cd:6,cost:35,sfx:'twang',R:270,half:0.75,mult:M(2.6,0.32),text:dmg('A fan of crackling javelins in front of you for # weapon damage.')},null,['cold','Frozen Fan']],
   ['skypiercer','strike','Thunderfall','☄️','light',{cd:9,cost:45,sfx:'meteor',R:130,delay:0.5,stun:1,mult:M(3.8,0.46),text:dmg('A spear from the sky hits your target for # damage and Stuns.')},'stun',['fire','Sunfall']],
   ['tempestknight','cone','Arc Lance','🗡️','light',{cd:5,cost:25,sfx:'swing',R:185,half:1.0,mult:M(2.8,0.35),text:dmg('A huge charged thrust for # weapon damage.')},null,['blood','Red Lance']],
   ['tempestknight','zone','Eye of the Storm','👁️','light',{cd:12,cost:50,sfx:'chain',R:160,dur:6,slow:true,mult:M(0.65,0.08),text:dmg('A storm for 6s that slows enemies and hits them for # damage twice a second.')},'slow',['cold','Eye of Winter']]
  ].forEach(([sub,shape,name,icon,el,o,drop,cv],n)=>{const id=10+n;shaped(cls,id,name,icon,shape,o,drop,cv,conv,ch);
    T.elem[id]=el;T.psk[id]=sub;T.req[id]=[20,0];T.br.psk.ids.push(id);});}
// painted icons, borrowed from the other classes' sheet (main.js)
