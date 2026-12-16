'use strict';
// Tree jewels (PoE2 style). Six sockets on the passive tree (passives.js pasBuild, node type 'jewel'); a taken socket
// holds one jewel. c.jewels: every jewel the hero owns {id, col, r, st:[[stat, value]], uq}. c.pas.jw: {socket: jewel id},
// the socket being 'j0' when taken in the shared tree and '0:j0' or '1:j0' when taken for one weapon set.
const JEWEL_MAX=30,ECHO_R=260;
// stat: [lowest, highest]. Tune here.
const JEWEL_COL={
  ember:{name:'Ember Jewel',ic:'🔴',col:'#e0483c',pool:{dmg:[4,10],critd:[8,18],lifepct:[2,5],armor:[20,60],loh:[1,4]}},
  frost:{name:'Frost Jewel',ic:'🔵',col:'#4a8fe8',pool:{spell:[4,10],res:[10,25],cdr:[2,4],spirit:[8,15],regen:[1,3]}},
  venom:{name:'Venom Jewel',ic:'🟢',col:'#3fbf5a',pool:{aspd:[2,5],crit:[0.8,2],evade:[1.5,3],ares:[4,9],move:[2,4]}}};
const JEWEL_UQ={
  echo:{name:'Echoing Heart',ic:'💗',col:'#e870b0',t:'Every small passive you have around this socket gives double',st:[]},
  crown:{name:'Hollow Crown',ic:'👑',col:'#e8c060',st:[['spirit',40],['lifepct',-15]]},
  prism:{name:'The Prism',ic:'💠',col:'#b8f0ff',st:[['allsk',1]]}};
const JEWEL_DROP={normal:0.0015,elite:0.04,su:0.15,zboss:0.2,boss:0.6},JEWEL_UQ_SHARE={boss:0.25,zboss:0.12},JEWEL_GOLD=[0,40,150,600];
const jewelDef=j=>j.uq?JEWEL_UQ[j.uq]:JEWEL_COL[j.col];
function genJewel(kind){const id='j'+Date.now().toString(36)+Math.floor(Math.random()*1e9).toString(36);
  if(Math.random()<(JEWEL_UQ_SHARE[kind]||0.04)){const uq=pick(Object.keys(JEWEL_UQ));return {id,uq,r:3,st:JEWEL_UQ[uq].st.map(x=>x.slice())};}
  const col=pick(Object.keys(JEWEL_COL)),r=Math.random()<(kind==='boss'?0.6:0.3)?2:1,keys=Object.keys(JEWEL_COL[col].pool),st=[];
  for(let n=r===2?4:2;n>0;n--){const k=keys.splice(Math.floor(Math.random()*keys.length),1)[0],[a,b]=JEWEL_COL[col].pool[k];st.push([k,Math.round(rand(a,b)*10)/10]);}
  return {id,col,r,st};}
// A kill (game.js killEnemy). The first act boss a hero beats always drops one.
function dropJewel(kind){const c=G.char,first=kind==='boss'&&!c.jwFirst;if(!first&&Math.random()>=(JEWEL_DROP[kind]||0))return;
  const L=c.jewels||(c.jewels=[]);if(L.length>=JEWEL_MAX){if(kind==='boss')toast('Your jewel pouch is full','Salvage some in 🌳, at any socket you have taken');return;}
  if(kind==='boss')c.jwFirst=true;
  const j=genJewel(kind),D=jewelDef(j);L.push(j);toast(`${D.ic} ${D.name} found`,'Open 🌳 and put it in a jewel socket',true);saveChar();}
const jewelKey=(c,id,k)=>pasHas(c,id)||k==null?id:k+':'+id;
const jewelIn=(c,key)=>{const jid=c.pas&&c.pas.jw&&c.pas.jw[key];return jid&&(c.jewels||[]).find(j=>j.id===jid)||null;};
const jewelLoose=c=>{const used=new Set(Object.values(c.pas&&c.pas.jw||{}));return (c.jewels||[]).filter(j=>!used.has(j.id));};
function jewelPut(c,id,k,jid){if(!PAS_NODES[id]||PAS_NODES[id].t!=='jewel'||!pasIn(c,id,k))return false;
  const P=c.pas,key=jewelKey(c,id,k);if(!P.jw)P.jw={};
  if(jid==null)delete P.jw[key];else{if(!jewelLoose(c).some(j=>j.id===jid))return false;P.jw[key]=jid;}
  if(G.char===c){refreshStats();saveChar();}return true;}
function jewelSalvage(c,jid){const j=jewelLoose(c).find(j=>j.id===jid);if(!j)return 0;c.jewels=c.jewels.filter(x=>x!==j);c.gold+=JEWEL_GOLD[j.r];
  if(G.char===c)saveChar();return JEWEL_GOLD[j.r];}
// Drops links to sockets that are no longer taken or jewels that are gone (passives.js, after any change to the tree).
function jewelFix(c){if(!Array.isArray(c.jewels))c.jewels=[];c.jewels=c.jewels.filter(j=>j&&j.id&&Array.isArray(j.st)&&jewelDef(j));
  const out={},seen=new Set(),jw=c.pas.jw||{};
  for(const key in jw){const m=/^(?:([01]):)?(.+)$/.exec(key),k=m[1]==null?null:+m[1],id=m[2],jid=jw[key];
    if(!(k==null?pasHas(c,id):wsNodes(c,k).includes(id))||seen.has(jid)||!c.jewels.some(j=>j.id===jid))continue;seen.add(jid);out[key]=jid;}
  c.pas.jw=out;}
// Stats of the jewels that are on right now (passives.js pasStats). all: [[node id, set or null]] that are on.
function jewelStats(c,s,all){
  for(const [id,w] of all){if(PAS_NODES[id].t!=='jewel')continue;const j=jewelIn(c,w==null?id:w+':'+id);if(!j)continue;
    for(const [k0,v] of j.st){if(k0==='allsk')s.skill=s.skill.map(x=>x+v);else{const k=pasKey(k0,c.cls);s[k]=(s[k]||0)+v;}}
    if(j.uq==='echo'){const S=PAS_NODES[id];let arm=0;
      for(const [nid,nw] of all){const N=PAS_NODES[nid];if(N.t!=='small'||Math.hypot(N.x-S.x,N.y-S.y)>ECHO_R)continue;
        for(const [k0,v] of pasNodeStats(c,nid,nw)){const k=pasKey(k0,c.cls);if(k==='spell'&&kin(c.cls)!=='arcanist')continue;if(k==='armpct')arm+=v;else s[k]=(s[k]||0)+v;}}
      if(arm)s.armor*=1+arm/100;}}}
// ---------- the socket's part of the node box (treeui.js treeInfo) ----------
let jewelSure=null;
const jewelText=(c,j)=>(jewelDef(j).t?[jewelDef(j).t]:[]).concat(j.st.map(x=>pasStatText(x,c.cls))).join(' · ');
const jewelHead=j=>`<b style="color:${jewelDef(j).col}">${jewelDef(j).ic} ${jewelDef(j).name}</b>${j.uq?'':j.r===2?' <span class="fdim">rare</span>':' <span class="fdim">magic</span>'}`;
function jewelHtml(c,id,k){const cur=jewelIn(c,jewelKey(c,id,k)),loose=jewelLoose(c);
  let h=cur?`<div class="jwrow on"><div>${jewelHead(cur)}<small>${esc(jewelText(c,cur))}</small></div><div class="btn" data-jout="1">Take out</div></div>`:'<div class="fdim">Empty socket</div>';
  if(!loose.length)return h+(cur?'':'<div class="fdim">You have no jewels yet. Elites and bosses drop them.</div>');
  h+=`<div class="fdim">Your jewels (${(c.jewels||[]).length}/${JEWEL_MAX})</div>`;
  return h+loose.sort((a,b)=>b.r-a.r).map(j=>`<div class="jwrow"><div>${jewelHead(j)}<small>${esc(jewelText(c,j))}</small></div><div class="btn" data-jin="${j.id}">Put in</div><div class="btn" data-jsal="${j.id}">${jewelSure===j.id?'Sure?':JEWEL_GOLD[j.r]+'🪙'}</div></div>`).join('');}
function jewelBind(c,box,id,k){const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>{fn(b.dataset);treeInfo();treeDraw();});
  on('[data-jin]',d=>{jewelSure=null;if(jewelPut(c,id,k,d.jin))playSfx('chime');});
  on('[data-jout]',()=>{jewelSure=null;if(jewelPut(c,id,k,null))playSfx('click');});
  on('[data-jsal]',d=>{if(jewelSure!==d.jsal){jewelSure=d.jsal;return;}jewelSure=null;if(jewelSalvage(c,d.jsal))playSfx('gold');});}
