'use strict';
// Buried Relics (v1.0.266): a blasting post with dig sites buried around it. "Charge" starts placing: tap the ground to
// lay explosives, each linked to the one before, then Detonate (once). Sites the line crosses blow open and monsters
// climb out; they drop relics (kept on the hero, atlas.relics), spent at the relic merchant on the Atlas screen.
const DIG_N=5,DIG_MAX=6,DIG_LINK=230,DIG_HIT=75,DIG_SITE=25,DIG_CH=0.6;
const digMax=()=>DIG_MAX+(masterOn('d_more')?2:0);
const digLink=()=>DIG_LINK*(masterOn('d_link')?1.3:1);
const relics=c=>atlasOf(c).relics||0;
function relicAdd(n,x,y){const A=atlasOf(G.char);A.relics=relics(G.char)+n;floatText(x,y-30,`+${n} 🏺`,'#e8c070',false);}
const digPlacing=()=>evOn()&&G.feats.find(f=>f.kind==='ev'&&f.ev==='relics'&&f.state==='place')||null;
function digAdd(f,x,y){if(f.pts.length>=digMax()){toast('No explosives left','Detonate, or Undo to move one');return false;}
  const a=f.pts.length?f.pts[f.pts.length-1]:f,d=Math.hypot(x-a.x,y-a.y),L=digLink(),k=d>L?L/d:1; // a far tap lays it as far as the fuse reaches
  f.pts.push({x:a.x+(x-a.x)*k,y:a.y+(y-a.y)*k});playSfx('click');return true;}
function digUndo(){const f=digPlacing();if(f&&f.pts.pop())playSfx('click');}
function digCancel(){const f=digPlacing();if(f){f.state='idle';f.done=false;f.pts=[];}}
// The dig sites the laid line would open.
function digHits(f){const P=[f].concat(f.pts),w=DIG_HIT*(masterOn('d_wide')?1.35:1);
  return f.sites.filter(s=>P.some((b,i)=>{if(!i)return false;const a=P[i-1],dx=b.x-a.x,dy=b.y-a.y,t=clamp(((s.x-a.x)*dx+(s.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(a.x+dx*t-s.x,a.y+dy*t-s.y)<w;}));}
function digBlow(){const f=digPlacing();if(!f)return false;const hit=digHits(f);
  if(!hit.length){toast('No dig site on that line','Run the line over a mound');return false;}
  f.state='blown';
  f.pts.forEach((q,i)=>later(i*0.15,()=>{burst(q.x,q.y,26,'#ffb040',260);G.fx.push({type:'ring',x:q.x,y:q.y,r0:10,r1:110,t:0,max:0.4,col:'#ff8a2a'});playSfx('slam');G.shake=Math.max(G.shake,10);}));
  for(const s of hit){s.open=true;burst(s.x,s.y,34,'#c8a060',240);
    const L=evPack('relics',s.x,s.y,10,110,Math.random()<(masterOn('d_elite')?0.6:0.35));if(masterOn('d_crowd'))L.push(...evPack('relics',s.x,s.y,10,130,false));
    if(masterOn('d_weak'))for(const e of L)e.dmg*=0.85;
    if(masterOn('d_cur'))dropCurrency(s,'su');}
  toast(hit.length===1?'A dig site blows open':`${hit.length} dig sites blow open`,'Something is climbing out');return true;}
function digTap(sx,sy){const f=digPlacing();if(!f||G.paused||G.p.dead||inJoyZone(sx))return false;
  digAdd(f,(sx-CW/2)/Z+G.cam.x,(sy-CH/2)/(Z*TILT)+G.cam.y);return true;}
function digUI(){const f=G.p&&!G.p.dead&&digPlacing(),b=$('digBar');b.classList.toggle('hidden',!f);if(!f)return;
  const s=`Detonate · ${digHits(f).length} site${digHits(f).length===1?'':'s'}`,n=`${digMax()-f.pts.length} explosives left`;
  if($('digGo').textContent!==s)$('digGo').textContent=s;if($('digN').textContent!==n)$('digN').textContent=n;}
EVENTS.relics={name:'Buried Relics',ic:'🏺',col:'#e8c070',
  make:q=>({state:'idle',pts:[],sites:Array.from({length:DIG_N+(masterOn('d_sites')?2:0)},()=>Object.assign(evSpot(q.x,q.y,150,470,30),{open:false}))}),
  label:f=>'Charge',
  use(f){f.done=true;f.state='place';f.pts=[];playSfx('click');toast('Lay your explosives','Tap the ground to draw a line over the mounds, then Detonate. You get one blast',true);},
  tick(f){if(f.state==='blown'&&!G.enemies.some(e=>!e.dead&&e.evk==='relics')){f.state='done';
    relicAdd(Math.round(DIG_SITE*f.sites.filter(s=>s.open).length*(masterOn('d_pay')?1.3:1)),G.p.x,G.p.y);
    evFinish('relics');toast('The dig is yours',`${relics(G.char)} relics. The relic merchant is on the Atlas screen`);playSfx('levelup');}},
  kill(f,e){if(f.state!=='blown'||e.evk!=='relics')return;
    if(e.elite||Math.random()<DIG_CH)relicAdd(e.elite?(masterOn('d_champ')?8:4):1,e.x,e.y);
    if(masterOn('d_loot')&&Math.random()<0.08)dropItem(e.x,e.y,rollDrop(G.char,PD()+2,2,2,{act:dropAct(PD())}));},
  hud:f=>f.state==='blown'?`🏺 ${G.enemies.filter(e=>!e.dead&&e.evk==='relics').length} left`:f.state==='place'?'🏺 Tap the ground':'',
  floor(f,onScreen){const t=G.time;
    for(const s of f.sites){if(!onScreen(s.x,s.y,70))continue;
      ctx.globalAlpha=1;ctx.beginPath();ctx.ellipse(s.x,s.y,38,30,0,0,TAU);ctx.fillStyle=s.open?'rgba(10,6,3,.8)':'rgba(120,90,50,.6)';ctx.fill();
      ctx.strokeStyle=s.open?'#4a3420':'#e8c070';ctx.lineWidth=2;ctx.globalAlpha=s.open?0.7:0.55+0.35*Math.sin(t*2.5+s.x);ctx.stroke();
      if(!s.open){ctx.beginPath();ctx.moveTo(s.x-14,s.y-14);ctx.lineTo(s.x+14,s.y+14);ctx.moveTo(s.x+14,s.y-14);ctx.lineTo(s.x-14,s.y+14);ctx.lineWidth=5;ctx.stroke();}}
    if(f.state!=='place')return;
    const hit=new Set(digHits(f));ctx.globalAlpha=0.9;ctx.strokeStyle='#7fff9a';ctx.lineWidth=3;
    for(const s of hit){ctx.beginPath();ctx.ellipse(s.x,s.y,48,39,0,0,TAU);ctx.stroke();}
    ctx.strokeStyle='#ffb040';ctx.setLineDash([12,8]);ctx.lineDashOffset=-t*30;ctx.beginPath();ctx.moveTo(f.x,f.y);for(const q of f.pts)ctx.lineTo(q.x,q.y);ctx.stroke();ctx.setLineDash([]);
    const a=f.pts.length?f.pts[f.pts.length-1]:f;
    if(f.pts.length<digMax()){ctx.globalAlpha=0.35;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(a.x,a.y,digLink(),0,TAU);ctx.stroke();}
    ctx.globalAlpha=1;for(const q of f.pts){ctx.beginPath();ctx.arc(q.x,q.y,13,0,TAU);ctx.fillStyle='#b02018';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#ffd27a';ctx.stroke();
      ctx.beginPath();ctx.arc(q.x,q.y,4+2*Math.sin(t*8),0,TAU);ctx.fillStyle='#ffe060';ctx.fill();}},
  draw(f){if(!G.explored[tileIdx(f.x,f.y)])return;const x=f.x,y=f.y,on=f.state==='idle'||f.state==='place';
    ctx.save();ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.ellipse(x,y+10,28,10,0,0,TAU);ctx.fill();
    ctx.fillStyle='#5a3a1c';ctx.strokeStyle='#140d08';ctx.lineWidth=2;ctx.fillRect(x-22,y-22,44,32);ctx.strokeRect(x-22,y-22,44,32);
    ctx.fillStyle='#b02018';for(let k=0;k<3;k++){ctx.fillRect(x-16+k*12,y-44,9,24);ctx.strokeRect(x-16+k*12,y-44,9,24);}
    if(on){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.6+0.3*Math.sin(G.time*4);ctx.drawImage(sparkSprite('255,190,70'),x-40,y-90,80,70);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
    if(f.state==='idle')evText('🏺 Buried Relics',x,y-62,'#e8c070',13);
    ctx.restore();}};
// ---------- the relic merchant (Atlas screen) ----------
function relicItem(min){const c=G.char,il=75+2*Math.max(1,c.maps&&c.maps.best||1);
  let it=null;for(let k=0;k<400&&!(it&&it.rarity===min);k++)it=rollDrop(c,il+2,3,min,{act:5,top:true});return it;}
const relicGear=min=>()=>{const c=G.char;if(c.bag.length>=30){toast('Bag is full','Salvage items in 🎒');return false;}
  const it=relicItem(min);if(!it)return false;c.bag.push(it);noteSetPiece(it);toast('From the relic merchant',it.name);return true;};
const RELIC_OFFERS=[
  {ic:'♛',col:'#f2d04a',name:'Crown of Ascension ×5',desc:CURS.crown.desc,price:40,give:()=>{curAdd('crown',5);return true;}},
  {ic:'◈',col:'#f2d04a',name:'A rare item',desc:'A random rare item for your class, from your best map tier',price:70,give:relicGear(2)},
  {ic:'👻',col:'#7fe8d4',name:'A Greater Essence',desc:'A random Greater Essence',price:90,give:()=>{curAdd('gess_'+pick(Object.keys(ESS)));return true;}},
  {ic:'★',col:'#ffb347',name:'Star-Iron',desc:CURS.star.desc,price:130,give:()=>{curAdd('star');return true;}},
  {ic:'◆',col:'#c8a0ff',name:'A Sigil',desc:'A Sigil one tier above your best map',price:160,give:()=>sigAdd(genSigil(Math.min(SIG_MAX_TIER,Math.max(1,G.char.maps&&G.char.maps.best||1)+1)))},
  {ic:'✪',col:'#ff9a3a',name:'A unique or set item',desc:'A random unique item',price:350,give:relicGear(3)}];
const relicPrice=o=>Math.round(o.price*(masterOn('d_cheap')?0.8:1));
function relicBuy(i){const o=RELIC_OFFERS[i],c=G.char,p=o&&relicPrice(o);if(!o||relics(c)<p||!o.give())return false;
  atlasOf(c).relics=relics(c)-p;playSfx('unique');saveChar();return true;}
EV_SHOPS.relics={title:'🏺 Relic merchant',sub:()=>`${relics(G.char)} relics · they drop from Buried Relics in Atlas maps`,
  offers:()=>RELIC_OFFERS,price:o=>`${relicPrice(o)} relics`,can:o=>relics(G.char)>=relicPrice(o),buy:relicBuy,extra:()=>''};
tapNow('digUndo',digUndo);tapNow('digGo',digBlow);tapNow('digX',digCancel);
