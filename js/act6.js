'use strict';
// v1.0.276: Act VI, The Buried Ember: the finale. Three zones and the last hall, played at Act 5's depth (25) with
// tougher monsters, so the Endless Depths keep their numbering. Open on a difficulty once its Act 5 is beaten.
const A6={hp:1.35,dmg:1.15,xp:1.3};
const inAct6=()=>!!(G.zone&&ZONES[G.zone]&&ZONES[G.zone].act===6&&!G.inTown);
const act6Open=(c,d)=>(c.diffDone||0)>d;
// monsters.js makeEnemy
function act6Enemy(e){if(!inAct6())return;e.hp*=A6.hp;e.dmg*=A6.dmg;e.xp*=A6.xp;}
// ---------- the three new monsters (painted: an older monster's body, recoloured: art + hue, monart.js) ----------
Object.assign(ETYPES,{
  veilwalker:{name:'Veil Walker',r:14,hp:34,dmg:8,spd:84,range:330,cd:2.1,xp:20,col:'#7ad8c8',ai:'blink',drop:0.12,cost:1.5,shape:'robe',orb:'#9ffff0',art:'dustmage',hue:130,shot:{spd:270,col:'#9ffff0',n:3}},
  rootbound:{name:'Rootbound',r:24,hp:125,dmg:17,spd:66,range:25,cd:1.7,xp:38,col:'#8a5aa8',ai:'melee',drop:0.22,cost:2.5,heavy:1,regen:0.03,shape:'troll',art:'marshtroll',hue:200},
  glassling:{name:'Glass Penitent',r:15,hp:34,dmg:9,spd:122,range:16,cd:1.05,xp:13,col:'#d8a0ff',ai:'melee',drop:0.08,cost:1.2,split:1,shape:'shard',art:'shardling',hue:75}});
Object.assign(ELEM_OF,{veilwalker:['lres',1],rootbound:['pres',0.5],glassling:['cres',0.6]});
Object.assign(PAINT,{veilwalker:robe('#1a4a48','#7ad8c8','#9ffff0')});
// ---------- the zones ----------
Object.assign(ZONES,{
  a6z1:{act:6,depth:25,name:'The Glass Stair',sub:'Under the throne, the rock has melted into glass',layout:'canyon',theme:'a6glass',
    next:'a6z2',gate:'boss',boss:'mourner',su:[],density:1.3,roster:[['glassling',4],['veilwalker',2],['rootbound',1.2]]},
  a6z2:{act:6,depth:25,name:'The Root Choir',sub:'Something planted here has been singing for an age',layout:'caves',theme:'a6root',
    next:'a6z3',gate:'seals',boss:'chorister',su:[],density:1.4,roster:[['rootbound',2.6],['glassling',2.5],['veilwalker',1.6]]},
  a6z3:{act:6,depth:25,name:'The Buried Sky',sub:'A whole morning, shut underground',layout:'ruins',theme:'a6sky',
    next:'a6z4',gate:'boss',boss:'lanternbearer',su:['firstsexton'],density:1.5,roster:[['veilwalker',2.6],['rootbound',2],['glassling',2.6]]},
  a6z4:{act:6,depth:25,name:'The First Ember',sub:'What the Cinder King was set to guard',layout:'boss',next:null,gate:'actboss',final:'first',roster:[['veilwalker',2],['rootbound',2],['glassling',3]]}});
Object.assign(ZBOSS,{
  mourner:{name:'The Glass Mourner',r:28,hp:1.45,dmg:1.15,spd:78,moves:['coffin','bonecage']},
  chorister:{name:'The Choirmother',r:30,hp:1.6,dmg:1.15,spd:64,moves:['noose','pyres'],ranged:1},
  lanternbearer:{name:'The Last Lamplighter',r:30,hp:1.75,dmg:1.2,spd:74,moves:['meteor','hammer']}});
Object.assign(ZB_ELEM,{mourner:['cres',0.6],chorister:['pres',0.6],lanternbearer:['fres',0.6]});
{const tint=(base,col)=>(x,r,f)=>{ZB_PAINT[base](x,r,f);x.globalAlpha=0.38;x.fillStyle=col;x.beginPath();x.arc(0,0,r*0.95,0,TAU);x.fill();x.globalAlpha=1;};
  Object.assign(ZB_PAINT,{mourner:tint('wight','#d8a0ff'),chorister:tint('abbess','#7ad8c8'),lanternbearer:tint('lamplighter','#ffe0a0')});}
Object.assign(SUPERU,{firstsexton:{name:'The First Sexton, Who Buried the Sun',base:'rootbound',affs:['shielded','vampiric'],hp:6}});
// The three zones' looks are at the end of acts.js (dunart.js paints every theme that exists when it loads).
// ---------- The First Ember ----------
const DAWN='#ffe6a0';
ARCH.first={name:'The First Ember',sub:'It was buried alive, and it remembers who held the spade',look:4,hp:15,dmg:1.05,pace:0.85,spd:0.95,elem:['fres',0.6],enrage:'breaks open!',phaseAt:[0.66,0.33],
  vs:{warden:[1,'It has never seen your like'],arcanist:[1,'It has never seen your like'],ranger:[1,'It has never seen your like']},loot:{n:6,rare:3,unique:1,ilvl:8,gold:350},
  phases:[
    {name:'The Shell Cracks',enter(e){shieldAdds(e,'glassling',3,'Shard of the Shell',1.6);toast('The shell cracks','Break its shards to reach it');}},
    {name:'Daybreak',enter(e){e.arena={x:e.homeX,y:e.homeY,r:520,min:250,rate:10};toast('Daybreak','Stay inside the ring');},tick(e,dt){e.dbT=(e.dbT??1.5)-dt;if(e.dbT<=0){e.dbT=1.5;const [x,y]=Math.random()<0.5?[G.p.x,G.p.y]:near(230);groundStrike(e,x,y,68,1.2,e.dmg,DAWN,()=>addEHaz(x,y,50,3,e.dmg*0.25,'fire'));}}}],
  moves:[
    {name:'Buried Light',snd:'slam',w:3,cd:1.4,fn(e){e.busy=1.2;const p=G.p,x=p.x,y=p.y,a0=rand(0,TAU);for(let k=0;k<5;k++)groundStrike(e,x+Math.cos(a0+k*TAU/5)*140,y+Math.sin(a0+k*TAU/5)*140,66,1.1,e.dmg*1.2,DAWN);
      bossLater(e,0.75,()=>groundStrike(e,x,y,78,1.1,e.dmg*1.35,'#ff9a3a'));}},
    {name:'Root Lances',snd:'line',w:3,cd:1.4,big:1,fn(e){const n=e.phase?5:3,a=Math.atan2(G.p.y-e.y,G.p.x-e.x);bigAttack(e,1.3,()=>{const once={};for(let k=0;k<n;k++)lineStrike(e,e.x,e.y,a+(k-(n-1)/2)*0.36,560,48,1.3,BIG(e)*0.85,'#7ad8c8',once);});}},
    {name:'First Dawn',snd:'room',w:2,cd:1.8,big:1,fn(e){bigAttack(e,1.8,()=>{e.tele={r:240,col:DAWN};toast('First Dawn','Get away from it');},()=>{if(dist(e,G.p)<240+G.p.r&&!G.p.dodge)dmgPlayer(BIG(e)*1.15,e);
      G.shake=Math.max(G.shake,16);fxExplosion(e.x,e.y,260,DAWN);},1.8);}},
    {name:'The Sky Falls',snd:'room',w:2,cd:2,big:1,ph:2,fn(e){const S=[];for(let k=0;k<3;k++){const a=rand(0,TAU)+k*TAU/3,r=rand(120,230);S.push({x:e.x+Math.cos(a)*r,y:e.y+Math.sin(a)*r});}
      bigAttack(e,2.6,()=>{toast('The sky falls','Hide in a shadow');G.fx.push({type:'eclipse',S,t:0,max:2.6,r:78});},()=>{const p=G.p;if(!p.dodge&&!S.some(s=>Math.hypot(p.x-s.x,p.y-s.y)<78+p.r*0.5))dmgPlayer(BIG(e)*1.35,e);
        G.shake=Math.max(G.shake,18);G.hitStop=0.1;fxExplosion(e.x,e.y,280,DAWN);},2.6);}},
    {name:'Cinder Litany',w:3,cd:1.3,fn(e){e.wind=0.8;e.tele={r:e.r+40,col:DAWN};e.act=()=>{const off=rand(0,TAU);ring(e,22,200,DAWN,e.dmg*0.45,7,off,4);if(e.phase)bossLater(e,0.55,()=>ring(e,22,200,'#ff9a3a',e.dmg*0.45,7,off+Math.PI,4));};}}]};
// zones.js startZone: the last hall is Act 5's boss room, repainted, with its own boss
function finalArena(Z){const b=G.enemies.find(e=>e.type==='boss');G.zoneTheme='a6sky';
  if(b){const s=makeArchBoss(Z.final,b.x,b.y,G.depth);G.enemies.splice(G.enemies.indexOf(b),1,s);G.boss=s;}renderMap();}
// ---------- signature drops (lootworth.js) ----------
Object.assign(UNIQUES,{
  buriedember:{name:'The Buried Ember',type:'amulet',cls:null,act:5,boss:'first',strong:1,pw:['coreFlare','bloodrage']},
  sextonspade:{name:"The Sexton's Signet",type:'ring',cls:null,act:5,boss:'first',pw:['soulHarvest','ignite']},
  daybreak:{name:'Daybreak Treads',type:'boots',cls:null,act:5,boss:'first',pw:['cometDash','lastBreath']}});
SIG_BOSSES.push({k:'first',name:'The First Ember',where:'Act VI, the last hall',ch:0.6});
// pinnacle.js archDown, when it falls
const A6_END=`At the bottom of everything there was a child of the sun, buried alive so the world above could have its forges.<br>
The Cinder King was never its master. He was its jailer, and every act of fire you crossed was heat leaking from its grave.<br>
You open the last door. It does not burn you. It rises, past the Core, past the ice and the marsh and the crypts,<br>
and over Gravewatch, for the first time in a thousand years, <b style="color:${DAWN}">it is morning</b>.`;
function act6Won(e){const c=G.char;(c.a6||(c.a6={}))[c.diff||0]=1;sigDrop('first',e);saveChar();
  setTimeout(()=>{if(G.char!==c||!G.p||G.p.dead)return;$('winAct').textContent='THE BURIED EMBER';$('winSub').innerHTML=A6_END;$('winGo').textContent='Continue';
    $('winStats').innerHTML=[['Hero',`${esc(c.name)}, Level ${lvlLabel(c)} ${titleOf(c)}`],['Monsters slain',c.kills||0],['Deaths',c.deaths||0]].map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join('');
    $('winOv').classList.remove('hidden');releaseInputs();setPause();},1800);}
// waystone.js renderWay: the sixth row, only where it is open
function act6Way(c,wd,same){if(!act6Open(c,wd))return '';const S=diffState(c,wd),W=(S.wps||[]).concat(sharedWps(c,wd)),Zs=S.zst||{};
  let h=`<div class="wayrow"><div class="wayn" style="color:${DAWN}">VI · The Buried Ember</div><div class="wayb">`;
  for(const z of actZones(6)){const Z=ZONES[z],boss=Z.layout==='boss',on=z==='a6z1'||(boss?!!(Zs.a6z3&&Zs.a6z3.boss):W.includes(z));
    h+=`<div class="btn sm${on?'':' dis'}${same&&G.zone===z?' here':''}" data-z="${z}">${esc(Z.name)}${boss?' 💀':''}</div>`;}
  return h+'</div></div>';}
