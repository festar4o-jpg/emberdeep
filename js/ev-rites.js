'use strict';
// Blood Rites (v1.0.265): a few altars in one map. Each is a short fight under a curse and pays tribute (c.mapRun.tribute).
// Once the map boss is down a shop opens by the way out: six offers, one paid reroll. Leaving the map loses what is unspent.
// The shop window (evShop) is shared with the relic merchant (ev-relics.js).
const RITE_N=[3,4],RITE_PAY=100,RITE_REROLL=100;
const RITE_CURSES={
  hard:{t:'They deal 30% more damage',pay:1,mod:e=>{e.dmg*=1.3;}},
  tough:{t:'They have 60% more Life',pay:1.2,mod:e=>{e.hp=e.maxHp=e.maxHp*1.6;}},
  fast:{t:'They are 30% faster',pay:1.1,mod:e=>{e.spd*=1.3;e.cdMul=(e.cdMul||1)/1.2;}},
  many:{t:'A second champion pack joins them',pay:1.4,mod:()=>{}}};
const riteAlive=f=>G.enemies.some(e=>!e.dead&&e.evk==='rites'&&e.rite===f.id);
function ritePaid(f){const r=G.char.mapRun,S=r.ev.rites;f.state='done';S.n=(S.n||0)+1;
  const v=Math.round(RITE_PAY*RITE_CURSES[f.curse].pay*(masterOn('r_pay')?1.3:1));r.tribute=(r.tribute||0)+v;
  if(masterOn('r_heal'))G.p.hp=G.stats.life;
  if(masterOn('r_omen')&&Math.random()<0.25)G.loot.push({x:f.x,y:f.y+40,cur:'om_'+pick(Object.keys(OMENS)),t:0});
  floatText(f.x,f.y-50,`+${v} tribute`,'#ff7080',false);burst(f.x,f.y,40,'#e03040',240);playSfx('unique');
  if(masterOn('r_loot'))dropItem(f.x,f.y+40,rollDrop(G.char,PD()+2,2,2,{act:dropAct(PD())}));
  if(S.n>=S.total)evFinish('rites');else saveChar();
  toast(`Rite ${S.n}/${S.total}`,`${r.tribute} tribute. Spend it after the map boss falls`);}
function riteOffers(){const c=G.char,d=PD(),k=masterOn('r_cheap')?0.8:1,oms=shuffle(Object.keys(OMENS)),curs=shuffle(['crown','shard','cinder','tear','ash','star']);
  const item=(min,price)=>{let it=rollDrop(c,d+2,3,min,{act:dropAct(d),top:true});for(let j=0;j<40&&min===2&&it.rarity!==2;j++)it=rollDrop(c,d+2,0,2,{act:dropAct(d)});return {t:'item',it,price:Math.round(price*k)};};
  const out=[0,1].map(i=>({t:'cur',k:'om_'+oms[i],n:1,price:Math.round(120*k)}));
  for(let i=0;i<2;i++){const key=curs[i];out.push({t:'cur',k:key,n:key==='star'?1:masterOn('r_cur')?5:3,price:Math.round((key==='star'?220:90)*k)});}
  out.push(item(2,150));out.push(Math.random()<(masterOn('r_uniq')?0.5:0.25)?item(3,400):item(2,150));return out;}
function riteBuy(i){const c=G.char,r=c.mapRun,o=r&&r.shop&&r.shop[i];if(!o||o.sold||(r.tribute||0)<o.price)return false;
  if(o.t==='item'){if(c.bag.length>=30){toast('Bag is full','Salvage items in 🎒');return false;}c.bag.push(o.it);noteSetPiece(o.it);}else curAdd(o.k,o.n);
  o.sold=true;r.tribute-=o.price;playSfx('unique');saveChar();return true;}
const riteRerollCost=()=>masterOn('r_free')?0:RITE_REROLL;
function riteReroll(){const r=G.char.mapRun;if(!r||!r.shop||r.rerolls>=(masterOn('r_reroll')?2:1)||(r.tribute||0)<riteRerollCost())return false;
  r.tribute-=riteRerollCost();r.rerolls=(r.rerolls||0)+1;r.shop=riteOffers();playSfx('chime');saveChar();return true;}
EVENTS.rites={name:'Blood Rites',ic:'🩸',col:'#e03040',
  // altars still to do: a map that is built again doesn't bring the paid ones back
  count(){const S=G.char.mapRun.ev.rites;if(!S.total){S.total=randi(...RITE_N)+(masterOn('r_more')?1:0);if(masterOn('r_start')){const r=G.char.mapRun;r.tribute=(r.tribute||0)+100;}}return S.total-(S.n||0);},
  make:(q,part)=>part==='shop'?{state:'shop',r:30}:{state:'idle',id:part,curse:pick(Object.keys(RITE_CURSES)),sure:false},
  label:f=>f.state==='shop'?`Blood shop · ${G.char.mapRun&&G.char.mapRun.tribute||0} tribute`:f.sure?'Tap again to begin':'Blood altar',
  use(f){if(f.state==='shop'){evShop('rites');return;}
    if(!f.sure){f.sure=true;toast('Blood altar',`${RITE_CURSES[f.curse].t}. Win the fight for tribute. Tap again to begin.`,true);playSfx('click');return;}
    f.done=true;f.state='fight';playSfx('shrine');playSfx('warn',0.3);G.shake=Math.max(G.shake,8);
    const L=evPack('rites',f.x,f.y,130,230,false).concat(evPack('rites',f.x,f.y,130,230,true));
    if(f.curse==='many')L.push(...evPack('rites',f.x,f.y,130,230,true));
    for(const e of L){e.rite=f.id;RITE_CURSES[f.curse].mod(e);if(masterOn('r_weak'))e.dmg*=0.85;}},
  tick(f){if(f.state==='fight'&&!riteAlive(f))ritePaid(f);},
  // every frame in a map that rolled rites, also with no altar left: the shop opens once the map boss is down
  mapTick(r){if(!r.done||!(r.tribute>0)||G.feats.some(f=>f.kind==='ev'&&f.state==='shop'))return;
    const P=G.portal||G.p,q=evSpot(P.x,P.y,70,130,26);G.feats.push(evFeat('rites',q,'shop'));toast('The blood shop is open','By the way out. Unspent tribute is lost when you leave');},
  hud(f){if(f.state!=='fight')return '';return `🩸 ${G.enemies.filter(e=>!e.dead&&e.evk==='rites'&&e.rite===f.id).length} left`;},
  floor(f,onScreen){if(f.state!=='fight'||!onScreen(f.x,f.y,260))return;ctx.beginPath();ctx.arc(f.x,f.y,240,0,TAU);ctx.fillStyle='#a01020';ctx.globalAlpha=0.12;ctx.fill();ctx.strokeStyle='#ff4050';ctx.lineWidth=2;ctx.globalAlpha=0.6;ctx.stroke();},
  draw(f){if(!G.explored[tileIdx(f.x,f.y)])return;const x=f.x,y=f.y,t=G.time,lit=f.state!=='done',g=0.6+0.4*Math.sin(t*(f.state==='fight'?5:2));
    ctx.save();ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.ellipse(x,y+12,38,13,0,0,TAU);ctx.fill();
    if(!propArt(ctx,'altar',x,y+14,1.3)){ctx.fillStyle='#3b3438';ctx.fillRect(x-30,y-24,60,36);}
    if(lit){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=g*0.75;ctx.drawImage(sparkSprite('230,30,40'),x-46,y-58,92,66);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
    if(f.state==='shop')evText('🩸 Blood shop',x,y-56,'#ff7080',13);
    else if(f.state==='idle'){evText('🩸 Blood altar',x,y-70,'#ff7080',12);evText(RITE_CURSES[f.curse].t,x,y-56,'#ff9aa0',10);}
    ctx.restore();}};
// ---------- the shop window ----------
let shopKind=null,shopSel=0;
const EV_SHOPS={rites:{title:'🩸 Blood shop',
  sub:()=>`${G.char.mapRun.tribute||0} tribute · what you don't spend is lost when you leave the map`,
  offers(){const r=G.char.mapRun;if(!r.shop){r.shop=riteOffers();r.rerolls=0;saveChar();}return r.shop;},
  price:o=>`${o.price} tribute`,can:o=>!o.sold&&(G.char.mapRun.tribute||0)>=o.price,buy:riteBuy,
  extra(){const r=G.char.mapRun;return r.rerolls>=(masterOn('r_reroll')?2:1)?'':`<div class="btn sm${(r.tribute||0)<riteRerollCost()?' dis':''}" id="evReroll">New offers · ${riteRerollCost()} tribute</div>`;}}};
function evShop(kind){shopKind=kind;shopSel=0;$('evOv').classList.remove('hidden');renderEvShop();setPause();}
function closeEvShop(){$('evOv').classList.add('hidden');shopKind=null;setPause();}
function evOfferName(o){if(o.t==='item')return {ic:'◈',col:itCol(o.it),name:o.it.name,desc:''};if(o.t==='cur'){const C=CURS[o.k];return {ic:C.ic,col:C.col,name:C.name+(o.n>1?` ×${o.n}`:''),desc:C.desc};}return o;}
function renderEvShop(){const S=EV_SHOPS[shopKind];if(!S)return;const L=S.offers();if(!L[shopSel])shopSel=0;
  $('evTitle').textContent=S.title;$('evSub').textContent=S.sub();
  $('evList').innerHTML=L.map((o,i)=>{const N=evOfferName(o);return `<div class="slot${S.can(o)?' cur-ok':' unk'}${i===shopSel?' sel':''}" data-of="${i}"${i===shopSel?' style="outline:2px solid var(--gold)"':''}><div class="ic" style="color:${N.col}">${N.ic}</div><div class="info"><b style="color:${N.col}">${esc(N.name)}</b><div class="fdim">${o.sold?'Sold':S.price(o)}</div></div></div>`;}).join('')+S.extra();
  const o=L[shopSel];let h='';
  if(o){const N=evOfferName(o);h=`<div class="row" style="margin:0 0 6px"><div class="btn${S.can(o)?'':' dis'}" id="evBuy">${o.sold?'Sold':'Buy · '+S.price(o)}</div></div>`+(o.t==='item'?tipCard(o.it,G.char):`<b style="color:${N.col}">${esc(N.name)}</b><p>${esc(N.desc)}</p>`);}
  $('evInfo').innerHTML=h;
  $('evList').querySelectorAll('[data-of]').forEach(el=>el.onclick=()=>{shopSel=+el.dataset.of;renderEvShop();});
  if($('evReroll'))$('evReroll').onclick=()=>{if(riteReroll())renderEvShop();};
  if($('evBuy'))$('evBuy').onclick=()=>{if(S.buy(shopSel)){refreshStats();renderInv();renderEvShop();}};}
tap('evClose',closeEvShop);
