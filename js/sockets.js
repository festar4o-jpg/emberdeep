'use strict';
// Sockets, gems, runes and Runebinds.
// Items can drop with sockets (bigger items hold more). Gems (6 kinds × 5 qualities) give a different stat in a weapon,
// in armor (everything else that isn't jewelry) and in jewelry; three of a kind combine into the next quality in town.
// Runes drop rarely; socketing runes in a recipe's order into a white item with exactly that many sockets forges a
// Runebind. Gems and runes live in a per-character pouch (counts, not bag slots); the Runebind book is shared by all
// characters and reveals a recipe's runes as you find them.

// ---------- sockets ----------
const SOCKET_MAX={body:4,shield:3,helm:2,focus:2,boots:2,gloves:1,belt:1,amulet:1,ring:1};
const maxSockets=it=>it.slot==='weapon'?(is2h(it)?4:3):SOCKET_MAX[it.slot]||0;
const SOCKET_CHANCE=[0.3,0.3,0.15,0.1]; // by rarity
// 0 sockets, or 1..max with fewer sockets more likely.
function rollSockets(it){const mx=maxSockets(it);if(!mx||Math.random()>=(SOCKET_CHANCE[it.rarity]||0))return 0;
  let r=Math.random()*mx*(mx+1)/2;for(let n=1;n<=mx;n++){r-=mx-n+1;if(r<0)return n;}return 1;}
const freeSockets=it=>(it.sockets||0)-(it.socketed?it.socketed.length:0);
const hostOf=it=>it.slot==='weapon'?'w':it.slot==='ring'||it.slot==='amulet'?'j':'a';
const HOST_NAME={w:'Weapon',a:'Armor',j:'Jewelry'};

// ---------- gems and runes ----------
const GQ=['Chipped','Flawed','','Flawless','Perfect'];
const GEMS={ // [stat, value per quality] in a weapon (w), armor (a) and jewelry (j)
  ruby:{name:'Ruby',col:'#e0303a',w:['dmg',[4,7,10,14,18]],a:['life',[10,20,35,55,80]],j:['loh',[1,2,3,5,7]]},
  sapphire:{name:'Sapphire',col:'#3a7aff',w:['spell',[4,7,10,14,18]],a:['res',[5,9,14,20,28]],j:['cdr',[1,2,3,4,6]]},
  topaz:{name:'Topaz',col:'#f2c030',w:['crit',[1,1.5,2.5,3.5,5]],a:['block',[1,1.5,2,3,4]],j:['critd',[5,9,14,20,28]]},
  emerald:{name:'Emerald',col:'#2fc060',w:['aspd',[2,4,6,8,11]],a:['move',[1,2,3,4,6]],j:['aspd',[1,2,3,5,7]]},
  diamond:{name:'Diamond',col:'#dff2ff',w:['critd',[6,10,16,24,32]],a:['armor',[5,12,22,35,50]],j:['life',[6,12,20,30,45]]},
  skull:{name:'Skull',col:'#d8ccb0',w:['loh',[1,2,4,6,9]],a:['regen',[0.5,1,2,3,5]],j:['res',[4,7,11,16,22]]}
};
const GEM_KEYS=Object.keys(GEMS);
// Runes, rarest last; a rune gives the same stat in any item.
const RUNES={ash:{name:'Ash',k:'life',v:15},vel:{name:'Vel',k:'dmg',v:5},ith:{name:'Ith',k:'armor',v:15},kor:{name:'Kor',k:'crit',v:2},
  sol:{name:'Sol',k:'regen',v:2},mor:{name:'Mor',k:'loh',v:3},zen:{name:'Zen',k:'cdr',v:4},rhu:{name:'Rhu',k:'aspd',v:6},
  thal:{name:'Thal',k:'critd',v:15},vex:{name:'Vex',k:'move',v:6}};
const RUNE_KEYS=Object.keys(RUNES);
// A socketed or pouched stone: {g, q} for a gem, {r} for a rune.
const stoneName=s=>s.g?(GQ[s.q-1]?GQ[s.q-1]+' ':'')+GEMS[s.g].name:RUNES[s.r].name+' Rune';
const stoneCol=s=>s.g?GEMS[s.g].col:'#ffd36b';
function stoneStat(s,host,cls=G.char&&G.char.cls){if(s.r)return {k:spdKey(RUNES[s.r].k,cls),v:RUNES[s.r].v};const [k,vs]=GEMS[s.g][host];return {k:spdKey(k,cls),v:vs[s.q-1]};} // Emerald, Rhu: Cast Speed for the Arcanist
const statText=a=>AFF[a.k].t.replace('{v}',AFF[a.k].dec?(+a.v).toFixed(1):a.v);
function stoneSvg(s){
  if(s.r)return `<svg class="icn" viewBox="0 0 32 32"><rect x="7" y="4" width="18" height="24" rx="5" fill="#5d6168" stroke="#2f3236" stroke-width="1.5"/><text x="16" y="21.5" font-size="13" text-anchor="middle" fill="#ffd36b" font-family="Georgia,serif">${RUNES[s.r].name[0]}</text></svg>`;
  const col=GEMS[s.g].col,z=7+s.q*1.7;
  if(s.g==='skull')return `<svg class="icn" viewBox="0 0 32 32"><circle cx="16" cy="${16-z*0.15}" r="${z*0.8}" fill="${col}" stroke="#5a5040" stroke-width="1.3"/><rect x="${16-z*0.45}" y="${16+z*0.45}" width="${z*0.9}" height="${z*0.5}" rx="1.5" fill="${col}" stroke="#5a5040"/><circle cx="${16-z*0.32}" cy="${16-z*0.1}" r="${z*0.2}" fill="#2a2418"/><circle cx="${16+z*0.32}" cy="${16-z*0.1}" r="${z*0.2}" fill="#2a2418"/></svg>`;
  return `<svg class="icn" viewBox="0 0 32 32"><path d="M16 ${16-z}L${16+z*0.8} ${16-z*0.25}L16 ${16+z}L${16-z*0.8} ${16-z*0.25}Z" fill="${col}" stroke="#00000088" stroke-width="1.2"/><path d="M16 ${16-z}L${16+z*0.4} ${16-z*0.25}L16 ${16+z*0.2}L${16-z*0.4} ${16-z*0.25}Z" fill="#ffffff55"/></svg>`;}

// ---------- Runebinds ----------
// type: the item type; runes: the order to socket them in (the item needs exactly that many sockets).
// bonus: [affix, multiplier] rolled at the item's level when forged; pw: unique powers it also grants.
const RUNEBINDS={
  kindle:{name:'Kindle',type:'weapon',runes:['ash','vel'],bonus:[['dmg',2],['life',1]]},
  bulwark:{name:'Bulwark',type:'shield',runes:['ith','ash'],bonus:[['armor',2],['block',1.5],['life',1.5]]},
  wayfarer:{name:'Wayfarer',type:'boots',runes:['vel','sol'],bonus:[['move',2],['regen',2]]},
  clockwork:{name:'Clockwork',type:'helm',runes:['zen','rhu'],bonus:[['cdr',2],['aspd',2]]},
  keenEdge:{name:'Keen Edge',type:'weapon',runes:['kor','vel','kor'],bonus:[['crit',2],['critd',2],['dmg',1.5]]},
  stoneskin:{name:'Stoneskin',type:'body',runes:['ith','sol','ith'],bonus:[['armor',3],['life',2],['regen',1.5]]},
  bloodpact:{name:'Bloodpact',type:'weapon',runes:['mor','ash','mor'],bonus:[['loh',3],['life',2]],pw:['bloodrage']},
  pyre:{name:'Pyre',type:'body',runes:['sol','mor','vex','ash'],bonus:[['life',2.5],['regen',2]],pw:['ignite']},
  tempest:{name:'Tempest',type:'weapon',runes:['rhu','thal','kor','rhu'],bonus:[['aspd',2.5],['critd',2],['crit',1.5]],pw:['stormbeat']},
  cometwake:{name:'Cometwake',type:'weapon',runes:['thal','zen','vex','thal'],bonus:[['dmg',2.5],['spell',2.5],['cdr',1.5]],pw:['cometDash']}
};
const RB_TYPE={weapon:'Weapon',shield:'Shield',boots:'Boots',helm:'Helm',body:'Body Armor'};
// Forges the item if its runes, in order, match a recipe for its type (white items with every socket filled only).
function checkRunebind(it){
  if(it.rarity!==0||it.rb||freeSockets(it)!==0||!it.socketed||!it.socketed.length)return null;
  const seq=it.socketed.map(s=>s.r||'-').join(',');
  const k=Object.keys(RUNEBINDS).find(k=>RUNEBINDS[k].type===it.slot&&RUNEBINDS[k].runes.join(',')===seq);if(!k)return null;
  const R=RUNEBINDS[k];it.rarity=4;it.rb=k;it.name=R.name;it.affs=R.bonus.map(([a,m])=>rollAff(a,affLvl(it.ilvl,it.tier),m,undefined,it.cls));
  BOOK.made[k]=true;storeBook();toast('Runebind forged!',R.name);return k;
}

// ---------- pouch (per character: counts by stone) ----------
const stoneKey=s=>s.g?s.g+':'+s.q:'rune:'+s.r;
const keyStone=k=>{const [a,b]=k.split(':');return a==='rune'?{r:b}:{g:a,q:+b};};
const pouchOf=c=>c.pouch&&typeof c.pouch==='object'?c.pouch:(c.pouch={});
function pouchAdd(c,s,n=1){const p=pouchOf(c),k=stoneKey(s);p[k]=(p[k]||0)+n;}
function pouchTake(c,s,n=1){const p=pouchOf(c),k=stoneKey(s);if(!((p[k]||0)>=n))return false;p[k]-=n;if(p[k]<=0)delete p[k];return true;}
const pouchCount=(c,s)=>pouchOf(c)[stoneKey(s)]||0;
const pouchTotal=c=>Object.values(pouchOf(c)).reduce((a,b)=>a+b,0);

// ---------- the book (shared by all characters): runes ever found, recipes forged, set pieces found ----------
const BOOK_KEY='emberdeep_book';let BOOK={runes:{},made:{},sets:{},uqs:{},anc:{},emb:{}}; // anc (v1.0.119): Ancient copies found, 'u:<unique>' / 's:<set piece>'; emb (v1.0.167): Emberforged ones, the same keys → the day first found
const isObj=o=>o&&typeof o==='object',BOOK_NOW=()=>BOOK; // (tests: BOOK is a let)
// uqs (v1.0.59): uniques found, for the set/unique guarantee (items.js newNamed). Seeded from every hero and the stash.
function loadBook(){try{const b=JSON.parse(localStorage.getItem(BOOK_KEY));if(isObj(b))BOOK={runes:b.runes||{},made:b.made||{},sets:isObj(b.sets)?b.sets:{},uqs:isObj(b.uqs)?b.uqs:{},anc:isObj(b.anc)?b.anc:{},emb:isObj(b.emb)?b.emb:{}};}catch(e){}
  const all=[];if(STASH)all.push(...STASH.tabs.flat());for(const h of SAVES||[])if(isObj(h)){all.push(...Object.values(h.equip||{}),...(h.bag||[]));}noteSetPieces(all);}
// Records set pieces and uniques in the book the first time any character gets one (returns the new set pieces).
const namedFound=it=>!!(it&&(it.uq?BOOK.uqs[it.uq]:it.si?BOOK.sets[it.si]:false));
const ancKey=it=>it.uq?'u:'+it.uq:it.si?'s:'+it.si:null;
function noteSetPieces(items){let n=0,u=0;for(const it of items){if(!it)continue;if(setOf(it)&&!BOOK.sets[it.si]){BOOK.sets[it.si]=1;n++;}if(it.uq&&!BOOK.uqs[it.uq]){BOOK.uqs[it.uq]=1;u++;}
    const ak=it.anc&&ancKey(it);if(ak&&it.anc===2&&!BOOK.emb[ak]){BOOK.emb[ak]=new Date().toISOString().slice(0,10);BOOK.anc[ak]=1;u++;} /* Emberforged: its own moment (fx.js embMoment) */
    else if(ak&&!BOOK.anc[ak]){BOOK.anc[ak]=1;u++;if(typeof toast==='function')toast('First Ancient!',`${it.name} · marked in 📖 Book`);}}if(n||u)storeBook();return n;}
function noteSetPiece(it){if(noteSetPieces([it]))toast('New set piece!',`${it.name} · ${SETS[setOf(it)].name}`);}
function storeBook(){storeSafe(BOOK_KEY,JSON.stringify(BOOK));backupSoon();} // core.js
const recipeKnown=k=>!!BOOK.made[k]||RUNEBINDS[k].runes.every(r=>BOOK.runes[r]);

// ---------- drops ----------
// Gem quality rises with the act (Chipped in acts 1-2 … mostly Normal in act 5, better in the endless depths).
function rollGem(depth){const a=dropAct(depth);return {g:pick(GEM_KEYS),q:clamp(1+Math.floor((a-1)/2)+(Math.random()<0.25?1:0)+(depth>25?1:0),1,5)};}
// Each act unlocks two more runes; rarer runes are less likely.
function rollRune(depth){const mx=Math.min(RUNE_KEYS.length-1,dropAct(depth)*2-1+(depth>25?1:0));
  let r=Math.random()*(mx+1)*(mx+2)/2;for(let i=0;i<=mx;i++){r-=mx-i+1;if(r<0)return {r:RUNE_KEYS[i]};}return {r:RUNE_KEYS[0]};}
const STONE_DROP={normal:[0.028,0.004],elite:[0.14,0.028],boss:[1,0.6]}; // v1.0.99: normal and elite 30% less // [gem chance, rune chance]; bosses drop 2 gems
function dropStones(e,kind){const d=PD(),S=lootHere().stone,[gc,rc]=STONE_DROP[kind].map(v=>Math.min(1,v*S));
  const n=kind==='boss'?2:Math.random()<gc?1:0;for(let k=0;k<n;k++)dropStone(e.x+rand(-30,30),e.y+rand(-30,30),rollGem(d));
  if(Math.random()<rc)dropStone(e.x+rand(-20,20),e.y+rand(-20,20),rollRune(d));}
function dropStone(x,y,s){if(blockedAt(x,y,4)){x=G.p.x;y=G.p.y;}const l={x,y,gem:s,t:0};G.loot.push(l);dropSfx(l);}
// Walking over a gem or rune: straight into the pouch (no bag space needed).
function pickStone(l){const c=G.char,s=l.gem;pouchAdd(c,s);l.taken=true;playSfx('pickup');floatText(l.x,l.y-20,stoneName(s),stoneCol(s),false);
  if(s.r&&!BOOK.runes[s.r]){const before=Object.keys(RUNEBINDS).filter(recipeKnown);BOOK.runes[s.r]=true;storeBook();
    const now=Object.keys(RUNEBINDS).filter(k=>recipeKnown(k)&&!before.includes(k));
    toast(`New rune: ${RUNES[s.r].name}`,now.length?`Recipe revealed: ${now.map(k=>RUNEBINDS[k].name).join(', ')} 📖`:'Check the Runebind book in your 💎 pouch');}}

// ---------- socketing ----------
function insertStone(it,s){const c=G.char;if(freeSockets(it)<=0||it.rarity===4||!pouchTake(c,s))return false;
  (it.socketed||(it.socketed=[])).push({...s});checkRunebind(it);
  // a worn item that just became a Runebind you already wear elsewhere comes off (one of each Runebind)
  const sl=EQ_SLOTS.find(k=>c.equip[k]===it);
  if(it.rb&&sl&&pwClash(c,it,[sl])){const o=c.equip[pwClash(c,it,[sl])];
    if(c.bag.length<30){c.equip[sl]=null;c.bag.push(it);toast(it.name+' moved to your bag',`You already wear ${o.name}`);}
    else toast('Two '+it.name+' worn',`Take one off: only one of each Runebind works`);}
  refreshStats();saveChar();craftSfx();return true;}
const unsocketCost=it=>Math.round(10+it.ilvl*4); // v1.0.51: was 15+6/ilvl
// In town, for gold: every gem and rune goes back to the pouch (Runebinds are permanent).
function unsocket(it){const c=G.char;if(!G.inTown||it.rb||!it.socketed||!it.socketed.length)return false;const cost=unsocketCost(it);if(c.gold<cost)return false;
  c.gold-=cost;for(const s of it.socketed)pouchAdd(c,s);it.socketed=[];refreshStats();saveChar();craftSfx();return true;}
// Salvaging an item keeps its stones.
function returnStones(c,it){if(it.rb)return;for(const s of it.socketed||[])pouchAdd(c,s);}
// Three gems of one kind and quality become one of the next quality (town only).
function combineGems(g,q){const c=G.char;if(!G.inTown||q>=5||!pouchTake(c,{g,q},3))return false;pouchAdd(c,{g,q:q+1});saveChar();craftSfx();return true;}

// ---------- pouch & book UI ----------
let pouchTarget=null,pouchSel=null,pouchMat=null; // pouchTarget: {it, eq} while picking a stone for an item's socket
function openPouch(target){pouchTarget=target||null;pouchSel=null;pouchMat=null;$('pouchOv').classList.remove('hidden');renderPouch();setPause();}
function closePouch(){$('pouchOv').classList.add('hidden');const t=pouchTarget;pouchTarget=null;setPause();if(t)openItem(t.it,t.eq);}
function renderPouch(){
  const c=G.char,T=pouchTarget;
  $('pouchSub').textContent=T?`Tap a gem or rune to see what it does in ${T.it.name} (${freeSockets(T.it)} free socket${freeSockets(T.it)>1?'s':''})`:G.inTown?'Tap a gem to see its stats or combine three into one.':'Gems combine 3 → 1 in town.';
  const H=T?hostOf(T.it):null; // socketing: each cell shows what it gives in this item (v1.0.64)
  const cell=s=>{const n=pouchCount(c,s);return `<div class="cell pc${n?'':' empty'}${pouchSel&&stoneKey(pouchSel)===stoneKey(s)?' sel':''}">${stoneSvg(s)}${n?`<span class="cnt">${n}</span>`:''}${H?`<span class="pcap">${esc(stoneShort(s,H))}</span>`:''}</div>`;};
  const gems=[];for(const g of GEM_KEYS)for(let q=1;q<=5;q++)gems.push({g,q});
  $('pouchGems').innerHTML=gems.map(cell).join('');
  // what each gem gives (weapon / armor / jewelry, or just this item's kind), and the runes
  $('pouchLegend').innerHTML=GEM_KEYS.map(g=>`<span><b style="color:${GEMS[g].col}">${GEMS[g].name}</b> ${H?esc(shortName(GEMS[g][H][0])):['w','a','j'].map(h=>esc(shortName(GEMS[g][h][0]))).join(' / ')}</span>`).join('')+
    `<span class="fdim">${H?'In this '+HOST_NAME[H].toLowerCase():'Weapon / Armor / Jewelry'}</span>`;
  $('pouchRuneLegend').innerHTML=RUNE_KEYS.map(r=>`<span><b style="color:#ffd36b">${RUNES[r].name}</b> ${esc(shortName(RUNES[r].k))}</span>`).join('');
  [...$('pouchGems').children].forEach((el,i)=>el.onclick=()=>pickPouch(gems[i]));
  const runes=RUNE_KEYS.map(r=>({r}));
  $('pouchRunes').innerHTML=runes.map(cell).join('');
  [...$('pouchRunes').children].forEach((el,i)=>el.onclick=()=>pickPouch(runes[i]));
  const m=matsOf(c);
  $('pouchMats').innerHTML=MAT_KEYS.map(k=>`<div class="cell pc mat${m[k]?'':' empty'}${pouchMat===k?' sel':''}" title="${MATS[k].name}"><span class="mic">${MATS[k].ic}</span><span class="cnt">${m[k]}</span></div>`).join('');
  [...$('pouchMats').children].forEach((el,i)=>el.onclick=()=>{if(pouchTarget)return;pouchMat=MAT_KEYS[i];pouchSel=null;renderPouch();});
  const s=pouchSel;let h='';
  if(pouchMat){const M=MATS[pouchMat];h=`<b>${M.ic} ${M.name}</b> <span class="fdim">× ${m[pouchMat]}</span><div>From salvaging ${M.from}</div><div class="fdim">Blacksmith: ${M.use}</div>`;}
  if(s&&T){h=socketPreview(c,T,s);}
  else if(s){const n=pouchCount(c,s);h=`<b style="color:${stoneCol(s)}">${esc(stoneName(s))}</b> <span class="fdim">× ${n}</span>`;
    if(s.g)h+=['w','a','j'].map(k=>`<div>${HOST_NAME[k]}: ${esc(statText(stoneStat(s,k)))}</div>`).join('');
    else{h+=`<div>${esc(statText(stoneStat(s,'w')))} in any item</div>`;const uses=Object.keys(RUNEBINDS).filter(k=>recipeKnown(k)&&RUNEBINDS[k].runes.includes(s.r));
      if(uses.length)h+=`<div class="fdim">Used in: ${uses.map(k=>RUNEBINDS[k].name).join(', ')}</div>`;}
    if(s.g&&s.q<5)h+=`<div class="row" style="margin-top:6px"><div class="btn sm${G.inTown&&n>=3?'':' dis'}" id="combBtn">Combine 3 → ${esc(stoneName({g:s.g,q:s.q+1}))}</div></div>${G.inTown?'':'<div class="fdim">Combining works in town.</div>'}`;}
  $('pouchInfo').innerHTML=h||'<span class="fdim">Gems, runes and salvage materials go here, not in your bag.</span>';
  if($('combBtn'))$('combBtn').onclick=()=>{if(combineGems(s.g,s.q)){toast('Combined',stoneName({g:s.g,q:s.q+1}));renderPouch();}};
  if($('sockGo'))$('sockGo').onclick=()=>socketChosen();if($('sockNo'))$('sockNo').onclick=()=>{pouchSel=null;renderPouch();};
}
// Short label of what a stone gives in host h: "+10% Dmg".
const stoneShort=(s,h)=>{const st=stoneStat(s,h);return `+${fmtNum(st.k,st.v)} ${shortName(st.k)}`;};
// Socketing: what the stone gives in this item, and the change it makes (your character's total if the item is worn,
// else the item's own total), with Socket and Cancel. Nothing is socketed until Socket is tapped.
function socketPreview(c,T,s){const it=T.it,h=hostOf(it),st=stoneStat(s,h),n=pouchCount(c,s),nm=AFF[st.k]?AFF[st.k].t.replace('{v}','').replace(/^[+]\s*/,'').replace('%','').trim():st.k;
  const clone=Object.assign({},it,{socketed:(it.socketed||[]).concat([s])});let ch='';
  if(T.eq&&c.equip[T.eq]===it){const s0=calcStats(c),s1=calcStats(c,clone,T.eq),v0=st.k in s0?s0[st.k]:0,v1=st.k in s1?s1[st.k]:0;
    ch=`<div>${esc(nm)}: ${fmtNum(st.k,v0)} → <b class="up">${fmtNum(st.k,v1)}</b> <span class="fdim">(your total)</span></div>`;
    if(st.k==='dmg'||st.k==='spell'||st.k==='crit'||st.k==='critd'||st.k==='aspd'||st.k==='cspd'){const d=(dpsOf(s1)/dpsOf(s0)-1)*100;ch+=`<div class="fdim">DPS ${d>=0?'+':''}${d.toFixed(1)}%</div>`;}}
  else{const R0=itemRows(it,it.cls||c.cls),r=R0[st.k],v0=r?r.v:0;ch=`<div>${esc(nm)} on this item: ${fmtNum(st.k,v0)} → <b class="up">${fmtNum(st.k,v0+st.v)}</b></div><div class="fdim">Counts once the item is worn.</div>`;}
  return `<b style="color:${stoneCol(s)}">${esc(stoneName(s))}</b> <span class="fdim">× ${n}</span>
    <div>In this ${HOST_NAME[h].toLowerCase()}: <b>${esc(statText(st))}</b></div>${ch}
    ${s.r?'<div class="fdim">Runes in the right order can make a Runebind (see the Book).</div>':''}
    <div class="row" style="margin-top:6px"><div class="bi i-gem btn sm${n?'':' dis'}" id="sockGo">Socket</div><div class="btn sm" id="sockNo">Cancel</div></div>`;}
function socketChosen(){const c=G.char,t=pouchTarget,s=pouchSel;if(!t||!s||!pouchCount(c,s))return;
  if(insertStone(t.it,s)){pouchTarget=null;pouchSel=null;$('pouchOv').classList.add('hidden');setPause();renderInv();openItem(t.it,t.eq);toast('Socketed',stoneName(s));}}
function pickPouch(s){const c=G.char;
  if(pouchTarget){if(!pouchCount(c,s))return;pouchSel=s;pouchMat=null;renderPouch();return;} // socketing: preview first (socketPreview)
  pouchSel=s;pouchMat=null;renderPouch();}
function openBook(){$('bookOv').classList.remove('hidden');renderBook();setPause();}
function closeBook(){$('bookOv').classList.add('hidden');setPause();}
let bookTab='grail';
function setBookTab(t){bookTab=t;renderBook();}
function renderBook(){
  $('bookTabs').innerHTML=[['grail','Grail'],['rb','Runebinds'],['sets','Sets'],['boss','Bosses'],['rift','Rifts'],['emb','Embers']].map(([k,n])=>`<div class="tab${k===bookTab?' on':''}" data-t="${k}">${n}</div>`).join('');
  $('bookTabs').querySelectorAll('[data-t]').forEach(el=>el.onclick=()=>setBookTab(el.dataset.t));
  if(bookTab==='grail')return renderGrailBook();
  if(bookTab==='sets')return renderSetBook();
  if(bookTab==='boss')return renderBossBook();
  if(bookTab==='rift')return renderRiftBook(); // rifts.js
  if(bookTab==='emb')return renderEmberBook(); // embers.js
  const known=Object.keys(RUNEBINDS).filter(recipeKnown).length,made=Object.keys(BOOK.made).length;
  $('bookSub').textContent=`${known}/10 recipes known · ${made} forged. A recipe's runes appear as you find them. Socket them in this order into a white item with exactly that many sockets.`;
  $('bookList').innerHTML=Object.entries(RUNEBINDS).map(([k,R])=>{const kn=recipeKnown(k);
    const runes=R.runes.map(r=>BOOK.runes[r]||BOOK.made[k]?`<span class="rchip">${RUNES[r].name}</span>`:'<span class="rchip q">?</span>').join('<span class="fdim">›</span>');
    const bon=R.bonus.map(([a])=>AFF[a].t.replace(/\+?\{v\}%? ?/,'')).join(', ');
    return `<div class="slot rb${kn?'':' unk'}"><div class="info"><b>${kn?esc(R.name):'Unknown Runebind'}${BOOK.made[k]?' <span class="fdim">✓ forged</span>':''}</b>
      <div class="fdim">${RB_TYPE[R.type]} · ${R.runes.length} sockets</div><div class="rrow">${runes}</div>
      ${kn?`<div>${esc(bon)}</div>${(R.pw||[]).map(p=>`<div class="ipow">✦ ${esc(UPOW[p].t)}</div>`).join('')}`:''}</div></div>`;}).join('');
}
// Grail (v1.0.168): every unique and set piece in the game, by the act it drops from, lit up once any of your heroes
// found it (🔸 also Ancient, 🔥 also Emberforged), dark until then, so you can see what's left to hunt; the Emberforged
// finds are listed on top with the day each was found (BOOK.emb).
function grailChip(k,name,col,key){const got=k,a=BOOK.anc[key],e=BOOK.emb[key];
  return got?`<span class="rchip on" style="color:${e?EMB_COL:a?ANC_COL:col}">${e?'🔥 ':a?'🔸 ':'✓ '}${esc(name)}</span>`:`<span class="rchip q">${esc(name)}</span>`;}
function renderGrailBook(){const g=grailBook();$('bookSub').textContent=g.sub;$('bookList').innerHTML=g.html;}
function grailBook(){const uk=Object.keys(UNIQUES),sk=Object.keys(SET_ITEMS),fu=uk.filter(k=>BOOK.uqs[k]).length,fs=sk.filter(k=>BOOK.sets[k]).length;
  const nA=Object.keys(BOOK.anc).length,embs=Object.entries(BOOK.emb).sort((x,y)=>x[1]<y[1]?1:-1),all=uk.length+sk.length,pct=Math.floor(100*(fu+fs)/all);
  const sub=`${pct}% complete, all your heroes together · ${fu}/${uk.length} uniques · ${fs}/${sk.length} set pieces · 🔸 ${nA} Ancient · 🔥 ${embs.length} Emberforged. Dark names are still out there: Emberforged ones only drop in Hell, maps and rifts.`;
  const nameOf=key=>{const [t,k]=key.split(':');return t==='u'?(UNIQUES[k]||{}).name:(SET_ITEMS[k]||{}).name;};
  const top=embs.length?`<div class="slot rb"><div class="info"><b style="color:${EMB_COL}">🔥 Emberforged finds</b>${embs.map(([k,d])=>`<div>${esc(nameOf(k)||'?')} <span class="fdim">${esc(d)}</span></div>`).join('')}</div></div>`:'';
  const src=U=>U.boss==='map'?'maps':U.boss!=null&&U.boss!==''?'boss':'';
  const acts=[1,2,3,4,5].map(a=>{const ks=uk.filter(k=>(UNIQUES[k].act||1)===a);if(!ks.length)return '';const f=ks.filter(k=>BOOK.uqs[k]).length;
    return `<div class="slot rb"><div class="info"><b style="color:${RCOL[3]}">Act ${a} uniques</b> <span class="fdim">${f}/${ks.length}</span>
      <div class="rrow">${ks.map(k=>{const U=UNIQUES[k],s=src(U);return grailChip(BOOK.uqs[k],U.name+(s?' ('+s+')':''),RCOL[3],'u:'+k);}).join('')}</div></div></div>`;}).join('');
  const sets=Object.keys(SETS).map(s=>{const S=SETS[s],f=S.items.filter(si=>BOOK.sets[si]).length;
    return `<div class="slot rb set"><div class="info"><b style="color:${RCOL[5]}">${esc(S.name)}</b> <span class="fdim">${f}/${S.items.length}</span>
      <div class="rrow">${S.items.map(si=>grailChip(BOOK.sets[si],SET_ITEMS[si].name,RCOL[5],'s:'+si)).join('')}</div></div></div>`;}).join('');
  return {sub,html:top+acts+sets};}
// Sets: every set is listed; found pieces are named, missing ones are '?'. Bonuses show once a piece is found.
function renderSetBook(){const keys=Object.keys(SETS),all=Object.keys(SET_ITEMS),found=all.filter(si=>BOOK.sets[si]).length;
  $('bookSub').textContent=`${found}/${all.length} set pieces found by your characters · Wear more pieces of a set to unlock its green bonuses.`;
  $('bookList').innerHTML=keys.map(k=>{const S=SETS[k],got=S.items.filter(si=>BOOK.sets[si]),kn=got.length>0,full=got.length===S.items.length;
    const who=S.cls?CLASSES[S.cls].name:'Any class',where=S.zone?`Act ${S.zone} only`:`From Act ${S.act}`;
    const txt=l=>l.map(setStatText).map(esc).join(', ');
    return `<div class="slot rb set${kn?'':' unk'}"><div class="info"><b style="${kn?'color:#3fe05a':''}">${kn?esc(S.name):'Unknown set'}${full?' <span class="fdim">✓ complete</span>':''}</b>
      <div class="fdim">${who} · ${S.items.length} pieces · ${where}</div>
      <div class="rrow">${S.items.map(si=>BOOK.sets[si]?`<span class="rchip on">${BOOK.anc['s:'+si]?'🔸 ':''}${esc(SET_ITEMS[si].name)}</span>`:`<span class="rchip q">? ${TYPES[SET_ITEMS[si].type].name}</span>`).join('')}</div>
      ${kn?(S.bonus||[]).map(([n,l])=>`<div>(${n}) ${txt(l)}</div>`).join('')+(S.full&&S.full.length?`<div style="color:#3fe05a">Full set: ${txt(S.full)}</div>`:''):''}</div></div>`;}).join('');}
// Bosses tab: what each act boss drops that nothing else does (farm them through the Waystone).
function renderBossBook(){const c=G.char;
  $('bookSub').textContent=`🔸 = found as Ancient (${Object.keys(BOOK.anc).length} so far). Every act boss has its own uniques that nothing else drops: each kill has a ${Math.round(BOSS_UQ_CH*100)}% chance at one of them (those your class can use), and a ${Math.round(BOSS_SET_CH*100)}% chance at a set piece, on top of its usual loot. The Endless Depths add 10%. Travel back with the 🌀 Waystone (Boss only).`;
  $('bookList').innerHTML=BOSS_LOOT.map((L,a)=>{const A=ACTS[a],reached=c&&(c.diffDone?25:c.maxDepth||1)>=a*5+5,ks=c?bossLootFor(a,c.cls):L;
    const sets=Object.keys(SETS).filter(s=>SETS[s].act<=a+1&&(!SETS[s].cls||!c||(SETS[s].cls===c.cls||SETS[s].cls===kin(c.cls)))).map(s=>SETS[s].name);
    return `<div class="slot rb${reached?'':' unk'}"><div class="info"><b style="color:${A.col}">${esc(A.boss)}</b> <span class="fdim">Act ${a+1} · depth ${a+1}-5${reached?'':' · not reached yet'}</span>
      ${ks.map(k=>{const U=UNIQUES[k];return `<div style="color:${RCOL[3]}">${BOOK.uqs[k]?'✓ ':''}${BOOK.anc['u:'+k]?'🔸 ':''}${esc(U.name)} <span class="fdim">(${TYPES[U.type].name})</span></div><div class="fdim">✦ ${esc(UPOW[U.pw[0]].t)}</div>${U.pw.length>1?`<div class="fdim">✦ plus ${U.pw.length>2?U.pw.length-1+' random traits':'a random trait'}, different from copy to copy</div>`:''}`;}).join('')}
      ${a===4?`<div class="fdim">Also: 40% extra Relics of the Ember Core piece</div>`:''}
      <div class="fdim">Set pieces from: ${sets.map(esc).join(', ')||'none'}</div></div></div>`;}).join('')+sigBookHtml(c);}
tap('pouchBtn',()=>openPouch(null));
tap('pouchClose',closePouch);
tap('bookBtn',openBook);tap('bagBookBtn',openBook); // v1.0.168: the Book straight from the bag too (it was only inside the Pouch)
tap('bookClose',closeBook);
