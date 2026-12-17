'use strict';
// Map events (v1.0.263+): what rolls in an Atlas map and the hooks the events share. One file per event (ev-*.js)
// registers itself in EVENTS. An event is a G.feats entry (kind:'ev', ev:key) holding plain data only, so portal.js
// keeps it as it is; evAttach puts its functions back after a reload. What was rolled and what is finished lives in
// c.mapRun.ev, so a map that is built again (the app closed without a portal) never pays twice.
// Hooks (marked "events.js" there): zones.js, portal.js, encounters.js, game.js, sigils.js, render.js.
const EVENTS={},EV_TWO=0.25;
const evRun=()=>{const r=G.char&&G.char.mapRun;return r&&r.node!=null&&r.trial==null&&!r.rift&&!r.pinnacle?r:null;};
const evOn=()=>G.zone==='map'&&!G.inTown?evRun():null;
function evAttach(f){const E=EVENTS[f.ev];Object.defineProperty(f,'label',{configurable:true,enumerable:true,get:()=>E.label(f),set(){}});
  f.use=E.use;f.zdraw=E.draw;return f;}
function evFeat(k,q,part){return evAttach(Object.assign({kind:'ev',ev:k,x:q.x,y:q.y,r:26,done:false},EVENTS[k].make(q,part)));}
// portal.js unpackFeats: also the blood altar and the essence crystal, which used to come back as dead chests.
function evUnpack(f){if(f.kind==='ev'&&EVENTS[f.ev])evAttach(f);
  else if(f.kind==='altar'){Object.defineProperty(f,'label',{configurable:true,enumerable:true,get:()=>f.sure?'Tap again to accept':'Blood altar: '+CURS[f.om].name,set(){}});f.use=useAltar;f.zdraw=drawAltar;}
  else if(f.kind==='crystal'){f.use=breakCrystal;f.zdraw=drawCrystal;f.e.act=null;}}
// zones.js genZone: take() gives a free spot away from the entrance, or null.
function evPlace(take){const r=evRun();if(!r)return;
  if(!r.ev){r.ev={};for(const k of shuffle(Object.keys(EVENTS)).slice(0,Math.random()<EV_TWO?2:1))r.ev[k]={done:false};}
  for(const k in r.ev){const E=EVENTS[k];if(!E||r.ev[k].done)continue;
    for(let i=0,n=E.count?E.count():1;i<n;i++){const q=take();if(!q)break;G.feats.push(evFeat(k,q,i));}}}
function evFinish(k){const c=G.char,r=c.mapRun;if(r&&r.ev&&r.ev[k]){if(r.ev[k].done)return false;r.ev[k].done=true;evBonus(k);} /* lootworth.js */
  const A=atlasOf(c),n=A.ev||(A.ev={});n[k]=(n[k]||0)+1;recipeSync();saveChar();return true;}
function evTick(dt){digUI();const r=evOn();if(!r||!G.p||G.p.dead)return;
  for(const k in r.ev||{}){const E=EVENTS[k];if(E&&E.mapTick)E.mapTick(r);}
  for(const f of G.feats)if(f.kind==='ev'){const E=EVENTS[f.ev];if(E.tick)E.tick(f,dt);}
  for(const e of G.enemies)if(e.evb&&!e.dead&&e.aggro)EVENTS[e.evb].bossTick(e,dt);}
// game.js killEnemy, before anything returns.
function evKill(e){if(!evOn())return;
  if(e.evb){const f=G.feats.find(x=>x.kind==='ev'&&x.ev===e.evb);EVENTS[e.evb].bossDown(f,e);return;}
  if(e.summoned||e.noLoot||e.type==='thief')return;
  {const E=e.evk&&G.char.mapRun.ev&&G.char.mapRun.ev[e.evk];if(E)E.kills=(E.kills||0)+1;}
  for(const f of G.feats)if(f.kind==='ev'){const E=EVENTS[f.ev];if(E.kill)E.kill(f,e);}}
// A free spot for a monster between r0 and r1 from (x,y).
function evSpot(x,y,r0,r1,rad){for(let k=0;k<24;k++){const a=rand(0,TAU),d=rand(r0,r1),qx=x+Math.cos(a)*d,qy=y+Math.sin(a)*d;if(!blockedAt(qx,qy,rad)&&G.terrain[tileIdx(qx,qy)]===0)return {x:qx,y:qy};}return {x,y};}
// A pack of the event's monsters around (x,y), already after you.
function evPack(k,x,y,r0,r1,elite,n){const d=G.depth,affs=elite?rollAffixes(d):null,out=[];
  let types=rollPack(d,elite);if(n)types=types.slice(0,n);
  types.forEach((type,m)=>{const q=evSpot(x,y,r0,r1,ETYPES[type].r),e=makeEnemy(type,q.x,q.y,d,elite&&m<2,'ev-'+k,affs);e.aggro=true;e.spawnT=0.6;e.evk=k;G.enemies.push(e);out.push(e);});
  return out;}
// The event's boss: a bigger elite of the area's kind with its own name, colour ring and attack (E.bossTick).
function evBoss(k,x,y,name,hp){const d=G.depth,type=rollPack(d,true)[0],q=evSpot(x,y,60,160,30),e=makeEnemy(type,q.x,q.y,d,true,'ev-'+k,rollAffixes(d));
  e.hp=e.maxHp=e.maxHp*hp;e.dmg*=1.3;e.r*=1.6;e.xp*=8;e.name=name;e.evb=k;e.aggro=true;e.spawnT=1;G.enemies.push(e);
  playSfx('warn');toast(name,'');G.shake=Math.max(G.shake,12);burst(q.x,q.y,40,EVENTS[k].col,260);
  G.fx.push({type:'ring',x:q.x,y:q.y,r0:10,r1:220,t:0,max:0.7,col:EVENTS[k].col});return e;}
function evText(s,x,y,col,sz){ctx.font=(sz||12)+'px Georgia';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000';ctx.strokeText(s,x,y);ctx.fillStyle=col;ctx.fillText(s,x,y);}
// render.js, on the floor under everything that stands.
function evDrawFloor(onScreen){if(!evOn())return;ctx.save();
  for(const f of G.feats)if(f.kind==='ev'){const E=EVENTS[f.ev];if(E.floor)E.floor(f,onScreen);}
  for(const e of G.enemies)if(e.evb&&!e.dead&&onScreen(e.x,e.y,e.r+40)){ctx.strokeStyle=EVENTS[e.evb].col;ctx.lineWidth=3;
    for(let k=0;k<3;k++){ctx.globalAlpha=0.7-k*0.2;ctx.beginPath();ctx.arc(e.x,e.y,e.r+10+k*9,G.time*(1.5+k)+k,G.time*(1.5+k)+k+4.4);ctx.stroke();}}
  ctx.restore();ctx.globalAlpha=1;}
function evHud(){if(!evOn())return '';let s='';for(const f of G.feats)if(f.kind==='ev'){const E=EVENTS[f.ev],t=E.hud&&E.hud(f);if(t)s+=t+'  ';}return s;}
