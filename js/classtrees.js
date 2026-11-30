'use strict';
// The Warden's and the Ranger's skill trees (v1.0.183), on arctree.js's engine.
// Skill ids: 0-4 the old first skills (skills.js), 5-9 the old second skills (skillalts.js), 10+ new ones (below).
// Old skills: tiers I-II hold their three old changes plus one plain "on hit" change (HIT_FX) or a new effect; tier III
// turns the skill into an element. New skills are built from a few shapes (a shot, a cone, a strike...), each shape
// with its own six changes; one of the six gives way to an element change on most.

// ---------- element changes and plain "on hit" changes ----------
const HIT_FX={}; // change key -> 'leech' | 'surge' | 'daze' | 'bleed' | 'open' | 'finish' (arctree.js hitFx)
const FX_TEXT={leech:'Each enemy hit heals you for 0.4% of your Life',surge:'Each enemy hit gives back 2 of your resource',daze:'Each hit has a 15% chance to Stun',
  bleed:'Always makes enemies Bleed',open:'30% more damage to enemies above 70% Life',finish:'30% more damage to enemies below 35% Life'};
const CONV_TEXT={fire:'Becomes Fire: can Ignite and gets your Fire bonuses',cold:'Becomes Frost: Chills, then Freezes',light:'Becomes Lightning: can Shock',
  pois:'Becomes Poison: can Poison',blood:'Becomes Blood: can Bleed and gets your Blood bonuses'};
function hitCh(cls,id,fx,name){const k=`${cls[0]}${id}_${fx}`;HIT_FX[k]=fx;return ARC_C(k,name,FX_TEXT[fx]);}
function convCh(conv,cls,id,el,name){const k=`${cls[0]}${id}_${el}`;conv[k]=[id,el];return ARC_C(k,name,CONV_TEXT[el]);}

// ---------- shapes for the new skills ----------
const TREE_SHAPES={
  shot:{multi:['Triple','3 in a fan, 55% damage each'],pierce:['Piercing','Passes through 4 enemies'],burst:['Bursting','Explodes, hitting everything close'],
    split:['Splinters','Throws 6 shards from the first enemy hit'],seek:['Seeking','Curves toward enemies'],ground:['Trail','Leaves a pool of its element where it first hits']},
  cone:{wide:['Wide','Wider and longer'],ring:['Full Circle','All around you, a little shorter'],echo:['Echo','Strikes again for 60% damage'],
    push:['Forceful','Throws enemies back and staggers them'],ground:['Lingering','Leaves its element burning on the ground'],hunt:['Finisher','50% more damage to enemies below 35% Life']},
  strike:{wide:['Wide','50% wider'],stun:['Crushing','Stuns for 1s'],echo:['Aftershock','Strikes the same spot again for 70%'],
    rain:['Barrage','3 more strikes hit nearby spots for 40%'],ground:['Scar','Leaves its element on the ground'],refund:['Relentless','Each kill takes 1s off the cooldown']},
  nova:{wide:['Wide','40% wider'],echo:['Second Pulse','A second pulse for 60% damage'],pull:['Inward','Drags enemies in first'],
    ground:['Remains','Leaves its element around you'],stun:['Stunning','Stuns for 1s'],guard:['Warding','Gives you a shield of 15% Life for 3s']},
  zone:{wide:['Vast','40% wider'],long:['Enduring','Lasts 2.5s longer'],follow:['Following','It follows you'],
    slow:['Hampering','Enemies inside are slowed by 35%'],end:['Finale','Ends with a burst for 5 ticks of damage'],smite:['Wrath','Now and then strikes one enemy inside for triple damage']},
  totem:{long:['Enduring','Lasts 2.5s longer'],fast:['Frenzied','Strikes 50% more often'],twin:['Twins','Two of them, 65% damage each'],
    end:['Finale','Ends with a burst'],pull:['Magnetic','Drags enemies toward it'],orbit:['Circling','Circles around you']},
  det:{spread:['Spreading','Each burst passes the effect to enemies around it'],wide:['Wide','Bursts are 60% wider'],res:['Harvest','Each enemy burst gives back 8 of your resource'],
    heal:['Mending','Each enemy burst heals 3% of your Life'],keep:['Lasting','The effect stays on them'],pool:['Fallout','Each burst leaves a pool of its element']}};
// a patch of the skill's own element on the ground: direct hits twice a second, so it can Ignite, Chill, Shock...
function patch(x,y,t,m,r=48){const col=ELEM_COL[arcElem(G.sk)];let tick=0.25;
  arcZone(t,(z,p,dt)=>{tick-=dt;if(fr(0,1)<0.4)part(x+fr(-r,r)*0.8,y+fr(-r,r)*0.8,0,-30,0.5,col,3);if(tick<=0){tick=0.5;aoe(x,y,r,m,{quiet:true});G.fx.push({type:'ring',x,y,r0:r-10,r1:r,t:0,max:0.45,col});}});}
const DETONATE={
  fire:{none:'Nothing is burning',has:e=>e.burnT>0,left:e=>(e.burnDps||0)*Math.max(0,e.burnT),clear:e=>{e.burnT=0;e.burnDps=0;},give:(e,d)=>igniteHit(e,d)},
  blood:{none:'Nothing is Bleeding',has:e=>e.bleedT>0,left:e=>(e.bleedDps||0)*Math.max(0,e.bleedT),clear:e=>{e.bleedT=0;e.bleedDps=0;},give:(e,d)=>bleedOn(e,d)},
  pois:{none:'Nothing is Poisoned',has:e=>!!(e.pois&&e.pois.length),left:e=>e.pois.reduce((a,q)=>a+q.dps*Math.max(0,q.t),0),clear:e=>{e.pois=[];},give:(e,d)=>poisonHit(e,d)}};
// one cast of a shape. o: mult(r), el (base element), shape numbers; on(code): is that change picked
const CAST={
  shot(o,r,on){const p=G.p;aimPoint(600);const a0=p.face,tri=on('multi'),boom=o.boom||on('burst'),thru=(o.pierce||0)+(on('pierce')?4:0),R=on('burst')?(o.boom||0)+60:o.boom||0,m=o.mult(r)*(tri?0.55:1),col=ELEM_COL[arcElem(G.sk)],sk=G.sk;
    for(const off of tri?[-0.22,0,0.22]:[0]){let first=true;
      const onFirst=(x,y,skip)=>{if(!first)return;first=false;if(on('ground'))patch(x,y,3,o.mult(r)*0.15);
        if(on('split'))for(let k=0;k<6;k++){const b=k*TAU/6;G.proj.push({sk,x,y,vx:Math.cos(b)*480,vy:Math.sin(b)*480,r:4,col,life:0.4,from:'p',mult:m*0.25,pierce:2,hits:new Set(skip?[skip]:[])});}};
      shoot(along(a0+off),o.spd||700,o.rad||6,col,{mult:m,weapon:true,home:on('seek'),pierce:(G.stats.pierce||0)+thru,explode:boom&&!thru?R:0,onhit:e=>{if(!e)return;if(boom&&thru){aoe(e.x,e.y,R,m*0.5,{splashed:true});fxExplosion(e.x,e.y,R,col);}onFirst(e.x,e.y,e);}}); // a shot that goes through bursts at every hit
      if(boom&&!thru){const q=G.proj[G.proj.length-1];q.boom={col};q.onboom=(x,y)=>onFirst(x,y);}}
    p.face=a0;},
  cone(o,r,on){const p=G.p;aimPoint(o.R+30);const a=p.face,ring=on('ring'),wide=on('wide'),R=o.R*(wide?1.3:1)*(ring?0.85:1),half=ring?Math.PI:o.half*(wide?1.4:1),x=p.x,y=p.y,m=o.mult(r),col=ELEM_COL[arcElem(G.sk)];
    const swing=mm=>{for(const e of G.enemies){if(e.dead||e.hidden||Math.hypot(e.x-x,e.y-y)>R+e.r||!ring&&angDiff(Math.atan2(e.y-y,e.x-x),a)>half)continue;hitEnemy(e,mm*(on('hunt')&&e.hp<e.maxHp*0.35?1.5:1),Object.assign({weapon:true},on('push')?{kb:140,stun:0.4}:{}));}
      G.fx.push({type:'arc',x,y,a,r:R-12,half,lw:20,dir:1,t:0,max:0.28,col});for(let k=0;k<18;k++){const b=a+rand(-half,half),d=rand(30,R);burst(x+Math.cos(b)*d,y+Math.sin(b)*d,1,col,90);}};
    swing(m);if(on('echo'))later(0.4,()=>swing(m*0.6));
    if(on('ground'))for(let k=0,n=ring?6:3;k<n;k++){const b=ring?k*TAU/n:a+(k-1)*half*0.7,gx=x+Math.cos(b)*R*0.65,gy=y+Math.sin(b)*R*0.65;if(!blockedAt(gx,gy,10))patch(gx,gy,3,m*0.15);}},
  strike(o,r,on){const t=aimPoint(440),R=o.R*(on('wide')?1.5:1),m=o.mult(r),col=ELEM_COL[arcElem(G.sk)],btn=G.btn,p=G.p,wait=o.delay||0.25;
    const hit=(x,y,mm)=>{G.fx.push({type:'ring',x,y,r0:12,r1:R,t:0,max:0.35,col});burst(x,y,22,col,240);G.shake=Math.max(G.shake,6);
      for(const e of G.enemies){if(e.dead||e.hidden||Math.hypot(e.x-x,e.y-y)>=R+e.r)continue;hitEnemy(e,mm,on('stun')?{stun:1}:o.freeze?{freeze:o.freeze}:{});if(e.dead&&on('refund')&&btn!=null)p.cd[btn]=Math.max(0,p.cd[btn]-1);}};
    const x=t.x,y=t.y;G.fx.push({type:'tele',x,y,r:R,t:0,max:wait,col,own:1});later(wait,()=>{hit(x,y,m);if(on('ground'))patch(x,y,3,m*0.12,R*0.7);});
    if(on('echo'))later(wait+0.35,()=>hit(x,y,m*0.7));if(on('rain'))for(let k=0;k<3;k++){const b=rand(0,TAU),sx=x+Math.cos(b)*110,sy=y+Math.sin(b)*110;later(wait+0.15+k*0.13,()=>hit(sx,sy,m*0.4));}},
  nova(o,r,on){const p=G.p,R=o.R*(on('wide')?1.4:1),x=p.x,y=p.y,m=o.mult(r),col=ELEM_COL[arcElem(G.sk)],st=on('stun')?1:o.stun||0;
    const pulse=mm=>{aoe(x,y,R,mm,st?{stun:st}:{});arcRing(x,y,R+5,col);burst(x,y,28,col,240);G.shake=Math.max(G.shake,5);};
    if(on('pull'))pullTo(x,y,R+90,120);pulse(m);if(on('echo'))later(0.7,()=>pulse(m*0.6));
    if(on('ground'))for(let k=0;k<5;k++){const b=k*TAU/5,gx=x+Math.cos(b)*R*0.6,gy=y+Math.sin(b)*R*0.6;if(!blockedAt(gx,gy,10))patch(gx,gy,3,m*0.15);}
    if(on('guard')){p.barrier=Math.max(p.barrier||0,G.stats.life*0.15);p.barrierT=Math.max(p.barrierT||0,3);}},
  zone(o,r,on){const a=aimPoint(420),follow=on('follow'),R=o.R*(on('wide')?1.4:1),m=o.mult(r),col=ELEM_COL[arcElem(G.sk)];let x=a.x,y=a.y,tick=0.2,sm=0.7;
    arcZone(o.dur+(on('long')?2.5:0),(z,p,dt)=>{if(follow){x=p.x;y=p.y;}tick-=dt;sm-=dt;
      for(let k=0;k<2;k++){const b=rand(0,TAU),d=Math.sqrt(Math.random())*R;part(x+Math.cos(b)*d,y+Math.sin(b)*d-25,fr(-20,20),90,0.3,col,3);}
      if(tick<=0){tick=0.5;for(const e of G.enemies){if(e.dead||e.hidden||Math.hypot(e.x-x,e.y-y)>=R+e.r)continue;if(on('slow')){e.hexSlow=0.35;e.hexSlowT=G.time+0.7;}hitEnemy(e,m,{});}G.fx.push({type:'ring',x,y,r0:R-14,r1:R,t:0,max:0.45,col});}
      if(on('smite')&&sm<=0){sm=0.9;const inside=G.enemies.filter(e=>!e.dead&&!e.hidden&&Math.hypot(e.x-x,e.y-y)<R);if(inside.length){const e=pick(inside);fxExplosion(e.x,e.y,45,col);hitEnemy(e,m*3,{});}}
      if(z.t<=0&&on('end')){aoe(x,y,R+20,m*5,{});fxExplosion(x,y,R+20,col);G.shake=Math.max(G.shake,7);}});},
  totem(o,r,on){const t=aimPoint(260),twin=on('twin'),m=o.mult(r)*(twin?0.65:1),T=o.dur+(on('long')?2.5:0),every=0.5*(on('fast')?0.67:1),orbit=on('orbit');
    for(const k of twin?[-1,1]:[0])placeOrb(r,{x:t.x+55*k,y:t.y,vx:0,vy:0,t:T,every,n:2,m,nova:on('end'),pull:on('pull'),orbit:orbit?(k+1)*Math.PI/2:null});
    arcRing(t.x,t.y,60,ELEM_COL[arcElem(G.sk)]);},
  det(o,r,on){const D=DETONATE[o.of],m=o.mult(r),col=ELEM_COL[arcElem(G.sk)];
    detonate({m,R:75*(on('wide')?1.6:1),cost:o.cost,none:D.none,col,has:D.has,left:D.left,clear:e=>{if(!on('keep'))D.clear(e);},
      spread:on('spread')?(v,mm)=>D.give(v,rollDmg(mm).d):null,at:on('pool')?(x,y)=>patch(x,y,3,m*0.12):null,
      done:n=>{if(on('res'))gainRes(8*n);if(on('heal'))healPlayer(G.stats.life*0.03*n);}});}};
// A new skill. o: shape numbers; drop: the shape change it doesn't get; conv: [element, name] taking that slot
function shaped(cls,id,name,icon,shape,o,drop,conv,convs,changes){
  const code=Object.keys(TREE_SHAPES[shape]).filter(k=>k!==drop),list=code.map(k=>{const [n,t]=k==='burst'&&o.boom?['Big Blast','A much wider explosion']:TREE_SHAPES[shape][k];return ARC_C(`${cls[0]}${id}_${k}`,n,t);});
  if(conv)list.push(convCh(convs,cls,id,conv[0],conv[1]));
  changes[id]=[list.slice(0,2),list.slice(2,4),list.slice(4)];
  SKILLS[cls][id]={name,icon,cd:o.cd,cost:o.cost,sfx:o.sfx,mult:o.mult,desc:r=>o.text(pct(o.mult(r)))+(o.cost?` Costs ${o.cost} ${CLASSES[cls].res}.`:''),
    cast(r){const sid=id;CAST[shape](o,r,c=>hasMod(`${cls[0]}${sid}_${c}`));}};}
const M=(a,b)=>r=>wmul(a,b,r);

// ---------- Warden: Core, Blood, Fire, Storm ----------
{
  const cls='warden',conv={},ch={};
  SKILLS.warden=SKILLS.warden.concat(SKILL_ALTS.warden); // ids 5-9: Rending Strike, Charge, Blade Fan, Battle Banner, Seismic Wave
  // old skills: [their old changes], the fourth change, the two elements of tier III
  const old=(id,mods,extra,a,b)=>{ch[id]=[[mods[0],mods[1]],[mods[2],extra],[convCh(conv,cls,id,a[0],a[1]),convCh(conv,cls,id,b[0],b[1])]];};
  const m0=i=>SKILL_MODS.warden[i],m1=i=>ALT_MODS.warden[i];
  old(0,m0(0),hitCh(cls,0,'leech','Lifedrinker'),['fire','Flaming Blade'],['light','Storm Blade']);
  old(1,m0(1),hitCh(cls,1,'open','Meteoric Leap'),['fire','Burning Leap'],['blood','Crimson Leap']);
  old(2,m0(2),hitCh(cls,2,'surge','Frenzy Spin'),['fire','Fire Whirl'],['light','Static Whirl']);
  old(3,m0(3),ARC_C('wcBlast','Shockwave Roar','The roar also deals damage around you'),['fire','Roar of Embers'],['light','Storm Shout']);
  old(4,m0(4),hitCh(cls,4,'finish','Landslide'),['light','Thunderquake'],['blood','Blood Quake']);
  old(5,m1(0),hitCh(cls,5,'leech','Sanguine Thrust'),['fire','Searing Thrust'],['light','Shocking Thrust']);
  old(6,m1(1),hitCh(cls,6,'daze','Skullcrusher'),['fire','Blazing Charge'],['blood','Goring Charge']);
  old(7,m1(2),hitCh(cls,7,'surge','Blade Harvest'),['fire','Ember Blades'],['light','Spark Blades']);
  old(8,m1(3),ARC_C('banSlam','Standard of War','Planting it slams everything nearby'),['fire','Burning Standard'],['light','Storm Standard']);
  old(9,m1(4),hitCh(cls,9,'open','Upheaval'),['light','Storm Wave'],['blood','Red Tide']);
  // War Cry and Battle Banner: their element changes (or the new effect) make them strike too
  const strikes=id=>{const c=G.char;return arcElem(id)!=='phys'||id===3&&hasMod('wcBlast')||id===8&&hasMod('banSlam');};
  const cry=SKILLS.warden[3].cast,banner=SKILLS.warden[8].cast;
  SKILLS.warden[3]=Object.assign({},SKILLS.warden[3],{cast(r){cry(r);if(strikes(3)){const p=G.p,m=wmul(1.2,0.15,r)*(hasMod('wcBlast')&&arcElem(3)!=='phys'?1.5:1),col=ELEM_COL[arcElem(3)];aoe(p.x,p.y,200,m,{});arcRing(p.x,p.y,205,col);burst(p.x,p.y,24,col,240);}}});
  SKILLS.warden[8]=Object.assign({},SKILLS.warden[8],{cast(r){banner(r);if(!strikes(8))return;const B=G.banner,x=B.x,y=B.y,m=wmul(0.4,0.05,r),col=ELEM_COL[arcElem(8)];
    if(hasMod('banSlam')){aoe(x,y,150,wmul(1.5,0.18,r),{stun:0.5});arcRing(x,y,155,col);G.shake=Math.max(G.shake,7);}
    if(arcElem(8)!=='phys'){let tick=1;arcZone(B.t,(z,p,dt)=>{tick-=dt;if(G.banner!==B){z.t=0;return;}if(tick<=0){tick=1;aoe(x,y,BANNER_R,m,{quiet:true});arcRing(x,y,BANNER_R,col);}});}}});
  const dmg=t=>d=>t.replace('#',d);
  shaped(cls,10,'Blood Nova','🩸','nova',{cd:6,cost:25,sfx:'slam',R:150,mult:M(1.6,0.2),text:dmg('A burst of blood around you for # damage that makes enemies Bleed.')},'stun',['fire','Boiling Nova'],conv,ch);
  shaped(cls,11,'Hemorrhage','💔','det',{cd:4,cost:25,sfx:'stab',of:'blood',mult:M(1.5,0.19),text:dmg('Burst every Bleeding enemy near you for # damage plus 1.5x the bleed it had left. Make them Bleed first.')},null,null,conv,ch);
  shaped(cls,12,'Searing Slash','🗡️','cone',{cd:3,cost:15,sfx:'swing',R:125,half:0.9,mult:M(1.5,0.18),text:dmg('A burning slash in front of you for # damage.')},'hunt',['blood','Red Slash'],conv,ch);
  shaped(cls,13,'Molten Hammer','🔨','shot',{cd:4,cost:25,sfx:'fireball',spd:520,rad:12,boom:70,mult:M(2.2,0.28),text:dmg('Hurl a molten hammer that explodes for # damage.')},'burst',['light','Thunder Hammer'],conv,ch);
  shaped(cls,14,'Eruption','♨️','strike',{cd:7,cost:35,sfx:'meteor',R:100,delay:0.5,mult:M(2.6,0.32),text:dmg('The ground erupts under your target for # damage.')},'refund',['blood','Blood Geyser'],conv,ch);
  shaped(cls,15,'Thunder Spear','🔱','shot',{cd:3,cost:20,sfx:'chain',spd:820,rad:7,pierce:3,mult:M(1.8,0.22),text:dmg('Throw a spear of lightning through your enemies for # damage.')},'pierce',['fire','Sunspear'],conv,ch);
  shaped(cls,16,'Thunderclap','👏','nova',{cd:7,cost:25,sfx:'slam',R:140,stun:0.5,mult:M(1.3,0.16),text:dmg('A clap of thunder for # damage that briefly Stuns.')},'ground',['fire','Fireclap'],conv,ch);
  shaped(cls,17,'Storm Totem','🗼','totem',{cd:12,cost:35,sfx:'chain',dur:5,mult:M(0.5,0.065),text:dmg('Plant a totem for 5s that strikes 2 enemies near it twice a second for # damage.')},'orbit',['fire','Flame Totem'],conv,ch);
  const elem=['phys','light','blood','phys','fire','blood','light','blood','phys','fire','blood','blood','fire','fire','fire','light','light','light'];
  addTree(cls,{br:{core:{name:'Core',icon:'🛡️',col:'#d8d0c0',ids:[0,3,8]},blood:{name:'Blood',icon:'🩸',col:'#e04848',ids:[5,2,10,7,11]},
    fire:{name:'Fire',icon:'🔥',col:'#ff8a2a',ids:[12,13,9,4,14]},light:{name:'Storm',icon:'⚡',col:'#ffe24a',ids:[15,1,16,6,17]}},
    elem,conv,ch,basic:[0,5],coreReq:{0:[1,0],3:[6,0],8:[14,0]}});
}

// ---------- Ranger: Core, Fire, Frost, Poison ----------
{
  const cls='ranger',conv={},ch={};
  SKILLS.ranger=SKILLS.ranger.concat(SKILL_ALTS.ranger); // ids 5-9: Piercing Shot, Vault, Fire Trap, Hawk, Explosive Arrow
  const old=(id,mods,extra,a,b)=>{ch[id]=[[mods[0],mods[1]],[mods[2],extra],[convCh(conv,cls,id,a[0],a[1]),convCh(conv,cls,id,b[0],b[1])].concat(a[2]?[convCh(conv,cls,id,a[2][0],a[2][1])]:[])];};
  const m0=i=>SKILL_MODS.ranger[i],m1=i=>ALT_MODS.ranger[i];
  old(0,m0(0),hitCh(cls,0,'leech','Hunter\'s Meal'),['fire','Flaming Arrows',['pois','Venom Tips']],['cold','Frost Tips']);
  old(1,m0(1),hitCh(cls,1,'open','Opening Volley'),['fire','Fire Volley',['pois','Venom Volley']],['cold','Frost Volley']);
  old(2,m0(2),hitCh(cls,2,'daze','Concussive Trap'),['cold','Frost Jaws'],['pois','Venom Jaws']);
  old(3,m0(3),hitCh(cls,3,'bleed','Rending Fangs'),['cold','Winter Wolf'],['pois','Plague Wolf']);
  old(4,m0(4),hitCh(cls,4,'finish','Mercy Rain'),['fire','Burning Rain',['pois','Venom Rain']],['cold','Sleet']);
  old(5,m1(0),hitCh(cls,5,'finish','Heartpiercer'),['cold','Frost Lance'],['pois','Venom Lance']);
  old(6,m1(1),hitCh(cls,6,'surge','Nimble'),['fire','Burning Caltrops'],['pois','Poisoned Caltrops']);
  old(7,m1(2),hitCh(cls,7,'daze','Blast Trap'),['cold','Frost Trap'],['pois','Gas Trap']);
  old(8,m1(3),hitCh(cls,8,'leech','Blood Bond'),['fire','Phoenix'],['cold','Snow Owl']);
  old(9,m1(4),hitCh(cls,9,'open','Ambush Shot'),['cold','Ice Bomb'],['pois','Plague Bomb']);
  const dmg=t=>d=>t.replace('#',d);
  // Fire
  shaped(cls,10,'Flame Arrow','☄️','shot',{cd:1,cost:10,sfx:'twang',spd:760,mult:M(1.5,0.18),text:dmg('A burning arrow for # weapon damage.')},'ground',['pois','Foul Flame'],conv,ch);
  shaped(cls,11,'Cinder Volley','🎇','cone',{cd:4,cost:20,sfx:'twang',R:210,half:0.55,mult:M(1.4,0.17),text:dmg('A volley of cinders in front of you for # weapon damage.')},'hunt',['cold','Ash and Frost'],conv,ch);
  shaped(cls,12,'Kindled Burst','💥','det',{cd:4,cost:25,sfx:'meteor',of:'fire',mult:M(1.5,0.19),text:dmg('Burst every burning enemy near you for # damage plus 1.5x the burn it had left. Set them on fire first.')},null,null,conv,ch);
  // Frost
  shaped(cls,13,'Frost Arrow','🧊','shot',{cd:1,cost:10,sfx:'twang',spd:760,mult:M(1.4,0.17),text:dmg('An arrow of ice for # weapon damage.')},'ground',['pois','Rotting Ice'],conv,ch);
  shaped(cls,14,'Frost Fan','🪭','cone',{cd:4,cost:20,sfx:'nova',R:210,half:0.6,mult:M(1.3,0.16),text:dmg('A fan of freezing arrows for # weapon damage.')},'hunt',['fire','Thaw Fan'],conv,ch);
  shaped(cls,15,'Freezing Snare','🕸️','strike',{cd:5,cost:22,sfx:'swing',R:90,delay:0.6,freeze:1.2,mult:M(2,0.25),text:dmg('A snare snaps shut on your target for # damage and Freezes.')},'rain',['pois','Venom Snare'],conv,ch);
  shaped(cls,16,'Hail Storm','🌨️','zone',{cd:9,cost:40,sfx:'nova',R:130,dur:4,mult:M(0.45,0.055),text:dmg('Hail pounds an area for 4s for # weapon damage twice a second.')},'slow',['fire','Ember Storm'],conv,ch);
  shaped(cls,17,'Winter Ward','❄️','nova',{cd:8,cost:25,sfx:'nova',R:140,mult:M(1.1,0.14),text:dmg('A ring of frost around you for # damage.')},'ground',['pois','Sickly Ward'],conv,ch);
  // Poison
  shaped(cls,18,'Venom Arrow','🐍','shot',{cd:1,cost:10,sfx:'twang',spd:760,mult:M(1.35,0.17),text:dmg('A dripping arrow for # weapon damage.')},'seek',['fire','Searing Venom'],conv,ch);
  shaped(cls,19,'Noxious Burst','🫧','nova',{cd:7,cost:25,sfx:'nova',R:140,mult:M(1.2,0.15),text:dmg('A cloud bursts around you for # damage.')},'guard',['cold','Chill Fumes'],conv,ch);
  shaped(cls,20,'Spore Rain','🍄','zone',{cd:9,cost:40,sfx:'swing',R:130,dur:5,mult:M(0.38,0.047),text:dmg('Spores fall on an area for 5s for # weapon damage twice a second.')},'smite',['cold','Snow Spores'],conv,ch);
  shaped(cls,21,'Viper Fan','🌿','cone',{cd:4,cost:20,sfx:'twang',R:200,half:0.65,mult:M(1.25,0.155),text:dmg('A fan of venom for # weapon damage.')},'push',['cold','Frostbite Fan'],conv,ch);
  shaped(cls,22,'Toxin Burst','🩻','det',{cd:4,cost:25,sfx:'meteor',of:'pois',mult:M(1.5,0.19),text:dmg('Burst every Poisoned enemy near you for # damage plus 1.5x the poison it had left. Poison them first.')},null,null,conv,ch);
  const elem=['phys','phys','phys','phys','phys','phys','phys','fire','phys','fire','fire','fire','fire','cold','cold','cold','cold','cold','pois','pois','pois','pois','pois'];
  addTree(cls,{br:{core:{name:'Core',icon:'🏹',col:'#d8d0c0',ids:[0,1,2,5,6,3,4,8]},fire:{name:'Fire',icon:'🔥',col:'#ff8a2a',ids:[10,7,11,9,12]},
    cold:{name:'Frost',icon:'❄️',col:'#9fe4ff',ids:[13,14,15,17,16]},pois:{name:'Poison',icon:'☠️',col:'#8ae05a',ids:[18,21,19,20,22]}},
    elem,conv,ch,basic:[0,5],coreReq:{0:[1,0],1:[2,0],2:[4,0],5:[6,0],6:[8,0],3:[10,0],4:[14,0],8:[18,0]}});
}
