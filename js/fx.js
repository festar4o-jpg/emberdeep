'use strict';
// Effects: glowing projectiles and sparks, kill stains on the floor, and drifting motes in the dungeon air.
// Everything bright is drawn additively ('lighter') from pre-rendered sprites (a white-hot core fading into the
// colour); dull particles (blood, dust, bone) stay plain and dark so only real light glows.
const SPARK={},HOT={};
function sparkSprite(rgb){let c=SPARK[rgb];if(c)return c;const S=48;c=mkCanvas(S,S);const x=c.getContext('2d'),g=x.createRadialGradient(S/2,S/2,0,S/2,S/2,S/2);
  g.addColorStop(0,'rgba(255,255,245,1)');g.addColorStop(0.18,`rgba(${rgb},0.95)`);g.addColorStop(0.45,`rgba(${rgb},0.35)`);g.addColorStop(1,`rgba(${rgb},0)`);x.fillStyle=g;x.fillRect(0,0,S,S);return SPARK[rgb]=c;}
// Bright, coloured particles glow; dark or dull ones (blood, dust, bone) don't.
function isHot(col){let h=HOT[col];if(h!=null)return h;const [r,g,b]=rgbOf(col).split(',').map(Number),mx=Math.max(r,g,b),mn=Math.min(r,g,b);return HOT[col]=mx>=235||(mx>=200&&mx-mn>=90);}
// v1.0.206: every glowing colour has a ramp [hot core, body, deep edge]: a spark is born in the first and dies in the
// last, so glow stays coloured instead of washing out to white. Fire, cold and lightning have their own; any other
// colour gets one made from itself (pale warm ones: struck steel).
const FX_RAMP={cold:['225,252,255','70,196,255','24,80,205'],fire:['255,236,170','255,128,24','190,34,8'],light:['255,255,236','255,222,60','140,92,255'],
  steel:['255,246,224','255,190,100','160,90,40'],pois:['230,255,180','128,225,60','40,120,24'],arcane:['245,225,255','186,112,255','96,34,190'],blood:['255,200,190','236,56,56','130,8,20']};
const RAMP_OF={};
// col: a colour, or an element's name. Returns a key of FX_RAMP.
function fxRamp(col){if(FX_RAMP[col])return col;let k=RAMP_OF[col];if(k)return k;const c=rgbOf(col).split(',').map(Number),[r,g,b]=c;
  k=b>200&&g>180&&r<235?'cold':r>230&&g>=212&&g<=245&&b<110?'light':r>200&&g>=85&&g<=195&&b<130?'fire':Math.max(r,g,b)-Math.min(r,g,b)<70&&r>=b?'steel':col;
  if(k===col)FX_RAMP[col]=[c.map(v=>Math.round(v+(255-v)*0.72)).join(','),c.join(','),c.map(v=>Math.round(v*0.55)).join(',')];
  return RAMP_OF[col]=k;}
// A spark lying along +x: a soft coloured halo and a thin bright spine, brightest at the front. stage 0 young .. 2 old.
const STREAK={};
function streak(el,stage){const key=el+stage;let c=STREAK[key];if(c)return c;const W=96,H=24;c=mkCanvas(W,H);const x=c.getContext('2d'),C=FX_RAMP[el],body=C[stage===2?2:1],core=C[stage];
  const oval=(cx,rx,ry,rgb,a)=>{x.save();x.translate(cx,H/2);x.scale(rx,ry);const g=x.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(0.45,`rgba(${rgb},${a*0.45})`);g.addColorStop(1,`rgba(${rgb},0)`);x.fillStyle=g;x.beginPath();x.arc(0,0,1,0,TAU);x.fill();x.restore();};
  oval(W/2,W/2,H/2,body,0.7);oval(W*0.58,W*0.4,H*0.17,core,1);oval(W*0.74,W*0.2,H*0.12,core,1);return STREAK[key]=c;}
function drawStreak(img,x,y,a,len,wid){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.drawImage(img,-len/2,-wid/2,len,wid);ctx.restore();}
// A fan of fast sparks flying along a (spread to each side).
function fxSpray(x,y,a,spread,n,col,v){const el=fxRamp(col),c=`rgb(${FX_RAMP[el][1]})`;n=Math.round(n*(1-0.6*FXC));
  for(let k=0;k<n;k++){const b=a+fr(-spread,spread),s=fr(0.45,1)*v;part(x,y,Math.cos(b)*s,Math.sin(b)*s,fr(0.18,0.42),c,fr(1.1,2.1),{el,long:1.25});}}
// v1.0.149: spells. A flash at the hand as a shot leaves (castFlash), and where a spell lands a big flash and sparks in
// its own colour at body height (spellImpact: k scales it; explosions use it for their fireball). Both reuse the
// 'hit' flash below; with the top-down camera they stay on the floor (projLift 0).
function castFlash(x,y,col,r){G.fx.push({type:'hit',x,y:y-projLift()/TILT,a:0,t:0,max:0.1,r,col,soft:1});}
function spellImpact(x,y,col,k){const ly=y-projLift()/TILT;G.fx.push({type:'hit',x,y:ly,a:fr(0,TAU),t:0,max:0.18,r:20*k,col});
  for(let i=0;i<Math.ceil(8*k);i++){const b=fr(0,TAU),v=fr(60,200)*k;part(x,ly,Math.cos(b)*v,Math.sin(b)*v,fr(0.2,0.45),col,fr(1.4,2.8));}}
// v1.0.150: deaths and bosses. A dying monster's spirit rises from its body as a fading wisp of light: faint for
// common monsters, brighter in the elite's colour (and a shockwave), gold for champions; small bursting things (BURSTS)
// already pop. Bosses rise, change phase and die in a column of light (pillar: upright, widening then fading).
function deathFx(e){if(e.hidden||BURSTS[e.type]||e.type==='boss')return;const y=e.y-bodyLift(e),champ=e.su||e.zb,elite=e.elite||champ;
  const col=champ?'#ffd04a':e.elite?(e.affs&&e.affs.length?AFFIXES[e.affs[0]].col:'#8fa8ff'):'#c8d4ff';
  G.fx.push({type:'wisp',x:e.x,y,t:0,max:elite?1.2:0.8,col,r:elite?16:9,a:elite?0.9:0.45});
  if(elite){G.fx.push({type:'ring',x:e.x,y:e.y,r0:e.r,r1:e.r*4,t:0,max:0.5,col});G.fx.push({type:'pillar',x:e.x,y:e.y,t:0,max:0.9,col,w:30,h:200});}}
function drawWisp(f,t){const k=1-t,y=f.y-60*t*(2-t),r=f.r*(1-0.5*t);upr(f.x,y);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=f.a*k;
  ctx.drawImage(sparkSprite(rgbOf(f.col)),f.x+Math.sin(t*9+f.x)*4-r,y-r,r*2,r*2);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.restore();}
function drawPillar(f,t){const k=t<0.15?t/0.15:1-(t-0.15)/0.85,W=f.w*(0.4+0.6*Math.min(1,t/0.2)),H=f.h*(0.6+0.4*Math.min(1,t/0.25));upr(f.x,f.y);
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.75*k;ctx.drawImage(beamSprite(rgbOf(f.col)),f.x-W/2,f.y-H,W,H);
  ctx.globalAlpha=0.5*k;ctx.drawImage(beamSprite('255,255,255'),f.x-W/8,f.y-H*0.95,W/4,H*0.95);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.restore();}
// Shockwave rings (novas, slams, bursts) on the floor. v1.0.149: a soft glow fills the ring as it spreads, a bright
// edge, and sparks ride the rim; a big frost ring also cracks into ice (drawIceRing).
function drawRing(f,t){const R=f.r0+(f.r1-f.r0)*t,k=1-t,rgb=rgbOf(f.col);if(elementOf(f.col)==='ice'&&f.r1>100)drawIceRing(f,t,R);
  ctx.globalCompositeOperation='lighter';if(R>4){ctx.globalAlpha=k*k*0.3*(1-0.7*FXC);ctx.drawImage(falloff(rgb),f.x-R,f.y-R,R*2,R*2);} // light.js: the glow inside
  ctx.strokeStyle=f.col;ctx.beginPath();ctx.arc(f.x,f.y,R,0,TAU);ctx.globalAlpha=k*0.35;ctx.lineWidth=12*k+2;ctx.stroke();ctx.globalAlpha=k;ctx.lineWidth=3;ctx.stroke();
  if(R>20){const S=sparkSprite(rgb),n=Math.min(14,Math.round(R/12)),off=(f.x+f.y)*0.01+t*1.5,s=6*k+2;ctx.globalAlpha=k*(1-0.7*FXC); // sparks along the rim
    for(let i=0;i<n;i++){const a=off+i/n*TAU;ctx.drawImage(S,f.x+Math.cos(a)*R-s,f.y+Math.sin(a)*R-s,s*2,s*2);}}
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
// v1.0.154: Whirlwind. Three glowing blade trails sweep around the hero at weapon height, over a faint swirl that
// shows the reach (88, skills.js), and dust and wind streaks fly off the edge. Drawn while G.p.spin runs.
const WHIRL_R=88;
function drawWhirl(p){const lift=TILT!==1?SWING_LIFT/TILT:0,t=G.time,R=WHIRL_R*0.8;ctx.save();ctx.translate(0,-lift);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  ctx.globalAlpha=0.14;ctx.drawImage(falloff('220,210,190'),p.x-WHIRL_R,p.y-WHIRL_R,WHIRL_R*2,WHIRL_R*2); // light.js: the swirl of air
  for(let b=0;b<3;b++){const h=t*14+b*TAU/3,N=8,span=1.6;
    for(let i=0;i<N;i++){const u0=i/N,u1=(i+1)/N,w=0.2+0.8*u1;ctx.strokeStyle='#e8dcc4';ctx.globalAlpha=0.35*w;ctx.lineWidth=14*w;
      ctx.beginPath();ctx.arc(p.x,p.y,R,h-span+span*u0,h-span+span*u1);ctx.stroke();ctx.globalAlpha=0.8*w;ctx.lineWidth=4*w;ctx.stroke();}
    ctx.strokeStyle='#fff8e8';ctx.globalAlpha=0.9;ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,R,h-0.3,h);ctx.stroke();} // the hot blade edge
  ctx.restore();ctx.globalAlpha=1;
  if(fxRnd()<0.8){const a=fxRnd()*TAU,x=p.x+Math.cos(a)*WHIRL_R*0.9,y=p.y+Math.sin(a)*WHIRL_R*0.9,v=fr(90,170); // dust thrown off the edge, along the spin
    part(x,y,-Math.sin(a)*v+Math.cos(a)*30,Math.cos(a)*v+Math.sin(a)*30,fr(0.35,0.7),'#8a7a62',fr(5,9),{soft:1});}
  if(fxRnd()<0.5){const a=fxRnd()*TAU,x=p.x+Math.cos(a)*R,y=p.y+Math.sin(a)*R-lift,v=fr(160,260);part(x,y,-Math.sin(a)*v,Math.cos(a)*v,fr(0.15,0.3),'#fff0d0',fr(1.2,2));}} // wind sparks
// v1.0.148: an impact flash where a blow lands: a coloured burst and two streaks across the blow, gone in a tenth of a second.
function drawHitFlash(f,t){const k=1-t,el=fxRamp(f.col),C=FX_RAMP[el],R=f.r*(0.45+0.45*t)*(1-0.25*FXC);upr(f.x,f.y);ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=k*0.7*(1-0.5*FXC);ctx.drawImage(falloff(C[1]),f.x-R*1.5,f.y-R*1.5,R*3,R*3);
  if(!f.soft&&FXC<0.6){ctx.globalAlpha=k;const S=streak(el,0);drawStreak(S,f.x,f.y,f.a+Math.PI/2,f.r*(2.4+2*t),f.r*0.5*k+2);drawStreak(S,f.x,f.y,f.a+0.35,f.r*(1.6+1.5*t),f.r*0.35*k+1.5);}
  else{ctx.globalAlpha=k*(1-0.5*FXC);ctx.drawImage(sparkSprite(C[1]),f.x-R,f.y-R,R*2,R*2);}
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.restore();}
// v1.0.148: the weapon's trail. With the angled camera it sweeps at weapon height (SWING_LIFT above the floor) and
// grows across the swing (dir) in the first 40% of its life: a bright leading edge, a tail that thins and fades.
const SWING_LIFT=24;
function drawSwingArc(f,t){const hf=f.half||1.1,dir=f.dir||1,lw=f.lw||10,lift=TILT!==1?SWING_LIFT/TILT:0,grow=Math.min(1,t/0.4),fade=t<0.4?1:1-(t-0.4)/0.6;
  const a0=f.a-hf*dir,span=2*hf*dir*grow,N=10;ctx.save();ctx.translate(0,-lift);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  for(let i=0;i<N;i++){const u0=i/N,u1=(i+1)/N,w=0.25+0.75*u1; // the tail (u near 0) is thin and faint, the head bright
    ctx.strokeStyle=f.col;ctx.globalAlpha=fade*w*0.45;ctx.lineWidth=lw*1.7*w;ctx.beginPath();ctx.arc(f.x,f.y,f.r,a0+span*u0,a0+span*u1,dir<0);ctx.stroke();
    ctx.globalAlpha=fade*w;ctx.lineWidth=lw*0.55*w;ctx.stroke();}
  const ha=a0+span;ctx.strokeStyle='#fff6e0';ctx.globalAlpha=fade*0.85;ctx.lineWidth=Math.max(1,lw*0.22);ctx.beginPath();ctx.arc(f.x,f.y,f.r,ha-0.35*dir*grow,ha,dir<0);ctx.stroke(); // the hot leading edge
  ctx.restore();ctx.globalAlpha=1;}
// Projectiles: a short fading tail and a hot core.
// v1.0.139: with the angled camera, shots fly at chest height (PROJ_LIFT above the floor, from the hands of the upright
// figures) instead of along the floor; where they hit is unchanged.
const projLift=()=>TILT!==1?30:0;
// v1.0.206: a trail in the shot's colour; cold ones are solid shards of ice.
function drawProjectiles(){if(!G.proj.length)return;drawArrows();ctx.globalCompositeOperation='lighter';const H=projLift();
  for(const q of G.proj){if(q.arrow)continue;projTrail(q);const el=fxRamp(q.col),C=FX_RAMP[el],R=q.r*3;upr(q.x,q.y); // render.js: a round glow, not squashed by the angled floor
    ctx.translate(q.x,q.y-H);ctx.rotate(Math.atan2(q.vy*TILT,q.vx));
    ctx.globalAlpha=0.55;ctx.drawImage(streak(el,2),-R*4.6,-R*0.8,R*5.4,R*1.6);ctx.globalAlpha=0.9;ctx.drawImage(streak(el,1),-R*2.6,-R*0.55,R*3.6,R*1.1);
    if(el==='cold'){const L=q.r*3.4,W=q.r*0.95;ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
      ctx.beginPath();ctx.moveTo(L*0.75,0);ctx.lineTo(0,-W);ctx.lineTo(-L*0.6,0);ctx.lineTo(0,W);ctx.closePath();ctx.fillStyle=`rgb(${C[1]})`;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=`rgb(${C[2]})`;ctx.stroke();
      ctx.beginPath();ctx.moveTo(L*0.75,0);ctx.lineTo(0,-W);ctx.lineTo(-L*0.6,0);ctx.closePath();ctx.fillStyle=`rgb(${C[0]})`;ctx.fill();ctx.globalCompositeOperation='lighter';}
    else{ctx.globalAlpha=1;ctx.drawImage(streak(el,0),-q.r*3.4,-q.r*1.5,q.r*5.4,q.r*3);}
    ctx.restore();}
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
// v1.0.127: the Ranger's arrows: a wooden shaft along the flight, an iron head and pale fletching, a faint streak.
function drawArrows(){for(const q of G.proj){if(!q.arrow)continue;const a=Math.atan2(q.vy*TILT,q.vx);ctx.save();ctx.translate(q.x,q.y);if(TILT!==1)ctx.scale(1,1/TILT);ctx.translate(0,-projLift());ctx.rotate(a); // the angle as seen on screen, the shape unsquashed
  ctx.globalAlpha=0.25;ctx.strokeStyle='#e8dcc4';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-34,0);ctx.lineTo(-14,0);ctx.stroke();ctx.globalAlpha=1;
  ctx.strokeStyle='#8a6a42';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(-13,0);ctx.lineTo(5,0);ctx.stroke();
  ctx.fillStyle='#cfd6dc';ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(3,-2.6);ctx.lineTo(3,2.6);ctx.closePath();ctx.fill();
  ctx.fillStyle='#e8e0d0';for(const sd of [-1,1]){ctx.beginPath();ctx.moveTo(-13,0);ctx.lineTo(-16,sd*3);ctx.lineTo(-10,sd*1);ctx.closePath();ctx.fill();}ctx.restore();}}
// Particles: dull ones as small dark flecks, hot ones as sparks streaked along their flight.
function drawParticles(){const P=G.parts;if(!P.length)return;
  for(const q of P){if(isHot(q.col))continue;const a=Math.max(0,q.life/q.max);
    if(q.soft){const r=q.s*(1.6-a*0.6);ctx.globalAlpha=a*0.32;ctx.drawImage(falloff(rgbOf(q.col)),q.x-r,q.y-r,r*2,r*2);continue;} // dust and smoke: soft, spreading
    ctx.globalAlpha=a;ctx.fillStyle=q.col;ctx.fillRect(q.x-q.s/2,q.y-q.s/2,q.s,q.s);}
  ctx.globalCompositeOperation='lighter';
  for(const q of P){if(!isHot(q.col))continue;const a=Math.max(0,q.life/q.max),el=q.el||fxRamp(q.col),sp=Math.hypot(q.vx,q.vy),w=q.s*3*(0.55+0.45*a);
    ctx.globalAlpha=Math.min(1,a*1.5)*(1-0.35*FXC);const S=streak(el,a>0.66?0:a>0.3?1:2),len=Math.max(w,Math.min(46,sp*0.085*(q.long||1))*(1-0.35*FXC));
    if(len>w*1.15)drawStreak(S,q.x,q.y,Math.atan2(q.vy,q.vx),len,w);else ctx.drawImage(S,q.x-w/2,q.y-w/2,w,w);} // slow ones need no turning
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
// ---------- kill stains ----------
// What a creature leaves on the floor when it dies: [colour, flecks colour, size].
const STAIN={archer:['rgba(150,140,115,.35)','rgba(200,190,160,.6)',0.8],scarab:['rgba(30,50,40,.45)','rgba(60,90,70,.6)',0.9],dustmage:['rgba(70,10,6,.4)','rgba(90,15,8,.6)',1],
  sporetoad:['rgba(90,110,30,.4)','rgba(150,170,60,.55)',1.1],vinelasher:['rgba(40,60,20,.45)','rgba(70,100,30,.6)',1],frostwraith:['rgba(150,190,230,.25)','rgba(210,235,255,.6)',0.8],
  icegolem:['rgba(150,190,230,.25)','rgba(220,240,255,.7)',1],shardling:['rgba(150,190,230,.25)','rgba(220,240,255,.7)',0.8],magmabrute:['rgba(10,4,2,.6)','rgba(255,110,30,.6)',1.1],
  imp:['rgba(20,6,2,.5)','rgba(140,30,10,.6)',0.8]};
// Painted straight into the map canvas (so it costs nothing afterwards) with the creature's own seed:
// no gameplay random numbers are used.
function stainFloor(e){const cv=G.mapCv;if(!cv||!cv.getContext||G.inTown)return;const x=cv.getContext('2d');if(!x||!x.beginPath)return;
  const [c1,c2,k]=STAIN[e.type]||['rgba(70,8,4,.42)','rgba(90,12,6,.6)',1],rnd=artRng(Math.floor((e.seed||1)*1e6)),R=e.r*k*(e.type==='boss'?1.4:1);
  x.save();x.fillStyle=c1;x.beginPath();x.ellipse(e.x,e.y+e.r*0.3,R*1.1,R*0.75,rnd()*3,0,TAU);x.fill();
  x.fillStyle=c2;for(let n=0;n<10;n++){const a=rnd()*TAU,d=R*(0.6+rnd()*1.2);x.beginPath();x.arc(e.x+Math.cos(a)*d,e.y+e.r*0.3+Math.sin(a)*d*0.7,0.8+rnd()*2.2,0,TAU);x.fill();}x.restore();}
// ---------- fog ----------
// Two layers of soft mist drifting at different speeds and scales (parallax), tinted per act and drawn before the
// light map, so the fog is only seen where light falls on it. One noise texture, built once, tinted once per act.
const FOG={crypt:['150,175,130',0.22],desert:['205,175,125',0.1],marsh:['140,170,195',0.2],citadel:['205,225,245',0.2],ember:['90,45,35',0.26]};
let FOG_TEX=null;const FOG_TINT={};
function fogTex(rgb){if(FOG_TINT[rgb])return FOG_TINT[rgb];if(!FOG_TEX){const S=128,c=mkCanvas(S,S),x=c.getContext('2d'),img=x.createImageData(S,S),v=new Float32Array(S*S),rnd=artRng(4242);
    for(const [cell,amp] of [[32,0.6],[16,0.28],[8,0.12]]){const n=S/cell,R=new Float32Array(n*n).map(()=>rnd());
      for(let j=0;j<S;j++)for(let i=0;i<S;i++){const fx=i/cell,fy=j/cell,ix=fx|0,iy=fy|0,tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty),a=R[iy%n*n+ix%n],b=R[iy%n*n+(ix+1)%n],cc=R[(iy+1)%n*n+ix%n],d=R[(iy+1)%n*n+(ix+1)%n];
        v[j*S+i]+=amp*(a+(b-a)*sx+(cc-a)*sy+(a-b-cc+d)*sx*sy);}}
    for(let k=0;k<S*S;k++){const a=Math.max(0,Math.min(1,(v[k]-0.35)/0.45));img.data[k*4]=img.data[k*4+1]=img.data[k*4+2]=255;img.data[k*4+3]=a*a*(3-2*a)*255|0;}x.putImageData(img,0,0);FOG_TEX=c;}
  const c=mkCanvas(FOG_TEX.width,FOG_TEX.height),x=c.getContext('2d');x.drawImage(FOG_TEX,0,0);x.globalCompositeOperation='source-in';x.fillStyle=`rgb(${rgb})`;x.fillRect(0,0,c.width,c.height);return FOG_TINT[rgb]=c;}
// Screen space (ctx transform = DPR): each layer is a handful of stretched tiles.
function drawFog(){if(G.inTown||!G.p)return;const F=FOG[ACTS[actIdx(G.depth)].gen];if(!F)return;const tex=fogTex(F[0]),t=G.time;
  // both layers are painted into a small canvas (the light map's resolution: fog is soft anyway), then stretched over the screen once
  const R=LIGHT_RES,w=Math.ceil(CW*R),h=Math.ceil(CH*R);if(!FOGC){FOGC=mkCanvas(w,h);FOGX=FOGC.getContext('2d');}else if(FOGC.width!==w||FOGC.height!==h){FOGC.width=w;FOGC.height=h;}
  const X=FOGX,pat=tex.pat||(tex.pat=X.createPattern(tex,'repeat')); // a repeating pattern tiles without seams
  X.setTransform(1,0,0,1,0,0);X.globalAlpha=1;X.clearRect(0,0,w,h);
  for(const [sc,vx,vy,par,al] of [[5.5,9,3,1,F[1]],[3.4,-14,5,1.25,F[1]*0.7]]){const k=sc*Z*R,T=128*k,ox=-(((G.cam.x*par+t*vx)*Z*R)%T+T)%T,oy=-(((G.cam.y*par+t*vy)*Z*R)%T+T)%T;
    X.setTransform(k,0,0,k,ox,oy);X.globalAlpha=al;X.fillStyle=pat;X.fillRect(0,0,(w-ox)/k+1,(h-oy)/k+1);}
  ctx.drawImage(FOGC,0,0,w,h,0,0,w/R,h/R);}
let FOGC=null,FOGX=null;
// ---------- dungeon air ----------
// A few dozen motes drift through the light: dust in the crypts and wastes, spores in the marsh, snow in the
// citadel, embers in the core. Screen-space and wrapped, so they cost the same anywhere on the map.
const AIR={crypt:['190,205,170',0.28,-4,6,1.4],desert:['220,190,140',0.3,14,4,1.5],marsh:['170,200,225',0.35,-3,-6,1.6],citadel:['235,245,255',0.55,-6,22,1.8],ember:['255,130,40',0.8,4,-26,1.6]};
let airT=0;const airP=[],airRnd=artRng(9137); // its own random numbers: drawing never shifts gameplay rolls
function drawAir(){if(G.inTown||!G.p)return;const A=AIR[ACTS[actIdx(G.depth)].gen];if(!A)return;const dt=Math.min(0.05,Math.max(0,G.time-airT));airT=G.time;
  const w=CW/Z,h=CH/Z/TILT,x0=G.cam.x-w/2,y0=G.cam.y-h/2,N=36;
  while(airP.length<N)airP.push({x:airRnd()*w,y:airRnd()*h,s:0.5+airRnd(),p:airRnd()*TAU});
  const S=sparkSprite(A[0]);ctx.globalCompositeOperation='lighter';
  for(const m of airP){m.x=(m.x+(A[2]+Math.sin(G.time*0.7+m.p)*5)*m.s*dt+w)%w;m.y=(m.y+A[3]*m.s*dt+h)%h;
    const r=A[4]*m.s*2.4;ctx.globalAlpha=A[1]*(0.5+0.5*Math.sin(G.time*1.3+m.p));ctx.drawImage(S,x0+m.x-r,y0+m.y-r,r*2,r*2);}
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
// ---------- loot ----------
// Light beam over rare and better drops: a soft column, brightest at the floor, fading upward (one sprite per colour).
const BEAM={};
function beamSprite(rgb){let c=BEAM[rgb];if(c)return c;const W=32,H=256;c=mkCanvas(W,H);const x=c.getContext('2d');
  const h=x.createLinearGradient(0,0,W,0);h.addColorStop(0,`rgba(${rgb},0)`);h.addColorStop(0.5,`rgba(${rgb},1)`);h.addColorStop(1,`rgba(${rgb},0)`);x.fillStyle=h;x.fillRect(0,0,W,H);
  x.fillStyle='rgba(255,255,255,.9)';x.fillRect(W/2-1.5,0,3,H); // hot core
  x.globalCompositeOperation='destination-in';const v=x.createLinearGradient(0,0,0,H);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(0.6,'rgba(0,0,0,.45)');v.addColorStop(1,'rgba(0,0,0,1)');x.fillStyle=v;x.fillRect(0,0,W,H);return BEAM[rgb]=c;}
function drawBeam(l,col,big){const rgb=rgbOf(col),named=l.item&&(l.item.rarity===3||l.item.rarity===5),H=named?330:big?200:125,W=named?34:big?26:18,pu=0.75+0.25*Math.sin(G.time*2.4+l.x);ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=(big?0.7:0.55)*pu;ctx.drawImage(beamSprite(rgb),l.x-W/2,l.y-H,W,H);
  if(named){ctx.globalAlpha=0.35*pu;ctx.drawImage(beamSprite('255,255,255'),l.x-W/6,l.y-H*0.9,W/3,H*0.9); // white-hot core
    // a slowly turning ring of light on the ground, and a bright flare for the first seconds after the drop
    const age=G.time-(l.born??-9);ctx.save();ctx.translate(l.x,l.y+4);ctx.scale(1,0.4);ctx.strokeStyle=col;ctx.lineWidth=3;
    for(let k=0;k<3;k++){const a0=G.time*1.6+k*TAU/3;ctx.globalAlpha=0.55*pu;ctx.beginPath();ctx.arc(0,0,30,a0,a0+1.3);ctx.stroke();}
    if(age<2.5){const f=1-age/2.5;ctx.globalAlpha=0.9*f;ctx.drawImage(falloff(rgb),-110*f-30,-110*f-30,(110*f+30)*2,(110*f+30)*2);}ctx.restore();}
  ctx.globalAlpha=0.6*pu;ctx.save();ctx.translate(l.x,l.y+4);ctx.scale(1,0.4);const R=named?44:big?34:24;ctx.drawImage(falloff(rgb),-R,-R,R*2,R*2);ctx.restore();
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
// The moment a good item hits the ground: rares give a small golden spark; set items and uniques a burst of light,
// a shockwave, a shake and a call-out over the item (the sound is in sfx.js dropSfx).
function dropFlash(l){const it=l.item;if(!it||it.rarity<2)return;const col=itCol(it);l.born=G.time;buzz(it.rarity===3?'unique':it.rarity===5?'set':'rare');
  if(it.rarity===2){burst(l.x,l.y,10,col,120);return;}
  if(it.anc===2){embMoment(l);return;} // items.js: Emberforged
  if(it.anc){burst(l.x,l.y,40,ANC_COL,330);G.fx.push({type:'ring',x:l.x,y:l.y,r0:6,r1:100,t:0,max:0.7,col:ANC_COL});G.shake=Math.max(G.shake,4);} // items.js: Ancient
  if(it.rarity===3||it.rarity===5){burst(l.x,l.y,34,col,260);burst(l.x,l.y,14,'#ffffff',180);
    G.fx.push({type:'ring',x:l.x,y:l.y,r0:10,r1:150,t:0,max:0.6,col});G.fx.push({type:'ring',x:l.x,y:l.y,r0:4,r1:90,t:0,max:0.45,col:'#ffffff'});
    G.fx.push({type:'pillar',x:l.x,y:l.y,t:0,max:1.2,col,w:44,h:320});screenFlash(col,0.18);if(it.anc)G.slowT=0.5; /* main.js: slow motion */G.shake=Math.max(G.shake||0,6);floatText(l.x,l.y-50,it.rarity===3?'UNIQUE!':'SET ITEM!',col,true);}}
// Emberforged (the holy grail): the world nearly stops for 2 s and the music drops away (music.js musDuck); a burning
// column twice a unique's, a white core, three shockwaves, a heavy shake and a big banner naming the item.
function embMoment(l){const it=l.item,C=EMB_COL;G.slowT=2.2;G.slowMul=0.12; /* main.js */musDuck(3.5);
  burst(l.x,l.y,70,C,420);burst(l.x,l.y,40,'#ffd27a',300);burst(l.x,l.y,20,'#ffffff',220);
  for(const [r1,mx,c] of [[220,0.9,C],[150,0.7,'#ffd27a'],[90,0.5,'#ffffff']])G.fx.push({type:'ring',x:l.x,y:l.y,r0:8,r1,t:0,max:mx,col:c});
  G.fx.push({type:'pillar',x:l.x,y:l.y,t:0,max:3.2,col:C,w:110,h:620});G.fx.push({type:'pillar',x:l.x,y:l.y,t:0,max:2.4,col:'#ffffff',w:34,h:560});
  screenFlash(C,0.5);G.shake=Math.max(G.shake||0,16);floatText(l.x,l.y-60,'EMBERFORGED!',C,true);toast('EMBERFORGED!',it.name,true);}
// PoE-style ground label: text in a dark box edged in the item's colour (normal items: a plain grey edge).
// Labels that would overlap one already drawn this frame stack upward instead (LABELS is reset by render()).
const LABELS=[];let LBL_OFF=0;
function lootLabel(x,y,txt,col,edge,tag,tagCol,small){ctx.font=small?'10px sans-serif':'11px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  const w=ctx.measureText(txt).width,tw=tag?ctx.measureText(' '+tag).width:0,W=w+tw+10,H=small?14:16,x0=x-W/2;
  const o=LBL_OFF; // render.js: loot stands upright at its own spot, so rects are compared in one shared frame (shifted by o)
  for(let k=0;k<8&&LABELS.some(r=>x0<r[0]+r[2]&&x0+W>r[0]&&y+o-H/2<r[1]+r[3]&&y+o+H/2>r[1]);k++)y-=H+1;LABELS.push([x0,y+o-H/2,W,H]);const y0=y-H/2;
  ctx.fillStyle='rgba(6,4,3,.84)';ctx.fillRect(x0,y0,W,H);ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.strokeRect(x0+0.5,y0+0.5,W-1,H-1);
  ctx.fillStyle=col;ctx.fillText(txt,x0+5,y+0.5);if(tag){ctx.fillStyle=tagCol;ctx.fillText(' '+tag,x0+5+w,y+0.5);}ctx.textAlign='center';ctx.textBaseline='alphabetic';}
// ---------- floating text ----------
// Heavy letters with a dark outline; crits are bigger, pop in, and wear a gold rim inside the dark one.
function drawTexts(){ctx.textAlign='center';ctx.lineJoin='round';
  for(const t of G.texts){upr(t.x,t.y);ctx.globalAlpha=Math.min(1,(0.9-t.t)/0.35);
    ctx.font='900 '+(t.big?Math.round(21*(1+0.7*Math.max(0,1-t.t/0.12))):14)+'px sans-serif';
    ctx.strokeStyle='#000';ctx.lineWidth=t.big&&t.dmg?7:4;ctx.strokeText(t.txt,t.x,t.y);
    if(t.big&&t.dmg){ctx.strokeStyle='#ffc21a';ctx.lineWidth=3.5;ctx.strokeText(t.txt,t.x,t.y);}
    ctx.fillStyle=t.col;ctx.fillText(t.txt,t.x,t.y);ctx.restore();}
  ctx.globalAlpha=1;ctx.lineJoin='miter';}
// ---------- combat feel ----------
// Cosmetic randomness has its own generator: effects never shift gameplay rolls (or the seeded tests).
const fxRnd=artRng(77177),fr=(a,b)=>a+fxRnd()*(b-a);
// What comes off a creature when it is struck, by material.
const MAT_OF={archer:'bone',scarab:'chitin',vinelasher:'sap',sporetoad:'sap',icegolem:'ice',shardling:'ice',frostwraith:'ice',magmabrute:'magma'};
const matOf=e=>e.type==='boss'?['armor','armor','sap','ice','magma'][e.kind||0]:MAT_OF[e.type]||'flesh';
const MAT={flesh:{blood:'#5e0a06',spray:'#8a1410'},bone:{spray:'#b8ae90',sparks:0.3,sparkCol:'#fff0d0',dust:1},chitin:{blood:'#2a4224',spray:'#4a6a3a'},sap:{blood:'#34501a',spray:'#6a8a2a'},
  ice:{spray:'#dff4ff',sparks:0.7,sparkCol:'#bfe8ff'},magma:{blood:'#140604',spray:'#ff7a2a',sparks:1,sparkCol:'#ffb040'},armor:{blood:'#4e0a06',spray:'#7a1410',sparks:1}};
function part(x,y,vx,vy,life,col,s,extra){if(G.parts.length>420*PERF.partMul*(1-0.5*FXC)||fr(0,1)>PERF.partMul*(1-0.5*FXC))return; /* fx rng: never shifts gameplay rolls */const q={x,y,vx,vy,life,max:life,col,s};if(extra)Object.assign(q,extra);G.parts.push(q);}
// How far above the floor (in floor units) a creature's middle shows with the angled camera: half way up a painted
// monster (monart.js sets e._top each frame), about its radius for a drawn one; 0 with the top-down camera.
function bodyLift(e){if(TILT===1)return 0;const h=e._top!=null?e.y-e._top:e.r*2;return h*0.55/TILT;}
// Struck: a spray along the blow, sparks off armour, bone and ice, a splat that lingers on the floor; heavy blows
// (crits, two-handers, big chunks of life) also freeze the action for a few frames (hit-stop) and shake the screen.
// v1.0.148: with the angled camera the spray, sparks and an impact flash burst from the body (bodyLift), not the feet;
// blood still lands on the floor.
function hitFeel(e,d,crit,opts){if(opts&&opts.dot)return;const mat=matOf(e),M=MAT[mat],p=G.p,a=Math.atan2(e.y-p.y,e.x-p.x),heavy=!!(crit||(opts&&opts.kb>=95)||d>=e.maxHp*0.25);
  if(!(opts&&opts.splashed))recoil(e,a,heavy);
  const ox=e.x-Math.cos(a)*e.r*0.4,oy=e.y-Math.sin(a)*e.r*0.4-bodyLift(e);
  if(!(opts&&opts.splashed))G.fx.push({type:'hit',x:ox,y:oy,a,t:0,max:heavy?0.16:0.11,r:heavy?22:13,col:crit?'#ffd04a':M.sparkCol||'#fff0d8'});
  if(!(opts&&opts.splashed)){playSfx(mat);if(crit)playSfx('crit');} // sfx.js: a hit sound by material
  for(let k=0;k<(heavy?9:5);k++){const b=a+fr(-0.7,0.7),v=fr(60,200)*(heavy?1.3:1);part(ox,oy,Math.cos(b)*v,Math.sin(b)*v,fr(0.25,0.5),M.spray,fr(1.5,3));}
  const sp=M.sparks||(e.elite||e.shieldT>0?0.5:0);
  for(let k=0;k<(sp?Math.round((heavy?8:4)*sp)+1:0);k++){const b=a+Math.PI+fr(-1.2,1.2),v=fr(150,340);part(ox,oy,Math.cos(b)*v,Math.sin(b)*v,fr(0.12,0.28),M.sparkCol||'#ffe0a0',fr(1.2,2.2));}
  if(!(opts&&opts.splashed)){const el=(opts&&opts.el)||hitElem();fxSpray(e.x,e.y-bodyLift(e),a,0.6,crit?14:7,FX_RAMP[el]?el:'steel',crit?460:340);} // thrown on, the way the blow went
  if(M.dust)dustPuff(e.x,e.y,e.r*0.6,3);
  if(M.blood&&fxRnd()<0.75)splat(e.x+Math.cos(a)*fr(4,e.r*1.4),e.y+Math.sin(a)*fr(4,e.r*1.2),fr(3,6)*(heavy?1.5:1),M.blood);
  if(heavy){if(SETTINGS.hitPause)G.hitStop=Math.max(G.hitStop||0,crit?0.06:0.045); /* Settings › Hit pause */G.shake=Math.max(G.shake,crit?5:3);}if(crit)buzz('crit');}
// Dust kicked up by impacts: soft, slow, spreading puffs.
function dustPuff(x,y,r,n,col){for(let k=0;k<n;k++){const a=fr(0,TAU),v=fr(15,60);part(x+Math.cos(a)*r*fr(0.3,1),y+Math.sin(a)*r*fr(0.3,1)*0.6,Math.cos(a)*v,Math.sin(a)*v*0.6-8,fr(0.6,1.1),col||'#6e604c',fr(6,11),{soft:1});}}
// ---------- blood on the floor ----------
// Splats from hits stay a few seconds and fade (kills leave a permanent stain, see stainFloor).
function splat(x,y,r,col){const S=G.splats||(G.splats=[]);if(S.length>90)S.shift();const dots=[];for(let k=0;k<6;k++){const a=fr(0,TAU),d=r*fr(1,2.6);dots.push([Math.cos(a)*d,Math.sin(a)*d*0.7,fr(0.6,1.8)]);}
  S.push({x,y,r,col,b:G.time,max:6,rot:fr(0,3),dots});}
function drawSplats(){const S=G.splats;if(!S||!S.length)return;let n=0;
  for(const s of S){const age=G.time-s.b;if(age>s.max||age<0)continue;S[n++]=s;ctx.globalAlpha=Math.min(1,(s.max-age)/2)*0.85;ctx.fillStyle=s.col;
    ctx.beginPath();ctx.ellipse(s.x,s.y,s.r,s.r*0.65,s.rot,0,TAU);ctx.fill();for(const [dx,dy,r] of s.dots){ctx.beginPath();ctx.arc(s.x+dx,s.y+dy,r,0,TAU);ctx.fill();}}
  S.length=n;ctx.globalAlpha=1;}
// ---------- deaths ----------
// Small, brittle or volatile things burst apart; everything else collapses (sprites.js addCorpse) and fades later.
const BURSTS={scarab:1,shardling:1,imp:1,frostwraith:1,sporetoad:1};
function deathBurst(e){const M=MAT[matOf(e)],hot=e.type==='imp';
  for(let k=0;k<(e.r>14?26:16);k++){const a=fr(0,TAU),v=fr(80,260);part(e.x,e.y,Math.cos(a)*v,Math.sin(a)*v,fr(0.35,0.8),k%3===0&&M.sparkCol?M.sparkCol:hot&&k%2?'#ffb040':M.spray,fr(2,4.5));}
  if(M.blood)for(let k=0;k<3;k++)splat(e.x+fr(-e.r,e.r),e.y+fr(-e.r,e.r)*0.7,fr(4,8),M.blood);
  dustPuff(e.x,e.y,e.r,e.type==='sporetoad'?6:3,e.type==='sporetoad'?'#7a8a3a':e.type==='frostwraith'?'#a8c0d8':'#5e5244');
  G.fx.push({type:'ring',x:e.x,y:e.y,r0:e.r*0.5,r1:e.r*2.2,t:0,max:0.22,col:M.sparkCol||M.spray});}
// ---------- skill effects ----------
// Elements by colour: fire, ice, chaos (violet), nature (green), storm (cyan); used for trails and explosions.
function elementOf(col){const [r,g,b]=rgbOf(col).split(',').map(Number);if(r>200&&g<190&&b<120)return 'fire';if(b>200&&r<200&&g>200)return r<140&&g<230?'storm':'ice';if(r>150&&b>200&&g<160)return 'chaos';if(g>200&&r<160&&b<120)return 'nature';return null;}
const TRAIL={fire:[['#ffb040',0.7,1],['#2a1a12',0.35,0]],ice:[['#dff4ff',0.5,1]],chaos:[['#c48bff',0.6,1],['#1a0a24',0.25,0]],nature:[['#a8e060',0.45,1]],storm:[['#bff4ff',0.55,1]]};
// Projectiles shed embers, frost glints or wisps as they fly.
function projTrail(q){const el=q._el!==undefined?q._el:(q._el=elementOf(q.col));const T=el&&TRAIL[el];if(!T)return;
  for(const [col,ch,hot] of T)if(fxRnd()<ch){const a=fr(0,TAU),v=fr(5,30);part(q.x+fr(-q.r,q.r)*0.6,q.y-projLift()/TILT+fr(-q.r,q.r)*0.6,Math.cos(a)*v-q.vx*0.08,Math.sin(a)*v-q.vy*0.08,hot?fr(0.2,0.45):fr(0.5,0.9),col,hot?fr(1.2,2.4):fr(5,9),hot?null:{soft:1});}}
// Explosion: a short hot flash, a swelling fireball, a bright shock edge and flying embers (and light, see light.js).
function fxExplosion(x,y,r,col){col=col||'#ff8a2a';r*=supArea(G.sk);playSfx('boom');G.fx.push({type:'boom',x,y,r,t:0,max:0.55,col});
  for(let k=0;k<22;k++){const a=fr(0,TAU),v=fr(100,320);part(x,y,Math.cos(a)*v,Math.sin(a)*v,fr(0.3,0.7),k%2?col:'#ffe0a0',fr(1.5,3));}fxSpray(x,y,0,Math.PI,18,col,r*4.2);dustPuff(x,y,r*0.5,6,'#3a2a20');}
// Ground torn open (Earthshatter, Leap Slam): dark cracks glowing from inside, fading out.
function fxCracks(x,y,r,col){const L=[];for(let k=0;k<9;k++){let a=k/9*TAU+fr(-0.2,0.2),px=0,py=0;const pts=[[0,0]];for(let s=0;s<4;s++){a+=fr(-0.4,0.4);const d=r*fr(0.18,0.3);px+=Math.cos(a)*d;py+=Math.sin(a)*d;pts.push([px,py]);}L.push(pts);}
  G.fx.push({type:'cracks',x,y,r,L,t:0,max:1.6,col:col||'#ff7a2a'});dustPuff(x,y,r*0.6,10);}
// v1.0.190: the mark under your feet when you cast a skill from the tree (ids 5 and up): a different figure for each
// element, with 5 to 9 points depending on the skill, so no two neighbours look alike.
const CAST_MARK_FROM=5;
function castMark(id){if(id<CAST_MARK_FROM)return;const el=arcElem(id)||'phys',p=G.p;G.fx.push({type:'sigil',x:p.x,y:p.y,el,n:5+id%5,spin:id%2?1:-1,t:0,max:0.55,col:ELEM_COL[el]});playSfx('el_'+el);}
function drawSigil(f,t){const k=t<0.15?t/0.15:1-(t-0.15)/0.85,R=24+22*(1-(1-t)*(1-t)),n=f.n,P=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];
  const path=(pts,close)=>{ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));if(close)ctx.closePath();ctx.stroke();};
  const ring=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.stroke();};
  ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.spin*t*1.4);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.max(0,k)*0.85*(1-0.65*FXC);ctx.strokeStyle=f.col;ctx.lineWidth=2.4;ctx.lineJoin=ctx.lineCap='round';
  ring(0,0,R*0.62);
  if(f.el==='light'){const z=[];for(let i=0;i<n*2;i++)z.push(P(i*Math.PI/n,i%2?R*0.62:R*1.2));path(z,true);} // a jagged star
  else for(let i=0;i<n;i++){const a=i*TAU/n,w=Math.PI/n;
    if(f.el==='cold'){path([P(a,R*0.62),P(a,R*1.2)]);for(const s of [-1,1])path([P(a,R*0.92),P(a+s*w*0.35,R*1.08)]);} // snowflake spokes
    else if(f.el==='fire')path([P(a-w*0.6,R*0.62),P(a+w*0.5,R*0.95),P(a+w*0.15,R*1.3),P(a+w*0.75,R*0.66)]); // licking flames
    else if(f.el==='pois'){const q=P(a,R*(i%2?1.05:0.88));ring(q[0],q[1],i%2?5:3);} // bubbles
    else if(f.el==='blood'){const q=P(a,R*1.18);path([P(a-w*0.28,R*0.7),q,P(a+w*0.28,R*0.7)]);ring(q[0],q[1],2.2);} // drops flung out
    else if(f.el==='arcane')path([P(a,R*1.15),P(a+TAU*Math.floor(n/2)/n,R*1.15)]); // a woven star
    else{path([P(a,R*0.74),P(a,R*1.04)]);path([P(a-w*0.5,R*1.14),P(a+w*0.5,R*1.14)]);}} // plain steel: ticks
  ctx.restore();}
function drawSkillFx(f,t){
  if(f.type==='sigil'){drawSigil(f,t);return;}
  if(f.type==='boom'){const k=1-t,C=FX_RAMP[fxRamp(f.col)],R=f.r*(0.35+0.75*Math.sqrt(t));
    const glow=(rgb,r,al)=>{ctx.globalAlpha=al;ctx.drawImage(falloff(rgb),f.x-r,f.y-r,r*2,r*2);};
    glow(C[2],R*1.15,k*0.75*(1-0.45*FXC)); // painted over, not added: the colour stays deep
    ctx.globalCompositeOperation='lighter';glow(C[1],R*0.8,k*0.85*(1-0.45*FXC));
    if(t<0.2){const W=f.r*0.55*(1+t*2);ctx.globalAlpha=(1-t/0.2)*(1-0.7*FXC);ctx.drawImage(sparkSprite(C[0]),f.x-W,f.y-W,W*2,W*2);}
    ctx.beginPath();ctx.arc(f.x,f.y,R,0,TAU);ctx.strokeStyle=`rgb(${C[1]})`;ctx.globalAlpha=k*0.8;ctx.lineWidth=7*k*k+1;ctx.stroke();ctx.strokeStyle=`rgb(${C[0]})`;ctx.globalAlpha=k*k;ctx.lineWidth=2*k+0.5;ctx.stroke();
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
  else if(f.type==='cracks'){const k=t<0.1?t/0.1:1-(t-0.1)/0.9;ctx.lineCap='round';
    for(const pts of f.L){ctx.beginPath();pts.forEach(([a,b],i)=>i?ctx.lineTo(f.x+a,f.y+b):ctx.moveTo(f.x+a,f.y+b));ctx.strokeStyle=`rgba(10,6,4,${0.8*k})`;ctx.lineWidth=4;ctx.stroke();
      ctx.globalCompositeOperation='lighter';ctx.strokeStyle=f.col;ctx.globalAlpha=k*0.85;ctx.lineWidth=1.6;ctx.stroke();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}}}
// Lightning (v1.0.206): a jagged channel with short forks, reshaped as it crackles, that hangs in the air as a fading
// afterglow once it has struck.
// A jagged line from a to b by splitting it in halves, each middle pushed sideways.
function jagLine(a,b,amp,depth,out){if(!depth){out.push(b);return out;}const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1,o=fr(-amp,amp),m={x:(a.x+b.x)/2-dy/L*o,y:(a.y+b.y)/2+dx/L*o};
  jagLine(a,m,amp*0.55,depth-1,out);return jagLine(m,b,amp*0.55,depth-1,out);}
function boltShape(P){const main=[P[0]],forks=[];
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],L=Math.hypot(b.x-a.x,b.y-a.y),seg=jagLine(a,b,Math.min(34,L*0.2),4,[a]);main.push(...seg.slice(1));
    for(let n=0,N=FXC>0.5?1:3;n<N;n++){const s=seg[1+Math.floor(fr(0,seg.length-2))],d=Math.atan2(b.y-a.y,b.x-a.x)+(fr(0,1)<0.5?-1:1)*fr(0.5,1.25),l=fr(22,Math.max(30,Math.min(70,L*0.45)));
      forks.push(jagLine(s,{x:s.x+Math.cos(d)*l,y:s.y+Math.sin(d)*l},l*0.28,3,[s]));}}
  return {main,forks};}
function linePath(pts){ctx.beginPath();for(let i=0;i<pts.length;i++)i?ctx.lineTo(pts[i].x,pts[i].y):ctx.moveTo(pts[i].x,pts[i].y);ctx.stroke();}
const BOLT_AFTER=0.28; // seconds the channel hangs in the air after the strike
function drawBolt(f){const el=fxRamp(f.col||'light'),C=FX_RAMP[el];if(!f.hit){f.hit=f.max;f.gen=-1;f.max+=BOLT_AFTER;} // the afterglow: drawing only
  const live=f.t<f.hit,fade=live?1:Math.max(0,1-(f.t-f.hit)/BOLT_AFTER),gen=Math.floor(Math.min(f.t,f.hit)/0.05);
  if(gen!==f.gen){f.gen=gen;f.shape=boltShape(f.pts);}
  ctx.save();ctx.translate(0,-projLift()/TILT);ctx.globalCompositeOperation='lighter';ctx.lineJoin=ctx.lineCap='round';
  const k=live?1:fade*fade*(0.75+0.25*Math.sin(f.t*90)); // it flickers as it dies
  const layer=(rgb,w,al,fk)=>{ctx.strokeStyle=`rgb(${rgb})`;ctx.globalAlpha=al*k;ctx.lineWidth=w;linePath(f.shape.main);ctx.lineWidth=w*fk;ctx.globalAlpha=al*k*0.75;for(const p of f.shape.forks)linePath(p);};
  if(live){layer(C[2],15,0.2*(1-0.5*FXC),0.55);layer(C[1],5.5,0.7,0.5);layer(C[0],1.8,1,0.55);
    ctx.globalAlpha=0.85*(1-0.5*FXC);for(let i=1;i<f.pts.length;i++)for(let n=0;n<2;n++)drawStreak(streak(el,0),f.pts[i].x,f.pts[i].y,fr(0,TAU),15*fr(1.8,3),8);}
  else{layer(C[2],9*fade+2,0.35,0.5);layer(C[1],2.6*fade+0.6,0.75,0.5);}
  ctx.restore();ctx.globalAlpha=1;
  if(!f.sparked){f.sparked=1;for(let i=1;i<f.pts.length;i++){const q=f.pts[i],p=f.pts[i-1];fxSpray(q.x,q.y-projLift()/TILT,Math.atan2(q.y-p.y,q.x-p.x),1.1,8,el,330);}}}
// Frost: icicles bursting outward along the expanding ring.
function drawIceRing(f,t,R){const k=1-t;ctx.fillStyle=`rgba(225,245,255,${0.85*k})`;ctx.strokeStyle=`rgba(90,150,200,${0.7*k})`;ctx.lineWidth=1;
  for(let n=0;n<18;n++){const a=n/18*TAU+(n%2)*0.1,L=(n%3?10:18)*k+4;const x=f.x+Math.cos(a)*R,y=f.y+Math.sin(a)*R;ctx.beginPath();ctx.moveTo(x+Math.cos(a+1.57)*3,y+Math.sin(a+1.57)*3);ctx.lineTo(x+Math.cos(a)*L,y+Math.sin(a)*L);ctx.lineTo(x-Math.cos(a+1.57)*3,y-Math.sin(a+1.57)*3);ctx.closePath();ctx.fill();ctx.stroke();}}
// Meteor: the rock falls in from above during its marker, trailing fire.
function drawMeteorFall(f,t){const k=1-t,x=f.x-160*k,y=f.y-300*k,S=sparkSprite('255,150,50');ctx.globalCompositeOperation='lighter';
  for(let n=4;n>=1;n--){const W=(14-n*2)*(1+t);ctx.globalAlpha=0.5-n*0.08;ctx.drawImage(S,x+n*14-W,y+n*26-W,W*2,W*2);}ctx.globalAlpha=1;const W=18+10*t;ctx.drawImage(S,x-W,y-W,W*2,W*2);ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='#2a1a12';ctx.beginPath();ctx.arc(x,y,6+4*t,0,TAU);ctx.fill();}
// Enemy telegraphs: always red/orange ground markers, a dark scorched fill that swells as the blow nears, a pulsing
// rim and a turning ring of dashes, so they read as danger whatever the attack's own colour.
function drawWarning(f,t){const pulse=0.75+0.25*Math.sin(G.time*14);
  if(f.type==='tele'){ctx.fillStyle=`rgba(120,20,8,${0.18+0.12*t})`;ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,TAU);ctx.fill();
    ctx.globalCompositeOperation='lighter';ctx.fillStyle=`rgba(255,70,20,${0.22*t})`;ctx.beginPath();ctx.arc(f.x,f.y,f.r*t,0,TAU);ctx.fill();
    ctx.strokeStyle=`rgba(255,110,40,${0.85*pulse})`;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,TAU);ctx.stroke();
    ctx.setLineDash([8,8]);ctx.lineDashOffset=-G.time*40;ctx.strokeStyle=`rgba(255,180,80,${0.6*pulse})`;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(f.x,f.y,f.r*0.8,0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.globalCompositeOperation='source-over';}
  else{ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.a);ctx.fillStyle=`rgba(120,20,8,${0.2+0.12*t})`;ctx.fillRect(0,-f.w/2,f.len,f.w);
    ctx.globalCompositeOperation='lighter';ctx.fillStyle=`rgba(255,70,20,${0.25*t})`;ctx.fillRect(0,-f.w/2,f.len*t,f.w);ctx.strokeStyle=`rgba(255,110,40,${0.85*pulse})`;ctx.lineWidth=2;ctx.strokeRect(0,-f.w/2,f.len,f.w);
    ctx.fillStyle=`rgba(255,170,70,${0.5*pulse})`;for(let d=(G.time*120)%40;d<f.len-10;d+=40){ctx.beginPath();ctx.moveTo(d,-f.w*0.25);ctx.lineTo(d+10,0);ctx.lineTo(d,f.w*0.25);ctx.lineTo(d+4,0);ctx.closePath();ctx.fill();}
    ctx.restore();ctx.globalCompositeOperation='source-over';}}
