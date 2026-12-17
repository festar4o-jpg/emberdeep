'use strict';
// v1.0.143-147: painted monsters (2.5D step 4). Pre-rendered monsters from the free ARPG Flare (CC-BY-SA 3.0,
// art/mon/CREDITS.txt), built into art/mon/ by tools/hero-art/build-mon.js (which Flare monster plays which, and how
// it is recoloured: tools/hero-art/monsters.js). Every act's monsters and bosses (the Vine Lasher and the hawk are our own: tools/hero-art/build-own.js). With the angled camera only; Settings › Monsters: Painted or Drawn.
// A monster stands, runs, winds up and strikes (or shoots or casts), flinches when hit and falls when it dies,
// following what the game already does (e.wind, e.flash, movement): gameplay never changes. Its sheets load the first
// time one is seen (the service worker keeps them, sw.js ART); until then it is drawn as before.
const MA={idx:null,want:false,img:{}};
const MA_BASE='art/mon/';
const maOn=()=>SETTINGS.mons!=='drawn'&&typeof Image!=='undefined'&&typeof fetch==='function';
function maLoadIndex(){if(MA.want)return;MA.want=true;fetch(MA_BASE+'mon.json').then(r=>r.ok?r.json():null).then(j=>{if(j&&j.mons)MA.idx=j;}).catch(()=>{MA.want=false;});}
// Which painted monster an enemy is, or null: the Act 1 boss, and the monster types that have art (zone bosses and
// champions of those types too); act bosses by act (boss0 = Act 1). Pinnacle bosses keep their own looks.
function maKey(e){if(e.art)return MA.idx.mons[e.art]?e.art:null; /* a pet wearing a monster's body */if(e.type==='boss'){const k='boss'+e.kind;return typeof e.kind==='number'&&!e.zb&&!e.ab&&MA.idx.mons[k]?k:null;}const t=ETYPES[e.type]&&ETYPES[e.type].art||e.type;return MA.idx.mons[t]?t:null;} // act bosses: boss0..boss4
function maSheet(key,s){const n=key+(s?'-'+s:'');let im=MA.img[n];if(!im){im=MA.img[n]=new Image();im.decoding='async';im.src=MA_BASE+n+'.webp'+(MA.idx&&MA.idx.mons[key]&&MA.idx.mons[key].v?'?v='+MA.idx.mons[key].v:'');} /* ?v: sw.js keeps each version */return im.complete&&im.naturalWidth?im:null;}
// v1.0.207: one frame of a sheet, drawn from its own small copy. Drawing straight from the big sheets made a phone
// stutter in crowds. The copies least recently drawn are dropped beyond MA_CUT_PX pixels (4 bytes each).
const MA_CUT=new Map(),MA_CUT_PX=16e6;let maCutPx=0;
let MA_HUE=0; /* act6.js: a recoloured body, baked into the cached copy */
function maDraw(key,fr,x,y,w,h){const k=key+'|'+MA_HUE+'|'+fr[6]+'|'+fr[0]+'|'+fr[1];let f=MA_CUT.get(k);
  if(f)MA_CUT.delete(k);else{const c=mkCanvas(fr[2],fr[3]),cx=c.getContext('2d');if(MA_HUE)cx.filter=`hue-rotate(${MA_HUE}deg)`;cx.drawImage(maSheet(key,fr[6]),fr[0],fr[1],fr[2],fr[3],0,0,fr[2],fr[3]);f={c,px:fr[2]*fr[3]};maCutPx+=f.px;}
  MA_CUT.set(k,f); /* newest last */
  while(maCutPx>MA_CUT_PX){const [old,o]=MA_CUT.entries().next().value;MA_CUT.delete(old);maCutPx-=o.px;o.c.width=o.c.height=0;}
  ctx.drawImage(f.c,0,0,fr[2],fr[3],x,y,w,h);}
// The painted monster for e when all its sheets are in, else null (and the loading starts).
function maReady(e){if(!maOn())return null;maLoadIndex();if(!MA.idx)return null;const key=maKey(e);if(!key)return null;
  const M=MA.idx.mons[key];let ok=true;for(let s=0;s<M.sheets;s++)if(!maSheet(key,s))ok=false;return ok?key:null;}
// Its size: the art's own scale, grown with the monster (elites and champions are bigger).
// MA_SIZE: all painted monsters a touch smaller than built (v1.0.144: they felt too big for the dungeons).
const MA_SIZE=0.85;
function maScale(e,M){const T=ETYPES[e.type];return M.draw*MA_SIZE*(T&&T.r?e.r/T.r:1);}
const maDir=a=>((Math.round(a/(Math.PI/4))+4)%8+8)%8;
const maAng=d=>(d-4)*Math.PI/4; // the angle in the middle of art facing d (the art counts from the west)
// v1.0.190: how a painted figure is shown moving; drawing only, o.face and the game stay as they are. Sets o._run (legs
// going), o._ph (place in the stride, by distance covered) and o._d (which of the 8 facings). The speed is smoothed, so
// monsters shoving each other in a pack don't twitch; the figure turns through the facings in between (at once when it
// attacks: snap) and keeps one until clearly past its edge. travel: it looks where it is walking, not at aim.
const GAIT_TURN=14,GAIT_EDGE=Math.PI/8+0.12;
const angWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function gait(o,aim,stride,snap,travel){const t=G.time;
  if(o._gt==null||t<o._gt){o._gt=t;o._gx=o.x;o._gy=o.y;o._vx=o._vy=o._ph=0;o._still=1;o._va=aim;o._d=maDir(aim);}
  const dt=Math.min(0.1,t-o._gt);
  if(dt>0){let dx=o.x-o._gx,dy=o.y-o._gy;if(Math.hypot(dx,dy)>60)dx=dy=0; /* a blink or teleport is not a step */
    const k=Math.min(1,dt/0.08),mv=Math.hypot(dx,dy);o._vx+=(dx/dt-o._vx)*k;o._vy+=(dy/dt-o._vy)*k;
    o._still=mv>0.05?0:o._still+dt;o._ph=(o._ph+mv/stride)%1;o._gt=t;o._gx=o.x;o._gy=o.y;}
  o._run=o._still<0.08&&Math.hypot(o._vx,o._vy)>14;
  const to=travel&&o._run&&!snap?Math.atan2(o._vy,o._vx):aim,turn=GAIT_TURN*dt;
  o._va=snap?to:o._va+clamp(angWrap(to-o._va),-turn,turn);
  if(snap||Math.abs(angWrap(o._va-maAng(o._d)))>GAIT_EDGE)o._d=maDir(o._va);}
// The animation and frame for what the monster is doing now.
function maPose(e,M){const t=G.time,A=M.a,strike=A.swing?'swing':A.shoot?'shoot':'cast';
  // a wind-up (e.wind) plays the first half of the attack and the blow the second; a shot without one (eShoot marks
  // e._lunge) plays all of it. Boss spells (a wind-up with a ground mark) cast instead of swinging.
  const can=!!A[strike]; /* the thief and the nest have no attack picture */
  if(can&&e.wind>0&&!(e._mw>0)){e._mw0=e.wind;e._man=e.type==='boss'&&e.tele&&A.cast?'cast':strike;}
  if(!(e.wind>0)&&e._mw>0)e._mstr=t;e._mw=e.wind||0;
  const half=n=>Math.max(1,Math.floor(n/2)),an=e._man||strike;
  const sw=(t-(e._mstr??-9))/0.3,sh=(t-(e._lunge??-9))/0.35,hitting=e.wind>0||sw>=0&&sw<1||sh>=0&&sh<1;
  gait(e,e.face,M.top*maScale(e,M)*1.6,hitting,!(e.stun>0||e.frozen>0)); /* the stride grows with its drawn size, so feet don't slide */
  if(can&&e.wind>0){const n=A[an].n,u=1-e.wind/(e._mw0||e.wind);return [an,Math.min(half(n)-1,Math.floor(u*half(n)))];}
  if(can&&sw>=0&&sw<1){const n=A[an].n;return [an,Math.min(n-1,half(n)+Math.floor(sw*(n-half(n))))];}
  if(can&&sh>=0&&sh<1){const n=A[strike].n;return [strike,Math.min(n-1,Math.floor(sh*n))];}
  if(e._mhid){e._mhid=0;e._memerge=t;} // render.js: it was under the sand until now
  const em=(t-(e._memerge??-9))/0.6;if(em>=0&&em<1&&A.spawn)return ['spawn',Math.min(A.spawn.n-1,Math.floor(em*A.spawn.n))]; // bursting up out of the sand
  if(e.flash>0&&A.hit)return ['hit',e.flash>0.05?0:Math.min(1,A.hit.n-1)];
  if(e.stun>0||e.frozen>0)return ['stance',0];
  if(e._run&&A.run)return ['run',Math.floor(e._ph*A.run.n)%A.run.n];
  const a=A.stance,n=a.n,k=Math.floor((t+(e.seed||0))*1000/a.ms*n)%(2*n-2);return ['stance',k<n?k:2*n-2-k];}
// v1.0.190: a hit jolts the painted figure away from the blow, farther and with a squash when heavy; it springs back.
// Drawing only: the monster does not move. Bosses and heavy monsters barely give. A weak hit never cuts a heavy one short.
const RECOIL_T=0.18;
function recoil(e,a,heavy){const solid=e.type==='boss'||ETYPES[e.type]&&ETYPES[e.type].heavy;
  if(!heavy&&e._rk&&e._rk.heavy&&G.time-e._rk.t<RECOIL_T)return;
  e._rk={t:G.time,a,heavy,d:(heavy?11:5)*(solid?0.35:1),sq:heavy?(solid?0.04:0.1):0};}
// How far the jolt shows now: [x, y, squash] on screen, in the upright frame.
function recoilNow(e){const R=e._rk;if(!R)return [0,0,0];const u=(G.time-R.t)/RECOIL_T;if(!(u>=0&&u<1))return [0,0,0];
  const k=(1-u)*(1-u);return [Math.cos(R.a)*R.d*k,Math.sin(R.a)*R.d*k*TILT,R.sq*k];}
// Draws e (feet at e.x, e.y inside the upright frame) and returns the screen y of its head, or false to draw it as before.
function drawMonArt(e,T){const key=maReady(e);if(!key)return false;const M=MA.idx.mons[key];
  const [an,fi]=maPose(e,M);if(e.type==='nest')e._d=6; /* a grave doesn't turn */
  const fr=M.a[an].f[e._d??maDir(e.face)][fi];if(!fr)return false;
  let k=maScale(e,M);if(e.introT>0){const u=1-e.introT/2.4;k*=0.55+0.45*Math.min(1,u*1.6);ctx.globalAlpha=Math.min(1,u*2);} // a boss rising for its entrance
  const [jx,jy,sq]=recoilNow(e),kx=k*(1+sq),ky=k*(1-sq);
  const img=maSheet(key,fr[6]),id=key+'-'+fr[6],x=e.x+jx-fr[4]*kx,y=e.y+jy-fr[5]*ky,w=fr[2]*kx,h=fr[3]*ky;
  if(M.alpha)ctx.globalAlpha*=M.alpha; // ghosts are see-through
  MA_HUE=ETYPES[e.type]&&ETYPES[e.type].hue||0;maDraw(key,fr,x,y,w,h);MA_HUE=0;ctx.globalAlpha=1;
  const glow=(col,a)=>{ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a;const c=artVariant(img,id,fr,'glow',col);ctx.drawImage(c,0,0,c.width,c.height,x,y,w,h);ctx.restore();};
  if(e.flash>0)glow('#fff8f0',Math.min(1,e.flash/0.1)*0.7); // a brief white hit flash
  else if(e.wind>0&&Math.floor(G.time*20)%2===0)glow('#ff4a1e',0.45); // winding up: flickers red
  if(e.frozen>0)glow('#8fd0ff',0.35);
  if(e.type==='boss'&&e.phase)glow(`rgb(${BOSS_LIGHT[e.kind||0]})`,0.12+Math.sin(G.time*6)*0.06);
  return e.y-M.top*k;}
// Death: the monster's own fall, then it lies there and fades (sprites.js drawCorpses).
function monArtCorpse(e){const key=maReady(e);if(!key)return null;const M=MA.idx.mons[key];
  return {type:'corpse',art:key,x:e.x,y:e.y,d:e._d??maDir(e.face),k:maScale(e,M),t:0,max:e.type==='boss'?5:3,boss:e.type==='boss'};}
function drawArtCorpse(f){const M=MA.idx&&MA.idx.mons[f.art];if(!M||!M.a.die)return;const a=M.a.die,fi=Math.min(a.n-1,Math.floor(f.t*1000/a.ms*a.n)),fr=a.f[f.d][fi];if(!fr)return;
  const img=maSheet(f.art,fr[6]);if(!img)return;upr(f.x,f.y);ctx.globalAlpha=Math.min(1,(f.max-f.t)/1.2)*(M.alpha||1);
  maDraw(f.art,fr,f.x-fr[4]*f.k,f.y-fr[5]*f.k,fr[2]*f.k,fr[3]*f.k);ctx.globalAlpha=1;ctx.restore();}
// v1.0.152: a painted town NPC (npc_trader: the Merchant, npc_smith: the Blacksmith) standing at its feet (x, y,
// inside the upright frame), breathing, turned toward ang; false while its pictures load (drawn as before).
function drawNpcArt(key,x,y,ang){if(TILT===1||!maOn())return false;maLoadIndex();const M=MA.idx&&MA.idx.mons[key];if(!M)return false;
  for(let s=0;s<M.sheets;s++)if(!maSheet(key,s))return false;
  const a=M.a.stance,n=a.n,k=n>1?Math.floor(G.time*1000/a.ms*n)%(2*n-2):0,fr=a.f[maDir(ang)][k<n?k:2*n-2-k];if(!fr)return false;
  const s=M.draw;maDraw(key,fr,x-fr[4]*s,y-fr[5]*s,fr[2]*s,fr[3]*s);return true;}
// v1.0.153: the Ranger's painted wolf ("Wolf monsters animated" by Danimal, Micket and Poss, CC-BY-SA; art/mon/CREDITS.txt):
// the grey wolf, the black one as a Pack's second wolf, the big Alpha. It stands, runs, bites (ranger.js resets
// w.bite to WOLF_BITE as each bite lands) and flinches when hurt. False while its pictures load (drawn as before).
// The Ranger's hawk: beating its wings, swept back in a dive, its shadow on the ground below. False while loading.
const HAWK_SIZE=0.72;
function drawHawkArt(h){if(!maOn())return false;maLoadIndex();const M=MA.idx&&MA.idx.mons.pet_hawk;if(!M||!maSheet('pet_hawk',0))return false;
  const an=h.dive?'dive':'fly',a=M.a[an],fr=a.f[maDir(h.face)][Math.floor(h.walk*1000/a.ms*a.n)%a.n],s=M.draw*HAWK_SIZE;if(!fr)return false;
  softShadow(h.x,h.y+26,9,3.5,0.7);maDraw('pet_hawk',fr,h.x-fr[4]*s,h.y-fr[5]*s,fr[2]*s,fr[3]*s);return true;}
function drawPetArt(w){if(!maOn())return false;maLoadIndex();if(!MA.idx)return false;
  const wolves=(G.pets||[]).filter(q=>q.kind==='wolf'),key=w.big?'pet_alpha':wolves.indexOf(w)===1?'pet_black':'pet_wolf',M=MA.idx.mons[key];if(!M)return false;
  for(let s=0;s<M.sheets;s++)if(!maSheet(key,s))return false;const A=M.a,t=G.time;
  if((w.bite||0)>(w._mb||0)+0.01)w._mbt=t;w._mb=w.bite||0; // a new bite
  let an='stance',fi;const bu=(t-(w._mbt??-9))/0.4;gait(w,w.face,M.top*M.draw*2.2,bu>=0&&bu<1,true);
  if(bu>=0&&bu<1){an='swing';fi=Math.min(A.swing.n-1,Math.floor(bu*A.swing.n));}
  else if(w.hurt>0&&A.hit){an='hit';fi=w.hurt>0.07?0:Math.min(1,A.hit.n-1);}
  else if(w._run){an='run';fi=Math.floor(w._ph*A.run.n)%A.run.n;}
  else{const a=A.stance,n=a.n,k=Math.floor((t+w.x*0.01)*1000/a.ms*n)%(2*n-2);fi=k<n?k:2*n-2-k;}
  const fr=A[an].f[w._d][fi];if(!fr)return false;const s=M.draw;
  maDraw(key,fr,w.x-fr[4]*s,w.y-fr[5]*s,fr[2]*s,fr[3]*s);return true;}
