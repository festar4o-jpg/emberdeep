'use strict';
// v1.0.179: a hired fighter (one per hero, c.comp = {name, gear:{weapon, body, helm}}, hired in town from the Pouch screen
// for gold). It follows you, runs at the nearest enemy and strikes it with your weapon damage (like the Ranger's wolf), takes
// hits and falls after a while (back after COMP_REVIVE seconds or in town). Gear you give it makes it stronger:
//   score  = (item level + 8 x tier) x (1 + 0.3 x rarity) / 200
//   damage = 0.4 x (1 + 1.5 x weapon score) of your hit        life = your Life x (0.35 + 0.4 x (body + helm score))
// It is drawn with plain shapes, not painted art (a stand-in until it gets a painted look).
const COMP_SLOTS=['weapon','body','helm'],COMP_REVIVE=20,COMP_BITE=1.2,COMP_LEASH=260,COMP_FAR=620,COMP_SPD=205,COMP_NAMES=['Mira','Garrick','Sefa','Dunn','Ilse','Torren'];
const compCost=c=>Math.round(200+c.lvl*120);
const compScore=it=>it?(it.ilvl+8*(it.tier||1))*(1+0.3*(it.rarity||0))/200:0;
function compStats(c){const g=c.comp.gear,w=compScore(g.weapon),a=compScore(g.body)+compScore(g.helm);return {m:0.4*(1+1.5*w),life:Math.round(G.stats.life*(0.35+0.4*a)),w,a};}
function compInit(c){G.comp=null;if(!c.comp||typeof c.comp!=='object'||!c.comp.gear)return;for(const s of COMP_SLOTS)if(c.comp.gear[s])try{c.comp.gear[s]=migrateItem(c.comp.gear[s]);}catch(e){}}
function compHire(){const c=G.char;if(c.comp||c.gold<compCost(c))return false;c.gold-=compCost(c);c.comp={name:pick(COMP_NAMES),gear:{weapon:null,body:null,helm:null}};G.comp=null;saveChar();return true;}
// Gear in: the bag item goes into the slot of its type, the old piece back to the bag. Out: back to the bag.
function compGive(it){const c=G.char;if(!c.comp||!COMP_SLOTS.includes(it.slot)||it.rarity===4)return false;const old=c.comp.gear[it.slot],i=c.bag.indexOf(it);if(i<0)return false;
  c.bag.splice(i,1);c.comp.gear[it.slot]=it;if(old)c.bag.push(old);G.comp=null;saveChar();return true;}
function compTake(slot){const c=G.char;if(!c.comp||!c.comp.gear[slot]||c.bag.length>=BAG_SIZE)return false;c.bag.push(c.comp.gear[slot]);c.comp.gear[slot]=null;G.comp=null;saveChar();return true;}
function compDismiss(){const c=G.char;if(!c.comp)return;for(const s of COMP_SLOTS)if(c.comp.gear[s]&&c.bag.length<BAG_SIZE){c.bag.push(c.comp.gear[s]);c.comp.gear[s]=null;}
  if(COMP_SLOTS.some(s=>c.comp.gear[s]))return false;c.comp=null;G.comp=null;saveChar();return true;}
function compTick(dt){const c=G.char,p=G.p;if(!c||!p||!c.comp||p.dead)return;const S=compStats(c);let m=G.comp;
  if(!m){m=G.comp={kind:'merc',x:p.x-30,y:p.y+10,r:13,hp:S.life,maxHp:S.life,face:0,bite:0,walk:0,hurt:0,dead:false,back:0};}
  if(m.dead){m.back-=dt;if(m.back<=0||G.inTown){m.dead=false;m.hp=m.maxHp=S.life;m.x=p.x;m.y=p.y;}return;}
  if(m.maxHp!==S.life){const k=m.hp/m.maxHp;m.maxHp=S.life;m.hp=S.life*k;}
  m.hurt=Math.max(0,m.hurt-dt);m.bite-=dt;m.hp=Math.min(m.maxHp,m.hp+m.maxHp*0.02*dt);
  const dp=Math.hypot(p.x-m.x,p.y-m.y);if(dp>COMP_FAR||G.inTown&&dp>200){m.x=p.x;m.y=p.y;}
  const t=G.inTown?null:nearest(p.x,p.y,COMP_LEASH);let gx=p.x+Math.cos(p.face+2.4)*40,gy=p.y+Math.sin(p.face+2.4)*40;
  if(t){const reach=t.r+m.r+8,d=Math.hypot(t.x-m.x,t.y-m.y);gx=t.x;gy=t.y;m.face=Math.atan2(t.y-m.y,t.x-m.x);
    if(d<=reach){gx=m.x;gy=m.y;if(m.bite<=0){m.bite=COMP_BITE/(1+(G.stats.aspd||0)/200);m.swing=0.25;const sk=G.sk;G.sk=3;hitEnemy(t,S.m,{weapon:true,kb:20});G.sk=sk;burst(t.x,t.y,4,'#d8d0c0',90);}}}
  const dx=gx-m.x,dy=gy-m.y,dd=Math.hypot(dx,dy);if(dd>8){const st=Math.min(dd,COMP_SPD*(t?1.1:dp>120?1.3:1)*dt);moveEnt(m,dx/dd*st,dy/dd*st);m.walk+=st;if(!t)m.face=Math.atan2(dy,dx);}
  m.swing=Math.max(0,(m.swing||0)-dt);
  for(const e of G.enemies){if(e.dead||e.hidden||!e.aggro||!(e.dmg>0))continue;if(Math.hypot(e.x-m.x,e.y-m.y)>e.r+m.r+8)continue;
    e.compT=(e.compT||0)-dt;if(e.compT<=0){e.compT=(ETYPES[e.type].cd||1.4)*1.3;m.hp-=e.dmg*0.6;m.hurt=0.15;if(m.hp<=0)break;}}
  if(m.hp<=0){m.dead=true;m.back=COMP_REVIVE;burst(m.x,m.y,16,'#8a8070',180);floatText(m.x,m.y-20,c.comp.name+' falls','#c8b088',false);}}
// Drawn with shapes: shadow, legs, body (armour shade from its gear), head, a sword that swings when it strikes, name.
function drawMerc(m){if(m.dead)return;const c=G.char,x=ctx,g=c.comp.gear,sh=Math.min(1,0.35+compStats(c).a*0.5),st=Math.sin(m.walk/9)*3;
  x.save();x.fillStyle='rgba(0,0,0,.35)';x.beginPath();x.ellipse(m.x,m.y+2,12,5,0,0,TAU);x.fill();
  x.translate(m.x,m.y);if(m.hurt>0)x.globalAlpha=0.6;
  x.fillStyle='#3a3228';x.fillRect(-6,-14,5,14+st);x.fillRect(1,-14,5,14-st);
  x.fillStyle=`rgb(${Math.round(90+90*sh)},${Math.round(95+85*sh)},${Math.round(105+80*sh)})`;x.fillRect(-9,-34,18,22);
  x.fillStyle='#d8b890';x.beginPath();x.arc(0,-40,6,0,TAU);x.fill();
  x.fillStyle=g.helm?'#aab0b8':'#6a4a30';x.beginPath();x.arc(0,-42,6.5,Math.PI,TAU);x.fill();
  const a=Math.cos(m.face)>=0?1:-1,sw=m.swing>0?Math.sin((1-m.swing/0.25)*Math.PI)*1.4:0.2;x.strokeStyle=g.weapon?'#e0e4ea':'#8a7a62';x.lineWidth=3;
  x.beginPath();x.moveTo(a*8,-26);x.lineTo(a*(8+16*Math.cos(sw)),-26-16*Math.sin(sw)-4);x.stroke();
  x.globalAlpha=1;x.font='bold 10px Georgia';x.textAlign='center';x.lineWidth=3;x.strokeStyle='#000';x.fillStyle='#e8d8b0';x.strokeText(c.comp.name,0,-54);x.fillText(c.comp.name,0,-54);
  const f=m.hp/m.maxHp;x.fillStyle='#300';x.fillRect(-14,-51,28,3);x.fillStyle='#5ac85a';x.fillRect(-14,-51,28*Math.max(0,f),3);x.restore();}
// ---------- the screen ----------
function renderComp(){const c=G.char,H=$('compBody');
  if(!c.comp){const ok=c.gold>=compCost(c);H.innerHTML=`<p class="sub">A sellsword will fight at your side and wear the gear you give them.</p><div class="btn wide${ok?'':' dis'}" id="compHire">Hire for ${compCost(c)} gold</div>${ok?'':'<p class="fdim">Not enough gold</p>'}`;
    $('compHire').onclick=()=>{if(compHire()){toast(c.comp.name+' joins you','Give them gear from your bag');renderComp();}};return;}
  const S=compStats(c),slotRow=s=>`<div class="slot"><div class="info"><b>${s[0].toUpperCase()+s.slice(1)}</b><div>${c.comp.gear[s]?esc(c.comp.gear[s].name)+' <span class="fdim">(ilvl '+c.comp.gear[s].ilvl+')</span>':'<span class="fdim">empty</span>'}</div></div>${c.comp.gear[s]?`<div class="btn sm" data-take="${s}">Take back</div>`:''}</div>`;
  const bag=c.bag.filter(it=>COMP_SLOTS.includes(it.slot)&&it.rarity!==4);
  H.innerHTML=`<h3 style="margin:0">${esc(c.comp.name)}</h3><div class="fdim">Life ${S.life} · hits for ${Math.round(S.m*100)}% of your weapon hit</div>${COMP_SLOTS.map(slotRow).join('')}
    <b style="color:var(--gold)">From your bag</b><div>${bag.length?bag.map((it,i)=>`<div class="btn sm" data-give="${c.bag.indexOf(it)}">${esc(it.name)}</div>`).join(' '):'<span class="fdim">No weapons, body armour or helms in your bag</span>'}</div>
    <div class="btn sm red" id="compBye" style="margin-top:10px">Dismiss</div>`;
  H.querySelectorAll('[data-take]').forEach(b=>b.onclick=()=>{if(!compTake(b.dataset.take))toast('Bag is full','');renderComp();});
  H.querySelectorAll('[data-give]').forEach(b=>b.onclick=()=>{compGive(c.bag[+b.dataset.give]);renderComp();});
  let armed=false;$('compBye').onclick=()=>{if(!armed){armed=true;$('compBye').textContent='Dismiss? Tap again';return;}if(!compDismiss())toast('Bag is full','Make room for their gear first');renderComp();};}
function openComp(){if(!G.char||!G.inTown){toast('Only in town','');return;}$('compOv').classList.remove('hidden');renderComp();setPause();}
tap('compBtn',openComp);tap('compClose',()=>{$('compOv').classList.add('hidden');setPause();});
