// The Warden's and Ranger's skills 5-9 (v1.0.111 "second skills"; in the skill tree since v1.0.183, classtrees.js
// puts them after SKILLS[cls] 0-4), their changes, and the moving parts of several skills.
const SKILL_ALTS={
  warden:[ // v1.0.112
    {id:'rend',name:'Rending Strike',icon:'🗡️',cd:0.75,cost:0,elem:'phys',bleed:true,sfx:'stab',mult:r=>1.6+0.14*(r-1),
      desc:r=>`A heavy thrust at one enemy for ${pct(1.6+0.14*(r-1))} weapon damage that always makes it Bleed. Slower than Cleave; made for bosses. Each hit generates 10 Fury.`,
      cast(r){const p=G.p,s=G.stats,t=nearest(p.x,p.y,170);if(t)p.face=Math.atan2(t.y-p.y,t.x-p.x);let hand='mh';if(s.oh){p.hand=p.hand==='mh'?'oh':'mh';hand=p.hand;}
        const h=hand==='oh'?s.oh:s.mh,w=h?WEAPONS[h.wt]||FIST:FIST,reach=w.reach*1.15,m=1.6+0.14*(r-1),deep=hasMod('rendDeep')?1.5:1;let best=null,bd=1e9;
        const inFront=(e,R,arc)=>{const d=dist(e,p);return d<R+e.r&&angDiff(Math.atan2(e.y-p.y,e.x-p.x),p.face)<arc?d:-1;};
        for(const e of G.enemies){if(e.dead||e.hidden)continue;const d=inFront(e,reach,0.6);if(d>=0&&d<bd){bd=d;best=e;}}
        if(best){let mm=m;if(hasMod('rendSunder')){const n=best.sunUntil>G.time?best.sunN||0:0;mm*=1+0.08*n;best.sunN=Math.min(5,n+1);best.sunUntil=G.time+4;} // Sunder
          hitEnemy(best,mm,{kb:40,hand,weapon:true,bleed:true,bleedX:deep});gainRes(10);G.shake=Math.max(G.shake,3);
          if(hasMod('rendSweep')){let n=0;for(const e of G.enemies){if(n>=2||e===best||e.dead||e.hidden)continue;if(inFront(e,reach*1.7,0.4)>=0){hitEnemy(e,m*0.5,{kb:30,hand,weapon:true,bleed:true,bleedX:deep});n++;}}}} // Sweeping Thrust
        G.fx.push({type:'arc',x:p.x,y:p.y,a:p.face,r:reach*(hasMod('rendSweep')?1.6:1)-6,half:0.22,lw:8,dir:-1,t:0,max:0.16,col:'#ffb0a0'});startAtk('thrust',hand,0);}},
    {id:'charge',name:'Charge',icon:'🐂',cd:6,cost:20,elem:'phys',sfx:'dodge',
      desc:r=>`Dash forward through enemies for ${pct(1.2+0.15*(r-1))} damage, knocking them aside and Stunning them for ${(1+0.05*(r-1)).toFixed(2)}s. Costs 20 Fury.`,
      cast(r){const p=G.p,a=aimPoint(320);p.charge={a:p.face,t:0,dur:hasMod('chargeFar')?0.48:0.3,mult:1.2+0.15*(r-1),stun:1+0.05*(r-1),hit:[],sk:G.sk};}},
    {id:'bladefan',name:'Blade Fan',icon:'🪃',cd:5,cost:25,elem:'phys',sfx:'swing',
      desc:r=>`Throw 5 spinning blades in a wide cone, each for ${pct(0.8+0.1*(r-1))} weapon damage, piercing 2 enemies. A ranged attack for the Warden. Costs 25 Fury.`,
      cast(r){const p=G.p,t=aimPoint(360),a0=p.face,more=hasMod('fanMore'),far=hasMod('fanPierce'),n=more?4:2,gap=more?0.17:0.3;
        for(let k=-n;k<=n;k++){const a=a0+k*gap;shoot({x:p.x+Math.cos(a)*100,y:p.y+Math.sin(a)*100},560,7,'#d8d0c0',{mult:(0.8+0.1*(r-1))*(more?0.75:1),weapon:true,pierce:far?5:2});}
        for(const b of G.proj.slice(-(2*n+1))){b.life=far?0.95:0.65;if(hasMod('fanBleed'))b.bleed=true;}p.face=a0;startAtk('swing','mh',2);}}, // Blade Storm, Razor Edge, Serrated
    {id:'banner',name:'Battle Banner',icon:'🚩',cd:18,cost:20,elem:'phys',sfx:'warcry',
      desc:r=>`Plant a banner for ${8+Math.floor((r-1)/2)}s: while you stand near it you deal ${pct(0.25+0.03*(r-1))} more damage and regenerate 2% of your Life a second. Costs 20 Fury.`,
      cast(r){const p=G.p,amt=(0.25+0.03*(r-1))*(hasMod('banWar')?2:hasMod('banHeal')?0.5:1);
        G.banner={x:p.x,y:p.y,t:8+Math.floor((r-1)/2),amt,regen:hasMod('banWar')?0:hasMod('banHeal')?0.05:0.02,fx:0};G.fx.push({type:'ring',x:p.x,y:p.y,r0:10,r1:BANNER_R,t:0,max:0.5,col:'#ffcc55'});burst(p.x,p.y,20,'#ffcc55',160);}},
    {id:'seismic',name:'Seismic Wave',icon:'〰️',cd:10,cost:40,elem:'phys',sfx:'slam',
      desc:r=>`Six quakes roll forward in a line, each hitting for ${pct(1.8+0.2*(r-1))} damage and Stunning for 0.5s. Costs 40 Fury.`,
      cast(r){const p=G.p,t=aimPoint(400),a0=p.face,x0=p.x,y0=p.y,twin=hasMod('seisWide'),m=(1.8+0.2*(r-1))*(twin?0.7:1),sk=G.sk,N=hasMod('seisLong')?10:6,magma=hasMod('seisMagma');
        for(const a of twin?[a0-0.35,a0+0.35]:[a0])for(let k=0;k<N;k++){const x=x0+Math.cos(a)*(55+k*62),y=y0+Math.sin(a)*(55+k*62);if(blockedAt(x,y,10))break;G.fx.push({type:'tele',x,y,r:70,t:0,max:0.2+k*0.12,col:'#ff9a4a',own:1});
          G.delayed.push({sk,t:0.2+k*0.12,fn:()=>{aoe(x,y,70,m,{stun:0.5});fxCracks(x,y,70);burst(x,y,10,'#c8763a',200);G.shake=Math.max(G.shake,6);
            if(magma)G.hazards.push({sk,x,y,r:55,t:3,tick:0.25,mult:0.3+0.04*(r-1)});}});}}}], // Twin Waves, Long Wave, Magma Wake
  ranger:[ // v1.0.129 (moving parts in ranger.js)
    {id:'pierce',name:'Piercing Shot',icon:'➹',cd:0.9,cost:0,elem:'phys',sfx:'twang',
      desc:r=>`A heavy, fast arrow that passes through every enemy in a line for ${pct(1.8+0.16*(r-1))} weapon damage. Each hit restores 2 Focus. Slower than Arrow Shot.`,
      cast(r){const p=G.p,a=aimPoint(700),twin=hasMod('psTwin'),m=(1.8+0.16*(r-1))*(twin?0.65:1),bl=hasMod('psBleed'),mount=hasMod('psMount'); /* Twin Shot, Serrated Shot, Mounting Power */
        for(const k of twin?[-1,1]:[0]){const b=Math.atan2(a.y-p.y,a.x-p.x),ox=-Math.sin(b)*10*k,oy=Math.cos(b)*10*k;let q;
          shoot({x:a.x+ox,y:a.y+oy},1000,5,'#f0e6d0',{mult:m,weapon:true,pierce:99,bleed:bl,onhit:()=>{gainRes(2);if(mount&&q)q.mult=Math.min(m*1.75,q.mult*1.15);},arrow:true});q=G.proj[G.proj.length-1];q.heavy=true;}
        startAtk('bow','mh',0);}},
    {id:'vault',name:'Vault',icon:'🤸',cd:5,cost:15,sfx:'dodge',
      desc:r=>`Flip backwards out of danger (nothing can hit you in the air), leaving caltrops that slow enemies by 50% and hit them for ${pct(0.35+0.04*(r-1))} damage twice a second for ${CALTROP_T}s. Costs 15 Focus.`,
      cast(r){vault(r);}},
    {id:'firetrap',name:'Fire Trap',icon:'🔥',cd:6,cost:25,elem:'fire',sfx:'swing',
      desc:r=>`Throw a trap that springs when an enemy steps close: a fire burst for ${pct(2+0.22*(r-1))} damage (it can Ignite), then burning ground for ${FTRAP_T}s that deals ${pct(0.5+0.055*(r-1))} twice a second. Shares the limit of ${TRAP_MAX} traps. Costs 25 Focus.`,
      cast(r){const a=aimPoint(220),p=G.p;let x=a.x,y=a.y;const d=Math.hypot(x-p.x,y-p.y);if(d>220){x=p.x+(x-p.x)/d*220;y=p.y+(y-p.y)/d*220;}if(blockedAt(x,y,10)){x=p.x;y=p.y;}
        placeTrap(x,y,2+0.22*(r-1),0,G.sk,0.5+0.055*(r-1));}},
    {id:'hawk',name:'Hawk',icon:'🦅',cd:12,cost:30,sfx:'screech',
      desc:r=>`A hawk circles you for ${HAWK_T}s and dives at enemies near you for ${pct(0.7+0.07*(r-1))} weapon damage (faster with Attack Speed), Marking them: Marked enemies take ${Math.round((0.15+0.01*(r-1))*100)}% more damage for ${MARK_T}s. It replaces your wolf. Costs 30 Focus.`,
      cast(r){callHawk(r);}},
    {id:'explosive',name:'Explosive Arrow',icon:'💣',cd:8,cost:40,elem:'fire',sfx:'twang',
      desc:r=>`An arrow that sticks in the first enemy it hits and explodes ${BOMB_T}s later for ${pct(4+0.45*(r-1))} weapon damage around it (it can Ignite). Costs 40 Focus.`,
      cast(r){const a=aimPoint(600),sk=G.sk,m=(4+0.45*(r-1))*(hasMod('exPayload')?1.25:1);shoot(a,700,5,'#ff9a3a',{mult:0.3,weapon:true,arrow:true,onhit:e=>{if(e)stickBomb(e,m,sk);}});G.proj[G.proj.length-1].fire=true;startAtk('bow','mh',0);}}]};
// Changes of skills 5-9 (v1.0.114): 3 each.
// v1.0.114 balance (per button, against the first skill): Ice Shards 45% a shard, Seismic Wave 180% a quake, Firewall
// 60% a tick, Black Hole collapse 300%.
const ALT_MODS={
  warden:[
    [{k:'rendDeep',name:'Deep Wounds',t:'Its Bleed deals 50% more damage'},
     {k:'rendSunder',name:'Sunder',t:'Each hit on the same enemy deals 8% more than the last, up to 5 times (resets after 4s)'},
     {k:'rendSweep',name:'Sweeping Thrust',t:'Also hits up to 2 more enemies behind the first for half damage'}],
    [{k:'chargeQuake',name:'Trample',t:'Ends with a quake around you for 125% of its damage'},
     {k:'chargeFar',name:'Long Charge',t:'Dash 60% farther'},
     {k:'chargeGuard',name:'Bull\'s Hide',t:'Take 40% less damage for 3s after charging'}],
    [{k:'fanMore',name:'Blade Storm',t:'9 blades instead of 5, each 25% weaker'},
     {k:'fanPierce',name:'Razor Edge',t:'Blades pierce 5 enemies and fly 50% farther'},
     {k:'fanBleed',name:'Serrated',t:'Blades always make enemies Bleed'}],
    [{k:'banWar',name:'War Banner',t:'Twice the damage bonus, but no Life regeneration'},
     {k:'banHeal',name:'Healing Banner',t:'5% Life a second instead of 2%, but half the damage bonus'},
     {k:'banFury',name:'Rally Point',t:'Near it you gain 8 Fury a second and take 20% less damage'}],
    [{k:'seisWide',name:'Twin Waves',t:'Two lines in a V, each 30% weaker'},
     {k:'seisLong',name:'Long Wave',t:'10 quakes instead of 6'},
     {k:'seisMagma',name:'Magma Wake',t:'Each quake leaves burning ground for 3s'}]],
  ranger:[ // v1.0.130
    [{k:'psTwin',name:'Twin Shot',t:'Two heavy arrows side by side, 65% damage each'},
     {k:'psBleed',name:'Serrated Shot',t:'Always makes enemies Bleed'},
     {k:'psMount',name:'Mounting Power',t:'Each enemy it passes through makes it 15% stronger for the next, up to +75%'}],
    [{k:'vtFar',name:'Long Vault',t:'Flip 50% farther'},
     {k:'vtShot',name:'Parting Shot',t:'When you land, loose a fan of 5 arrows at the nearest enemy, 50% damage each'},
     {k:'vtField',name:'Spiked Field',t:'Caltrops last twice as long, cover 50% more and hit 50% harder'}],
    [{k:'ftWild',name:'Wildfire',t:'The burning ground covers 50% more and lasts 6s'},
     {k:'ftSear',name:'Searing Trap',t:'Fire Trap and its burning ground always Ignite'},
     {k:'ftQuick',name:'Quick Fuse',t:'Arms at once and the cooldown is halved, but 25% less damage'}],
    [{k:'hkTalon',name:'Razor Talons',t:'Dives hit 40% harder and make enemies Bleed'},
     {k:'hkSwift',name:'Swift Wings',t:'Dives twice as often'},
     {k:'hkPrey',name:"Hunter's Mark",t:'The Mark is 50% stronger and lasts twice as long'}],
    [{k:'exQuick',name:'Short Fuse',t:'Explodes after 0.4s instead of 1.2s'},
     {k:'exCluster',name:'Cluster Bomb',t:'The blast scatters 3 small bombs that explode for 40% damage each'},
     {k:'exPayload',name:'Payload',t:'50% wider blast and 25% more damage, but the cooldown is 3s longer'}]]};
// A hit from skill id (for uniques and rules made for it)
const firstSk=id=>G.sk===id;
const skillAt=(c,b)=>(c.bar&&SKILLS[c.cls][c.bar[b]])||NO_SKILL; // b: the button
const skName=(cls,id)=>SKILLS[cls][id].name;
// ---------- Warden: the moving parts ----------
// Charge (game.js update, instead of walking): fast dash, each enemy touched is hit once.
function chargeTick(p,dt){const C=p.charge;C.t+=dt;moveEnt(p,Math.cos(C.a)*1050*dt,Math.sin(C.a)*1050*dt);p.face=C.a;
  if(fr(0,1)<0.8)part(p.x+fr(-8,8),p.y+p.r*0.6,-Math.cos(C.a)*80,-20,0.35,'#c8b090',3);
  G.sk=C.sk;for(const e of G.enemies){if(e.dead||e.hidden||C.hit.includes(e))continue;if(dist(e,p)<p.r+e.r+12){C.hit.push(e);hitEnemy(e,C.mult,{kb:90,stun:C.stun});}}
  if(C.t>=C.dur){p.charge=null;G.shake=Math.max(G.shake,5);G.fx.push({type:'ring',x:p.x,y:p.y,r0:8,r1:60,t:0,max:0.25,col:'#ffcc88'});
    if(hasMod('chargeQuake')){aoe(p.x,p.y,110,C.mult*1.25,{stun:0.5});fxCracks(p.x,p.y,110);G.shake=Math.max(G.shake,9);} // Trample
    if(hasMod('chargeGuard'))p.chargeGuardT=3;} // Bull's Hide (skillmods.js modTakenMul)
  G.sk=null;}
// Battle Banner: G.banner {x, y, t, amt, regen}; p.bannerOn = its damage bonus while you are near (game.js rollDmg).
const BANNER_R=180;
function bannerTick(p,dt){if(p.chargeGuardT>0)p.chargeGuardT-=dt;const B=G.banner;p.bannerOn=0;if(!B)return;B.t-=dt;if(B.t<=0||G.inTown){G.banner=null;return;}
  if(Math.hypot(p.x-B.x,p.y-B.y)<BANNER_R&&!p.dead){p.bannerOn=B.amt;if(B.regen)healPlayer(G.stats.life*B.regen*dt,true);if(hasMod('banFury'))gainRes(8*dt);}
  B.fx-=dt;if(B.fx<=0){B.fx=1;G.fx.push({type:'ring',x:B.x,y:B.y,r0:BANNER_R-20,r1:BANNER_R,t:0,max:0.6,col:p.bannerOn?'#ffcc55':'#a08040'});}
  if(fr(0,1)<dt*10)part(B.x+fr(-4,4),B.y-fr(10,40),0,-30,0.5,'#ffcc55',2);}
// ---------- Arcanist: the moving parts (G.skz, ticked in game.js update, cleared with the area) ----------
const HOLE_R=230;
function skzTick(p,dt){if(!G.skz||!G.skz.length)return;
  for(const z of G.skz){z.t-=dt;G.sk=z.sk;
    if(z.k==='fn')z.fn(z,p,dt); // arctree.js
    else if(z.k==='orb'){if(z.orbit!=null){z.orbit+=2.6*dt;z.x=p.x+Math.cos(z.orbit)*95;z.y=p.y+Math.sin(z.orbit)*95;}else{z.x+=z.vx*dt;z.y+=z.vy*dt;if(blockedAt(z.x,z.y,8)){z.vx=0;z.vy=0;}}
      if(z.pull)pullTo(z.x,z.y,150,70*dt);
      if(fr(0,1)<0.9)part(z.x+fr(-6,6),z.y+fr(-6,6),fr(-30,30),fr(-30,30),0.25,'#a0d0ff',4);
      z.zap-=dt;if(z.zap<=0){z.zap=z.every||1/3;const hit=new Set();for(let k=0;k<(z.n||3);k++){const e=nearest(z.x,z.y,150,hit);if(!e)break;hit.add(e);hitEnemy(e,z.m,{});G.fx.push({type:'bolt',pts:[{x:z.x,y:z.y},{x:e.x,y:e.y}],t:0,max:0.15});}}
      if(z.t<=0&&z.nova){aoe(z.x,z.y,140,z.m*3,{});fxExplosion(z.x,z.y,140,'#9fd8ff');}}
    else if(z.k==='hole'){const R=z.R||HOLE_R;pullTo(z.x,z.y,R,140*dt);z.tick-=dt;if(fr(0,1)<0.8)part(z.x+fr(-90,90),z.y+fr(-90,90),0,0,0.3,'#a06aff',3);
      if(z.tick<=0&&z.t>0){z.tick=0.5;const n=aoe(z.x,z.y,110,z.m,{quiet:true});if(z.mana)gainRes(2*n);if(z.storm)zapNear(z.x,z.y,R,3,z.m*0.7,'light');}
      if(z.t<=0){aoe(z.x,z.y,150,z.end,z.frost?{freeze:1.5,el:'cold'}:{});fxExplosion(z.x,z.y,150,z.frost?'#9fe4ff':'#a06aff');G.shake=Math.max(G.shake,10);if(z.fire)G.hazards.push({sk:z.sk,x:z.x,y:z.y,r:120,t:3,tick:0,mult:z.fm,el:'fire'});}}
    else if(typeof RZ!=='undefined'&&RZ[z.k])RZ[z.k](z,p,dt); // ranger.js: Spike Trap, Fire Trap, Rain of Arrows, caltrops, Explosive Arrow
    G.sk=null;}
  G.skz=G.skz.filter(z=>z.t>0);}
// Pull enemies toward a point (heavy ones and bosses less), like uniques.js pullIn.
function pullTo(x,y,r,step){for(const e of G.enemies){if(e.dead||e.hidden)continue;const d=Math.hypot(e.x-x,e.y-y);if(d>r||d<12)continue;
  const k=e.type==='boss'||e.zb?0.2:ETYPES[e.type].heavy?0.5:1,m=Math.min(step*k,d-10),a=Math.atan2(y-e.y,x-e.x);moveEnt(e,Math.cos(a)*m,Math.sin(a)*m);}}
