'use strict';
// Ash Fog (v1.0.264): touch the mirror and fog spreads around it in rings. The further in you walk (away from the
// mirror), the tougher the monsters and the better they pay. Fog shards stay on the hero (atlas.shards); with
// FOG_FULL of them, the next mirror holds the fog boss.
const FOG_RING=270,FOG_T=75,FOG_FULL=100,FOG_EVERY=2.4,FOG_CAP=13,FOG_GROW=110;
const FOG_HP=[1,1.6,2.4,3.4],FOG_DMG=[1,1.2,1.4,1.6],FOG_ELITE=[0.1,0.2,0.35,0.5],FOG_ITEM=[0.03,0.06,0.1,0.16];
const fogRings=()=>masterOn('f_ring')?4:3;
const fogTime=()=>FOG_T*(masterOn('f_long')?1.4:1);
const fogShards=c=>atlasOf(c).shards||0;
// 0 = the ring around the mirror, -1 = outside the fog.
function fogRing(f,x,y){const d=Math.hypot(x-f.x,y-f.y);return f.state==='open'&&d<f.R?Math.min(fogRings()-1,Math.floor(d/FOG_RING)):-1;}
function fogEnd(f,msg){f.state='over';evFinish('fog');toast('The fog lifts',msg);playSfx('levelup');}
EVENTS.fog={name:'Ash Fog',ic:'🌫️',col:'#b8b0d0',
  make:()=>({state:'idle',t:0,R:0,left:0,boss:0,got:0}),
  label:f=>fogShards(G.char)>=FOG_FULL?'Touch the mirror: something waits':'Touch the Ash Mirror',
  use(f){f.done=true;f.state='open';f.R=60;f.t=0.5;f.left=fogTime();f.boss=fogShards(G.char)>=FOG_FULL?1:0;if(masterOn('f_gift')&&!f.boss)atlasOf(G.char).shards=Math.min(FOG_FULL,fogShards(G.char)+15);
    playSfx('shrine');playSfx('warn',0.3);burst(f.x,f.y-40,50,'#b8b0d0',260);G.shake=Math.max(G.shake,8);
    toast('The fog spreads',f.boss?'Your shards are whole. Something is coming through':'Walk deeper in for harder fights and better loot');},
  tick(f,dt){if(f.state!=='open')return;const p=G.p,max=FOG_RING*fogRings();
    f.R=Math.min(max,f.R+FOG_GROW*(masterOn('f_fast')?2:1)*dt);
    if(f.boss===1&&f.R>=FOG_RING*2){f.boss=2;evBoss('fog',f.x,f.y,'The Hollow Reflection',masterOn('f_twin')?36:26);}
    if(!f.boss){f.left-=dt;if(f.left<=0){fogEnd(f,f.got?`${f.got} fog shards · ${fogShards(G.char)}/${FOG_FULL}`:'No shards this time');return;}}
    const ring=fogRing(f,p.x,p.y);if(ring<0)return;
    f.t-=dt;if(f.t>0)return;f.t=FOG_EVERY;
    if(G.enemies.filter(e=>!e.dead&&e.evk==='fog').length>=FOG_CAP+(masterOn('f_crowd')?5:0))return;
    for(const e of evPack('fog',p.x,p.y,230,340,Math.random()<FOG_ELITE[ring]+(masterOn('f_elite')?0.1:0))){e.hp=e.maxHp=e.maxHp*FOG_HP[ring];e.dmg*=FOG_DMG[ring]*(masterOn('f_calm')?0.85:1);}},
  kill(f,e){const ring=fogRing(f,e.x,e.y);if(ring<0)return;const c=G.char,A=atlasOf(c);
    if(fogShards(c)<FOG_FULL&&Math.random()<0.5){const n=Math.min(FOG_FULL-fogShards(c),Math.round((ring+1)*(e.elite?3:1)*(masterOn('f_shard')?1.5:1)));
      A.shards=fogShards(c)+n;f.got+=n;floatText(e.x,e.y-30,`+${n} 🌫️`,'#cfc8e8',false);
      if(A.shards>=FOG_FULL)toast('Your fog shards are whole','The next Ash Mirror holds its boss');}
    if(Math.random()<FOG_ITEM[ring]*(masterOn('f_loot')?1.5:1))dropItem(e.x,e.y,rollDrop(c,PD()+1+ring,1+ring,ring>1?2:1,{act:dropAct(PD())}));
    if(Math.random()<FOG_ITEM[ring]*0.6*(masterOn('f_cur')?2:1))dropCurrency(e,'su');},
  bossTick(e,dt){e.evT=(e.evT??2.5)-dt;if(e.evT>0)return;e.evT=4.5;const p=G.p,a0=rand(0,TAU);
    affStrike(p.x,p.y,85,1.2,e.dmg*0.9,'#b8b0d0',()=>slowPlayer(0.3,1.5),'cres');
    for(let k=0;k<5;k++){const a=a0+k*TAU/5;affStrike(p.x+Math.cos(a)*185,p.y+Math.sin(a)*185,70,1.5,e.dmg*0.7,'#8a7ab8',null,'cres');}},
  bossDown(f,e){if(f&&f.state!=='open')return;if(f)f.state='over';if(!evFinish('fog'))return;sigDrop('fog',e);
    const c=G.char,d=PD(),uq=Math.random()<(masterOn('f_uniq')?0.8:0.6);atlasOf(c).shards=0;
    for(let k=0,n=masterOn('f_twin')?5:3;k<n;k++)dropItem(e.x+rand(-50,50),e.y+rand(-50,50),rollDrop(c,d+3,3,k===0&&uq?3:2,{act:dropAct(d),top:true}));
    dropCurrency(e,'boss');saveChar();toast('The fog lifts','The Hollow Reflection is broken');playSfx('levelup');},
  hud:f=>f.state!=='open'?'':f.boss?'🌫️ The Hollow Reflection':`🌫️ Fog ${Math.ceil(f.left)}s · ${fogRing(f,G.p.x,G.p.y)<0?'outside':'depth '+(fogRing(f,G.p.x,G.p.y)+1)} · ${fogShards(G.char)}/${FOG_FULL}`,
  floor(f,onScreen){if(f.state!=='open'||!onScreen(f.x,f.y,f.R))return;const t=G.time,n=Math.ceil(f.R/FOG_RING);
    for(let k=n-1;k>=0;k--){const R=Math.min(f.R,(k+1)*FOG_RING);ctx.beginPath();ctx.arc(f.x,f.y,R,0,TAU);ctx.fillStyle='#8f88a8';ctx.globalAlpha=0.09;ctx.fill();
      ctx.strokeStyle='#cfc8e8';ctx.lineWidth=2;ctx.globalAlpha=0.35;ctx.setLineDash([14,18]);ctx.lineDashOffset=t*(k%2?14:-14);ctx.stroke();ctx.setLineDash([]);}
    const S=sparkSprite('175,168,200');
    for(let k=0;k<26;k++){const a=k*2.4+t*0.06*(k%2?1:-1),d=f.R*Math.sqrt((k+0.5)/26),x=f.x+Math.cos(a)*d,y=f.y+Math.sin(a)*d;if(!onScreen(x,y,130))continue;
      ctx.globalAlpha=0.2+0.08*Math.sin(t+k);ctx.drawImage(S,x-130,y-90,260,180);}},
  draw(f){if(!G.explored[tileIdx(f.x,f.y)])return;const x=f.x,y=f.y,t=G.time,on=f.state!=='over',full=f.state==='idle'&&fogShards(G.char)>=FOG_FULL;
    ctx.save();ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.ellipse(x,y+10,30,10,0,0,TAU);ctx.fill();
    ctx.beginPath();ctx.ellipse(x,y-42,27,48,0,0,TAU);
    const g=ctx.createLinearGradient(x-27,y-90,x+27,y+6);g.addColorStop(0,on?'#e4def8':'#4a4652');g.addColorStop(0.5,on?'#6a6288':'#302e36');g.addColorStop(1,on?'#b8b0d0':'#3a3840');
    ctx.fillStyle=g;ctx.fill();ctx.lineWidth=5;ctx.strokeStyle='#4a3a24';ctx.stroke();ctx.lineWidth=1.5;ctx.strokeStyle='#d9b14a';ctx.stroke();
    if(on){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.5+0.25*Math.sin(t*2.5);ctx.drawImage(sparkSprite(full?'255,120,160':'175,168,220'),x-85,y-135,170,190);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
    if(f.state==='idle')evText(full?'🌫️ Ash Mirror: it is waiting':'🌫️ Ash Mirror',x,y-104,full?'#ff9ab8':'#cfc8e8',13);
    ctx.restore();}};
