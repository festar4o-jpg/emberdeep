'use strict';
// The Duskblade (v1.0.268): ten skills, four path skills and Stealth, its own trick. Gear is the Warden's (items.js kin);
// its traps are the Ranger's (ranger.js placeTrap), and Shadow Step reuses lanceEnd and lanceMove (stormlancer.js).
const DUSK_HIDE=2;
const duskTime=()=>DUSK_HIDE+(hasPerk('longShadow')?1:0)+(hasPw('duskLong')?1.5:0);
// game.js tryDodge, and the skills that hide you. extra: time until the move that hides you is over.
function duskHide(extra=0,t=duskTime()){const c=G.char,p=G.p;if(!c||c.cls!=='duskblade'||!p||p.dead||G.inTown)return;
  p.hideT=Math.max(p.hideT||0,t+extra);p.duskN=hasPw('setQuiet')?3:1;
  if(hasPw('duskWard')){p.barrier=Math.max(p.barrier||0,G.stats.life*0.15);p.barrierT=Math.max(p.barrierT||0,4);}
  G.fx.push({type:'ring',x:p.x,y:p.y,r0:50,r1:10,t:0,max:0.35,col:'#9b6dff'});}
// game.js hitEnemy: whether this hit is a sure crit out of stealth. Traps, ground, bleeds and splash neither crit from it nor end it.
function duskSneak(e,opts){const p=G.p;if(!p||!(p.hideT>0)||!direct(opts)||opts.trap||opts.quiet)return false;
  if(--p.duskN<=0){p.hideT=0;if(hasPerk('ghostStep'))p.arriveT=G.time+3;}
  const sk=G.sk;later(0,()=>{const was=G.sk;G.sk=sk;
    if(hasPw('duskPoison'))trBlast(e.x,e.y,110,1.1,'#8ae05a',{el:'pois'});
    if(e.dead&&(hasPerk('vanish')||hasPw('duskKill')))duskHide();G.sk=was;});
  return true;}
{const cls='duskblade',conv={},ch={},dmg=t=>p=>t.replace('#',p),res=` ${CLASSES[cls].res}.`;
  SKILLS[cls]=[];
  const mods=(id,L)=>{const C=L.map(([k,n,t])=>ARC_C(`d${id}_${k}`,n,t));ch[id]=[C.slice(0,2),C.slice(2,4),C.slice(4)];};
  const on=(id,k)=>hasMod(`d${id}_${k}`);
  // n traps side by side at the target; returns them
  const lay=(o,m,stun,n)=>{const t=aimPoint(260*(o('far')?1.5:1)),out=[];
    for(let k=0;k<n;k++){placeTrap(t.x+(k-(n-1)/2)*70,t.y,m,stun,G.sk);const z=G.skz[G.skz.length-1];if(o('fast'))z.arm=0;out.push(z);}return out;};
  shaped(cls,0,'Twin Cut','🗡️','cone',{cd:0.55,cost:0,sfx:'stab',R:115,half:0.95,mult:M(1,0.12),text:dmg('Two quick blades across whatever is in front of you for # weapon damage.')},'push',['pois','Venom Cut'],conv,ch);
  mods(1,[['more','Twin Springs','Lays 2 traps at once'],['far','Long Toss','Thrown 50% farther'],['stun','Iron Jaws','Stuns for 1s'],
    ['bleed','Barbed Jaws','Makes enemies Bleed'],['big','Heavy Jaws','35% more damage'],['fast','Hair Trigger','Armed the moment it lands']]);
  SKILLS[cls][1]={name:'Jaw Trap',icon:'🪤',cd:4,cost:20,sfx:'swing',mult:r=>wmul(2.1,0.26,r),
    desc:r=>`Lay a trap that springs when an enemy steps close, for ${pct(wmul(2.1,0.26,r))} damage around it. A trap going off does not break your stealth. Costs 20${res}`,
    cast(r){const o=k=>on(1,k);for(const z of lay(o,wmul(2.1,0.26,r)*(o('big')?1.35:1),o('stun')?1:0,o('more')?2:1))if(o('bleed'))z.bleed=true;}};
  mods(2,[['far','Long Shadow','Reaches 40% farther'],['long','Deep Shadow','You stay hidden 1s longer'],['heal','Cold Breath','Heals you for 6% of your Life'],
    ['guard','Veiled','Gives a barrier of 15% of your Life'],['res','Second Wind','Gives back 25 Focus'],['stun','Parting Gift','Stuns everything around the spot you left for 1.2s']]);
  SKILLS[cls][2]={name:'Shadow Step',icon:'🌒',cd:7,cost:25,sfx:'blink',
    desc:r=>`Slip behind the nearest enemy and become hidden. Your next hit is a sure crit. Costs 25${res}`,
    cast(r){const p=G.p,o=k=>on(2,k),max=300*(o('far')?1.4:1),e=nearest(p.x,p.y,max),x0=p.x,y0=p.y;
      const a=e?Math.atan2(e.y-p.y,e.x-p.x):p.face,to=lanceEnd(a,e?Math.hypot(e.x-p.x,e.y-p.y)+e.r+p.r+26:max*0.7);
      lanceMove(to,a);p.face=e?Math.atan2(e.y-to.y,e.x-to.x):a;duskHide(0,duskTime()+(o('long')?1:0));
      if(o('stun'))aoe(x0,y0,130,0.3,{stun:1.2,trap:true});if(o('heal'))healPlayer(G.stats.life*0.06,true);if(o('res'))gainRes(25);
      if(o('guard')){p.barrier=Math.max(p.barrier||0,G.stats.life*0.15);p.barrierT=Math.max(p.barrierT||0,4);}}};
  shaped(cls,3,'Knife Fan','🔪','cone',{cd:3,cost:20,sfx:'twang',R:250,half:0.75,mult:M(1.55,0.19),text:dmg('Fling a fan of knives in front of you for # weapon damage.')},'push',['cold','Frost Fan'],conv,ch);
  shaped(cls,4,'Venom Edge','🐍','cone',{cd:3,cost:15,sfx:'stab',R:140,half:1.1,mult:M(1.6,0.2),text:dmg('A wide cut with a poisoned blade for # weapon damage.')},'push',['blood','Red Edge'],conv,ch);
  shaped(cls,5,'Smoke Bomb','💨','zone',{cd:9,cost:35,sfx:'nova',R:145,dur:4,slow:true,mult:M(0.43,0.053),text:dmg('Choking smoke for 4s that slows enemies inside and hits them for # damage twice a second.')},'slow',['fire','Powder Smoke'],conv,ch);
  mods(6,[['more','Matched Pair','Lays 2 traps at once'],['far','Long Toss','Thrown 50% farther'],['stun','Blinding','Stuns for 2.5s instead of 1.5s'],
    ['hide','Cover','Laying it hides you for 1s'],['big','Magnesium','35% more damage'],['fast','Hair Trigger','Armed the moment it lands']]);
  SKILLS[cls][6]={name:'Flash Trap',icon:'💥',cd:8,cost:30,sfx:'swing',mult:r=>wmul(1.6,0.2,r),
    desc:r=>`Lay a trap of flash powder: ${pct(wmul(1.6,0.2,r))} damage, and everything it catches is Stunned for 1.5s. Costs 30${res}`,
    cast(r){const o=k=>on(6,k);lay(o,wmul(1.6,0.2,r)*(o('big')?1.35:1),o('stun')?2.5:1.5,o('more')?2:1);if(o('hide'))duskHide(0,1);}};
  shaped(cls,7,'Throat Cut','🩸','cone',{cd:5,cost:30,sfx:'stab',R:125,half:0.55,mult:M(2.7,0.34),text:dmg('One deep cut at whatever is right in front of you for # weapon damage. Made to open from stealth.')},'push',['pois','Black Cut'],conv,ch);
  shaped(cls,8,'Blade Snare','🕸️','zone',{cd:10,cost:35,sfx:'stab',R:125,dur:5,slow:true,mult:M(0.5,0.063),text:dmg('Wire and blades across the ground for 5s, slowing enemies and cutting them for # damage twice a second.')},'slow',['pois','Venom Snare'],conv,ch);
  mods(9,[['more','Too Many Knives','Strikes 2 more enemies at a time'],['far','Long Night','Reaches 40% farther'],['stun','Numb','Every strike Stuns for 0.3s'],
    ['fast','Blur','Strikes 40% more often'],['big','Whetted','35% more damage'],['heal','Red Night','Each volley heals you for 0.8% of your Life']]);
  SKILLS[cls][9]={name:'Night of Knives',icon:'🌑',cd:35,cost:60,sfx:'warcry',mult:r=>wmul(0.7,0.088,r),
    desc:r=>`For 5s knives fly from you at the 3 nearest enemies again and again, ${pct(wmul(0.7,0.088,r))} damage each. You can keep moving. Costs 60${res}`,
    cast(r){const o=k=>on(9,k),m=wmul(0.7,0.088,r)*(o('big')?1.35:1),n=3+(o('more')?2:0),R=300*(o('far')?1.4:1),every=o('fast')?0.24:0.34;let tick=0;
      arcZone(5*(hasPw('duskNight')?2:1),(z,p,dt)=>{tick-=dt;if(tick>0)return;tick=every;const hit=new Set();
        for(let k=0;k<n;k++){const e=nearest(p.x,p.y,R,hit);if(!e)break;hit.add(e);G.fx.push({type:'bolt',pts:[{x:p.x,y:p.y},{x:e.x,y:e.y}],t:0,max:0.12});hitEnemy(e,m,o('stun')?{stun:0.3}:{});}
        if(hit.size&&o('heal'))healPlayer(G.stats.life*0.008,true);});G.shake=Math.max(G.shake,10);}};
  const T=addTree(cls,{br:{core:{name:'Blades',icon:'🗡️',col:'#d8d0c0',ids:[0,3]},pois:{name:'Dusk',icon:'🌒',col:'#9b6dff',ids:[1,2,4,6,5,8,9]},blood:{name:'Blood',icon:'🩸',col:'#e04848',ids:[7]}},
    elem:['phys','phys','phys','phys','pois','pois','phys','blood','phys','phys'],conv,ch,basic:[0],coreReq:{0:[1,0],3:[6,0]}});
  T.psk={};T.br.psk={name:'Path skills',icon:'🔱',col:'#ffd36b',ids:[]};
  [['nightknife','strike','Heartpiercer','🎯','blood',{cd:8,cost:45,sfx:'stab',R:110,delay:0.35,stun:1,mult:M(3.9,0.47),text:dmg('A blade out of nowhere at your target for # damage that Stuns.')},'stun',['pois','Venom Heart']],
   ['nightknife','nova','Eclipse','🌘','phys',{cd:10,cost:45,sfx:'nova',R:185,mult:M(2.6,0.32),text:dmg('A ring of black blades bursts from you for # damage.')},null,['cold','Winter Eclipse']],
   ['snaremaster','strike','Powder Keg','🛢️','fire',{cd:7,cost:40,sfx:'meteor',R:150,delay:0.8,mult:M(4.1,0.5),text:dmg('Roll a keg at your target. It goes up a moment later for # damage.')},'refund',['pois','Plague Keg']],
   ['snaremaster','zone','Razor Field','⚙️','phys',{cd:12,cost:50,sfx:'stab',R:165,dur:6,slow:true,mult:M(0.65,0.08),text:dmg('A field of sprung razors for 6s that slows enemies and hits them for # damage twice a second.')},'slow',['blood','Red Field']]
  ].forEach(([sub,shape,name,icon,el,o,drop,cv],n)=>{const id=10+n;shaped(cls,id,name,icon,shape,o,drop,cv,conv,ch);
    T.elem[id]=el;T.psk[id]=sub;T.req[id]=[20,0];T.br.psk.ids.push(id);});}
