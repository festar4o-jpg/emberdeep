'use strict';
// Class skills, casting and attack animation timing.
// ---------- skills ----------
function nearest(x,y,maxD,exclude){let best=null,bd=maxD;for(const e of G.enemies){if(e.dead||e.hidden||(exclude&&exclude.has(e)))continue;const d=Math.hypot(e.x-x,e.y-y)-e.r;if(d<bd){bd=d;best=e;}}return best;}
function aimPoint(range){const p=G.p;const e=nearest(p.x,p.y,range);if(e){p.face=Math.atan2(e.y-p.y,e.x-p.x);return {x:e.x,y:e.y,e};}return {x:p.x+Math.cos(p.face)*range*0.6,y:p.y+Math.sin(p.face)*range*0.6,e:null};}
function aoe(x,y,r,mult,opts){if(!opts||!opts.haz)r*=supArea(G.sk)*(1+(G.stats.area||0)/100);let n=0;for(const e of G.enemies){if(e.dead||e.hidden)continue;if(Math.hypot(e.x-x,e.y-y)<r+e.r){hitEnemy(e,mult,opts);n++;}}return n;}
function gainRes(v){G.p.res=Math.min(G.stats.res,G.p.res+v);}

// Arcane Bolt look per weapon type: [speed, radius, colour].
const BOLT={none:[600,6.5,'#c48bff'],wand:[600,5,'#c48bff'],scepter:[600,6.5,'#ff9a4a'],staff:[500,8.5,'#c48bff'],rod:[680,6,'#7fe0ff'],
  thornstaff:[500,8.5,'#8ae05a'],runewand:[600,5,'#7ff0ff'],demonstaff:[500,9,'#ff4a3a'],spellblade:[640,6,'#d8a0ff'],skullwand:[620,5.5,'#b070ff'],crystalstaff:[600,8,'#9fe4ff'],voidstaff:[520,9.5,'#a050ff']};
const SKILLS={
  warden:[
    {name:'Cleave',icon:'🪓',cd:0.59,cost:0, // v1.0.100: 15% slower (was 0.5)
      desc:r=>`Swing in a wide arc for ${pct(1+0.12*(r-1))} weapon damage. Each hit generates 7 Fury.`,
      cast(r){const p=G.p,s=G.stats;const t=nearest(p.x,p.y,170);if(t)p.face=Math.atan2(t.y-p.y,t.x-p.x);
        let hand='mh';if(s.oh){p.hand=p.hand==='mh'?'oh':'mh';hand=p.hand;}
        const h=hand==='oh'?s.oh:s.mh,w0=h?WEAPONS[h.wt]||FIST:FIST,big=w0.hands===2,wide=hasMod('widearc'); // skillmods.js: Wide Arc
        const w=wide?{...w0,reach:w0.reach*1.2,arc:Math.min(Math.PI,w0.arc*1.5)}:w0,m=(1+0.12*(r-1))*(wide?0.85:1);
        let n=0;for(const e of G.enemies){if(e.dead)continue;const d=dist(e,p);if(d<w.reach+e.r&&angDiff(Math.atan2(e.y-p.y,e.x-p.x),p.face)<w.arc){hitEnemy(e,m,{kb:big?95:60,hand,weapon:true});n++;}}
        if(n&&hasMod('momentum')){p.momN=Math.min(5,(p.momT>0?p.momN||0:0)+1);p.momT=3;}
        gainRes(Math.min(n,3)*7*(p.buffT>0&&hasMod('battlefury')?2:1));if(big&&n)G.shake=Math.max(G.shake,4);if(hasPw('shockwave')&&n)shockwave(p.face,1+0.12*(r-1));if(hasPw('cinderCleave'))cinderPatch(p.face,w.reach); // Tremorblade's shockwave only when Cleave hits something
        G.fx.push({type:'arc',x:p.x,y:p.y,a:p.face,r:w.reach-8,half:w.arc,lw:w.anim==='thrust'?7:big?16:w.anim==='stab'?5:10,dir:hand==='oh'?1:-1,t:0,max:big?0.3:w.anim==='stab'?0.12:0.18,col:big?'#ffd090':'#ffe0b0'});
        startAtk(w.anim,hand,0);}},
    {name:'Leap Slam',icon:'💥',cd:5,cost:25,
      desc:r=>`Leap at an enemy and smash the ground for ${pct(1.8+0.22*(r-1))} damage, stunning for 1s. Costs 25 Fury.`,
      cast(r){const p=G.p,far=hasMod('longleap')?1.5:1,a=aimPoint(270*far);let tx=a.x,ty=a.y;const dx=tx-p.x,dy=ty-p.y,L=Math.hypot(dx,dy),M=260*far;if(L>M){tx=p.x+dx/L*M;ty=p.y+dy/L*M;}
        for(let k=0;k<20&&blockedAt(tx,ty,p.r);k++){tx-=(tx-p.x)*0.15;ty-=(ty-p.y)*0.15;}
        p.leap={sx:p.x,sy:p.y,tx,ty,t:0,dur:far>1?0.46:0.38,mult:1.8+0.22*(r-1),sk:G.sk};}},
    {name:'Whirlwind',icon:'🌀',cd:7,cost:35,
      desc:r=>`Spin for ${(2+0.1*(r-1)).toFixed(1)}s, hitting everything nearby for ${pct(0.5+0.07*(r-1))} damage 4 times per second. Move faster while spinning.`,
      cast(r){const p=G.p;p.spin=(2+0.1*(r-1))*(hasPw('oathspin')?2:1);p.spinTick=0;p.spinSk=G.sk;p.spinMult=0.5+0.07*(r-1);}},
    {name:'War Cry',icon:'📯',cd:16,cost:0,
      desc:r=>`Roar: heal 20% Life, gain 30 Fury and +${pct(0.3+0.04*(r-1))} damage for 6s.`,
      cast(r){const p=G.p;p.buffT=6;p.buffAmt=0.3+0.04*(r-1);healPlayer(G.stats.life*(hasMod('rally')?0.4:0.2));gainRes(30);if(hasMod('rally'))p.rallyT=6;if(hasMod('terrify'))terrify(p);if(hasPw('warcryShield')){p.barrier=G.stats.life*0.25;p.barrierT=6;}G.fx.push({type:'ring',x:p.x,y:p.y,r0:10,r1:160,t:0,max:0.5,col:'#ffcc55'});
        for(const e of G.enemies)if(!e.dead&&dist(e,p)<200)e.stun=Math.max(e.stun,0.6);}},
    {name:'Earthshatter',icon:'🌋',cd:12,cost:50,
      desc:r=>`Split the earth around you for ${pct(3.2+0.4*(r-1))} damage and stun for 1.5s. Costs 50 Fury.`,
      cast(r){const p=G.p,m=3.2+0.4*(r-1);if(hasMod('fissure')){fissure(m);return;}G.fx.push({type:'tele',x:p.x,y:p.y,r:165,t:0,max:0.35,col:'#ff7a2a',own:1});
        G.delayed.push({sk:G.sk,t:0.35,fn:()=>{aoe(p.x,p.y,165,m,{stun:1.5});G.shake=14;G.hitStop=0.07;fxCracks(p.x,p.y,175);G.fx.push({type:'ring',x:p.x,y:p.y,r0:20,r1:175,t:0,max:0.4,col:'#ff7a2a'});burst(p.x,p.y,40,'#c8763a',260);
          shatterMods(p.x,p.y,165,m,r);}});}}
  ],
  arcanist:[], // arctree.js: the Arcanist's skill tree
  // v1.0.124: the Ranger. Arrow Shot works; the others come in the next steps (soon: shown, not learnable yet).
  ranger:[
    {name:'Arrow Shot',icon:'🏹',cd:0.5,cost:0,
      desc:r=>`Loose an arrow for ${pct(0.9+0.13*(r-1))} weapon damage. Each hit restores 3 Focus.`,
      cast(r){const p=G.p,a=aimPoint(600),m=0.9+0.13*(r-1),steady=hasMod('asSteady'),bl=hasMod('asBarbed'),pc=(G.stats.pierce||0)+(steady?2:0); // skillmods.js: Steady Aim, Barbed Arrows, Split Arrow
        shoot(a,760,4,'#e8dcc4',{mult:m,weapon:true,pierce:pc,onhit:e=>{gainRes(steady?6:3);ricochet(e,m);},arrow:true,bleed:bl}); // uniques.js: Thornspine Longbow
        if(hasMod('asSplit')){const a0=p.face;for(const k of [-1,1]){const b=a0+k*0.2;shoot({x:p.x+Math.cos(b)*100,y:p.y+Math.sin(b)*100},760,4,'#e8dcc4',{mult:m*0.5,weapon:true,pierce:pc,onhit:()=>gainRes(1),arrow:true,bleed:bl});}p.face=a0;}
        startAtk('bow','mh',0);}},
    // v1.0.125
    {name:'Multishot',icon:'🎯',cd:1.2,cost:15,
      desc:r=>`Loose a fan of 5 arrows, each for ${pct(0.65+0.08*(r-1))} weapon damage, piercing 1 enemy. Each hit restores 1 Focus. Costs 15 Focus.`,
      cast(r){const p=G.p,a=aimPoint(560),a0=p.face,vol=hasMod('msVolley'),foc=hasMod('msFocus'),N=vol?4:foc?1:2,gap=vol?0.11:foc?0.04:0.13,m=(0.65+0.08*(r-1))*(vol?0.8:foc?1.6:1),fb=hasMod('msReturn')?4:1; // skillmods.js: Volley, Focused Fire, Hunter's Return
        for(let k=-N;k<=N;k++){const b=a0+k*gap;shoot({x:p.x+Math.cos(b)*100,y:p.y+Math.sin(b)*100},740,4,'#e8dcc4',{mult:m,weapon:true,pierce:(G.stats.pierce||0)+1,onhit:()=>gainRes(fb),arrow:true});}p.face=a0;}},
    {name:'Spike Trap',icon:'🪤',cd:3,cost:20,
      desc:r=>`Throw a trap that arms in ${TRAP_ARM}s and springs when an enemy steps close: ${pct(2.4+0.37*(r-1))} damage around it and a ${(1.2+0.04*(r-1)).toFixed(1)}s Stun. Up to ${trapMax()} at once. Costs 20 Focus.`,
      cast(r){const a=aimPoint(220),p=G.p;let x=a.x,y=a.y;const d=Math.hypot(x-p.x,y-p.y);if(d>220){x=p.x+(x-p.x)/d*220;y=p.y+(y-p.y)/d*220;}if(blockedAt(x,y,10)){x=p.x;y=p.y;}
        const m=(2.4+0.37*(r-1))*(hasMod('trBarb')?1.2:1),st=1.2+0.04*(r-1); // skillmods.js: Lacerating Trap, Cluster Traps
        if(hasMod('trCluster')){for(let k=0;k<3;k++){const b=p.face+k*TAU/3;let tx=x+Math.cos(b)*45,ty=y+Math.sin(b)*45;if(blockedAt(tx,ty,10)){tx=x;ty=y;}placeTrap(tx,ty,m*0.5,st,G.sk);}}else placeTrap(x,y,m,st,G.sk);}},
    {name:'Call of the Wild',icon:'🐺',cd:10,cost:30,
      desc:r=>`Call a wolf to fight beside you. It bites for ${pct(0.8+0.1*(r-1))} weapon damage (faster with Attack Speed), has ${Math.round((0.4+0.03*(r-1))*100)}% of your Life and heals 2% a second. Calling it again heals it fully. Costs 30 Focus.`,
      cast(r){callWolf(r);}},
    {name:'Rain of Arrows',icon:'🌧️',cd:7,cost:40,
      desc:r=>`Arrows rain on an area for ${RAIN_T}s: ${RAIN_HITS} volleys, each hitting everything in it for ${pct(0.8+0.17*(r-1))} weapon damage. Costs 40 Focus.`,
      cast(r){const a=aimPoint(440);rainAt(a.x,a.y,0.8+0.17*(r-1),G.sk);}}
  ]
};
function rk(i){const c=G.char;return c.skills[i]>0?c.skills[i]+(G.stats.skill[i]||0):0;} // i: a skill id (= the button, except for the Arcanist)
const SPIN_REST=1.5,isWhirl=id=>isSk(id,'whirlwind');
// A spin ran out: Whirlwind waits at least SPIN_REST, whatever shortens its cooldown.
function spinEnd(p){p.spinRest=SPIN_REST;for(let i=0;i<5;i++)if(isWhirl(skillId(G.char,i))&&!(p.cd[i]>=SPIN_REST))p.cd[i]=p.cdMax[i]=SPIN_REST;}
function skillCd(i){const id=skillId(G.char,i);return id==null?1:arcCd(id);} // i: the button (arctree.js)
// Attack animation: style from the weapon archetype (swing, stab, heavy, flick, thrust); duration fits inside the attack interval.
const ATK_DUR={swing:0.24,stab:0.14,heavy:0.46,flick:0.2,thrust:0.28,bow:0.22};
function startAtk(style,hand,i){const p=G.p,s=G.stats;if(!style){const w=wOf(G.char.equip.mainhand)||FIST;style=w.anim;}
  const b=G.btn??i,id=skillId(G.char,b),dur=Math.min(ATK_DUR[style]||0.24,id!=null&&isBasic(G.char,id)?skillCd(b)*0.95:0.5);p.atk={style,hand:hand||'mh',t:0,dur};
  if(isSk(id,'cleave'))skillSfx('warden',0,style);} // sfx.js: the weapon's whoosh
function tryCast(i){
  const p=G.p;if(G.paused||!p||p.dead||playerFrozen())return; // ailments.js: no casting while frozen
  // v1.0.98: other skills can be used during Leap Slam (in the air) and Whirlwind; only Leap Slam waits for its own landing
  const id=skillId(G.char,i),r=id==null?0:rk(id);if(r<=0||p.cd[i]>0||p.leap&&(isSk(id,'leap_slam')||isSk(id,'charge')))return; // i: the button
  if(isWhirl(id)&&(p.spin>0||p.spinRest>0))return; // v1.0.211: no recast while spinning, nor for SPIN_REST after
  const sk=skillAt(G.char,i); // skillalts.js
  if(sk.soon)return; // v1.0.124: a skill that isn't ready yet
  if(!isBasic(G.char,id)){const N=skillNeed(id);if(N){sayNeed(N);return;}} // gemdefs.js: wrong weapon
  const lc=lifeCost(i); // Bloodleap Greaves: pay Life instead of Fury
  const cost=modCost(i,sk.cost); // skillmods.js: Rapid Fire
  if(lc?p.hp<=lc+1:p.res<cost){if(!lc&&G.char.cls==='ranger')hintRanger('focus');return;} // hints.js
  if(!swapFor(id))return; // weaponset.js: a skill tied to the other weapon set
  const full=p.res>=G.stats.res*0.98; /* traits.js: Mantle of Sorrows */
  if(lc){p.hp-=lc;floatText(p.x,p.y-p.r-8,'-'+lc,'#e04060',false);}else p.res-=cost;
  p.cd[i]=skillCd(i);p.cdMax[i]=p.cd[i];
  if(!isBasic(G.char,id)&&hasPw('ouroboros')&&Math.random()<0.3){p.cd[i]=0;floatText(p.x,p.y-p.r-24,'Free!','#ff9a3a',false);
    if(combo('Eye of the Storm'))for(let j=1;j<5;j++)if(j!==i&&p.cd[j]>0)p.cd[j]=Math.max(0,p.cd[j]-1);}
  if(isSk(id,'war_cry')&&hasPw('cryEcho')){const buff=()=>{if(!G.p.dead&&!G.p.buffAmt)G.p.buffAmt=0.3+0.04*(r-1);warEcho();};G.delayed.push({sk:id,t:CRY_ECHO,fn:buff});} /* uniques.js: Warlord's Visage */
  G.sk=id;G.btn=i;try{supCast(id,sk,r);}finally{G.sk=null;G.btn=null;}if(sk.sfx)playSfx(sk.sfx);else skillSfx(skOwner(G.char,id),skLocal(id));castMark(id);trRun('cast',id,sk,r,!isBasic(G.char,id),full); /* skillalts.js: a second skill's own sound */ // sfx.js; G.sk: hits from this cast count as this skill (+% skill damage)
  const wf=weaponFam();if(id>=100){const spell=gemTags(gemKeyAt(G.char,id)).includes('spell');if(spell||!isBasic(G.char,id))startAtk(spell?null:wf==='bow'?'bow':is2h(G.char.equip.mainhand)?'heavy':'swing','mh',i);}
  else if(kin(G.char.cls)==='arcanist')startAtk(null,'mh',i);else if(G.char.cls==='stormlancer')startAtk(wf==='bow'?'bow':'thrust','mh',i);else if(G.char.cls==='ashenmonk')startAtk(wf==='bow'?'bow':'swing','mh',i);else if(G.char.cls==='duskblade')startAtk(wf==='bow'?'bow':'stab','mh',i);else if(G.char.cls==='ranger'){if(!isBasic(G.char,id))startAtk(wf&&wf!=='bow'?null:'bow','mh',i);}else if(id===1||id===4||id>=10&&id!==17)startAtk(wf==='bow'?'bow':is2h(G.char.equip.mainhand)?'heavy':'swing','mh',i);
}
