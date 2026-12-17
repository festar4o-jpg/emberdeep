'use strict';
// Spirit (PoE2 style): skill gems that are switched on and keep running, each reserving part of the hero's Spirit.
// c.spi: the ids switched on, oldest first. When there isn't room for all of them (a weapon set with less Spirit),
// the ones switched on last wait. What needs how much: SPIRIT_SKILLS in gemdefs.js.
const spiritDef=(c,id)=>SPIRIT_SKILLS[gemKeyAt(c,id)]||null;
const spiritMax=(c,s=G.stats)=>SPIRIT_BASE+SPIRIT_PER_BOSS*bossBits(c)+Math.round(s.spirit||0);
function spiritActive(c,s=G.stats){const out=[];let left=spiritMax(c,s);
  for(const id of c.spi||[]){const D=spiritDef(c,id);if(D&&c.skills[id]>0&&D.cost<=left){left-=D.cost;out.push(id);}}return out;}
const spiritUsed=(c,s=G.stats)=>spiritActive(c,s).reduce((a,id)=>a+spiritDef(c,id).cost,0);
// Switches id on or off. Returns '' when done, or why it can't be switched on.
function spiritToggle(c,id){const D=spiritDef(c,id);if(!D||!(c.skills[id]>0))return 'Not a Spirit skill';
  const on=c.spi||(c.spi=[]);if(on.includes(id)){c.spi=on.filter(x=>x!==id);return '';}
  const rest=on.filter(x=>gemKeyAt(c,x)!==D.not),used=rest.filter(x=>spiritActive(c).includes(x)).reduce((a,x)=>a+spiritDef(c,x).cost,0),free=spiritMax(c)-used;
  if(D.cost>free)return `Not enough Spirit: needs ${D.cost}, you have ${free} free`;
  c.spi=rest.concat(id);return '';}
function spiritStop(c,id){const k=gemKeyAt(c,id),p=G.p;
  if(k==='battle_banner'){G.banner=null;if(p)p.bannerOn=0;}
  else if(k==='hawk'||k==='call_of_the_wild'){const kind=k==='hawk'?'hawk':'wolf';G.pets=(G.pets||[]).filter(q=>q.kind!==kind);}
  else if(k==='ice_barrier'&&p){p.barrier=0;p.barrierT=0;}
  else if(k==='bone_colossus'||k==='skeleton_warband')G.pets=(G.pets||[]).filter(q=>q.tag!==k);
  if(G.skz)G.skz=G.skz.filter(z=>z.sk!==id);}
let SPI={c:null,on:[],wait:{}};
// Every frame outside town (game.js update): keeps what is on running, and stops what no longer is.
function spiritTick(dt){const c=G.char,p=G.p;if(!c||!p)return;
  if(SPI.c!==c)SPI={c,on:[],wait:{}};
  const on=spiritActive(c);
  for(const id of SPI.on)if(!on.includes(id)){spiritStop(c,id);delete SPI.wait[id];}
  SPI.on=on;if(p.dead||G.inTown)return;
  for(const id of on){const k=gemKeyAt(c,id),D=spiritDef(c,id);let up;if(D.herald)continue; /* curses.js: they act on kills */
    if(k==='battle_banner'){up=G.banner&&G.banner.t>0.5;if(up){G.banner.x=p.x;G.banner.y=p.y;}}
    else if(k==='hawk'){const h=(G.pets||[]).find(q=>q.kind==='hawk');up=!!h;if(h)h.t=HAWK_T;}
    else if(k==='call_of_the_wild')up=(G.pets||[]).some(q=>q.kind==='wolf');
    else if(k==='bone_colossus'||k==='skeleton_warband')up=(G.pets||[]).some(q=>q.tag===k);
    else{const z=(G.skz||[]).find(z=>z.sk===id&&z.k==='fn'&&z.t>0);up=!!z;
      if(z&&k==='ice_barrier'&&p.barrier>0){z.t=Math.max(z.t,1);p.barrierT=Math.max(p.barrierT||0,1);}}
    if(up){SPI.wait[id]=D.wait||0;continue;}
    if((SPI.wait[id]||0)>0){SPI.wait[id]-=dt;continue;}
    const was=G.sk;G.sk=id;try{supCast(id,skDef(c,id),rk(id));}finally{G.sk=was;}}}
