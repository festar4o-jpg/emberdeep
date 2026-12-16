'use strict';
// Skill gems on a hero. c.skills[id] is the gem's level (0: not owned), c.bar the 5 buttons, c.sm the changes picked,
// c.sup the support links, c.uncut the gems waiting to be cut, c.tree {branch: points} the class bonus tree.
// Ids: gemdefs.js. The screen is in gemui.js.
const MAX_RANK=15,TREE_MAX=30,TREE_PER=2; // TREE_PER: % more damage per point, for hits of the branch's element
const BR_OF_EL={warden:{phys:'core'},arcanist:{arcane:'core'},ranger:{phys:'core'},gravecaller:{phys:'core'},stormlancer:{phys:'core'},ashenmonk:{phys:'core'}};
const treeBrs=c=>Object.keys(treeOf(c).br).filter(k=>k!=='psk');
function treeDmgMul(c,el){if(!c||!c.tree||!el)return 1;return 1+TREE_PER/100*branchPts(c,BR_OF_EL[c.cls][el]||el);}
const arcCanRank=(c,br)=>c.skillPts>0&&treeBrs(c).includes(br)&&branchPts(c,br)<TREE_MAX;
function arcRank(c,br){if(!arcCanRank(c,br))return false;(c.tree||(c.tree={}))[br]=branchPts(c,br)+1;c.skillPts--;return true;}
const arcSpent=c=>Object.values(c.tree||{}).reduce((a,v)=>a+v,0);
const respecCost=c=>c.lvl<10?0:c.lvl*50;
function arcRespec(c){const cost=respecCost(c);if(c.gold<cost||arcSpent(c)<=0)return false;c.gold-=cost;c.skillPts+=arcSpent(c);c.tree={};
  if(G.char===c&&G.p)refreshStats();return true;}
// pick change j of tier t. Free: the gem's level opens the tier.
function arcPick(c,id,t,j){const M=skTree(c,id).ch[skLocal(id)][t][j];if(!M||!(c.skills[id]>=CH_RANK[t]))return false;
  const row=c.sm[id]||[null,null,null];if(row[t]===M.k)return false;row[t]=M.k;c.sm[id]=row;return true;}
// put skill id on button b; it swaps places with what was there. The same button again takes it off.
function arcPlace(c,id,b){if(!c.skills[id]||spiritDef(c,id))return false;const from=c.bar.indexOf(id),old=c.bar[b];
  if(from===b)c.bar[b]=null;else{c.bar[b]=id;if(from>=0)c.bar[from]=old;}
  if(G.char===c&&G.p){G.stats=calcStats(c);for(const k of from>=0&&from!==b?[b,from]:[b]){G.p.cdMax[k]=c.bar[k]==null?1:arcCd(c.bar[k]);G.p.cd[k]=c.bar[k]==null||isBasic(c,c.bar[k])?0:G.p.cdMax[k];}}
  return true;}
function giveGem(c,id,place=true){if(c.skills[id]>0)return false;while(c.skills.length<=id)c.skills.push(0);c.skills[id]=1;
  const b=c.bar.indexOf(null);if(place&&b>=0&&!c.bar.includes(id)&&!spiritDef(c,id))c.bar[b]=id;return true;}
function cutGem(c,k){if(!(c.uncut>0)||!GEM_DEFS[k]||!gemCanCut(c,k)||!giveGem(c,gemIdOf(c,k)))return false;c.uncut--;
  if(G.char===c&&G.p)refreshStats();return true;}
function grantPathGems(c,place=true){const P=treeOf(c).psk;for(const id in P)if(P[id]===c.sub)giveGem(c,+id,place);}
function arcClear(c){c.skills=Array(SKILLS[c.cls].length).fill(0);c.skills[0]=1;c.sm={};c.sup={};c.bar=[0,null,null,null,null];c.tree={};}
// Save cleanup (items.js migrateChar, game.js newChar). A hero from before gems keeps every skill they learned as a gem
// of that level, with its changes, and gets every skill point back for the bonus tree.
function fixTree(c){if(!TREES[c.cls])return;delete c.mods;delete c.amods;delete c.alt;
  if(!Array.isArray(c.bar)||!c.sm){const old=Array.isArray(c.skills)?c.skills:[1];c.skillPts=(c.skillPts||0)+Math.max(0,old.reduce((a,v)=>a+(+v||0),0)-1);arcClear(c);c.gv=1;}
  if(!c.gv){const ranks=c.skills.reduce((a,v)=>a+(+v||0),0)-1,picks=Object.values(c.sm).reduce((a,row)=>a+(Array.isArray(row)?row.filter(Boolean).length:0),0);
    c.skillPts=(c.skillPts||0)+Math.max(0,ranks)+picks;c.tree={};c.uncut=1;c.gv=1;} // and one uncut gem, to try the new system
  const N=Math.max(SKILLS[c.cls].length,Array.isArray(c.skills)?c.skills.length:0);
  c.skills=Array.from({length:N},(_,id)=>gemKeyAt(c,id)&&(id<100||skOwner(c,id)!==c.cls)?clamp(Math.floor(+(c.skills||[])[id])||0,0,MAX_RANK):0);
  if(!(c.skills[0]>0))c.skills[0]=1;
  c.uncut=Math.max(0,Math.floor(+c.uncut)||0);
  {const X={};for(const k in c.gx||{}){const v=+c.gx[k];if(v>0&&c.skills[+k]>0)X[k]=Math.round(v);}c.gx=X;}
  const tr={};for(const br of treeBrs(c)){const v=clamp(Math.floor(+(c.tree||{})[br])||0,0,TREE_MAX);if(v)tr[br]=v;}c.tree=tr;
  const sm={};for(const k in c.sm){const id=+k,row=c.sm[k];if(!Array.isArray(row)||!(c.skills[id]>0))continue;const ch=skTree(c,id).ch[skLocal(id)];
    const r=[0,1,2].map(t=>c.skills[id]>=CH_RANK[t]&&ch[t].some(m=>m.k===row[t])?row[t]:null);if(r.some(Boolean))sm[id]=r;}c.sm=sm;
  const was=c.bar.filter(id=>id!=null&&c.skills[id]>0&&spiritDef(c,id));
  const seen=new Set();c.bar=[0,1,2,3,4].map(b=>{const id=c.bar[b];if(!Number.isInteger(id)||!(c.skills[id]>0)||spiritDef(c,id)||seen.has(id))return null;seen.add(id);return id;});
  c.spi=[...new Set(Array.isArray(c.spi)?c.spi:[])].filter(id=>c.skills[id]>0&&spiritDef(c,id));
  for(const id of was){ // it was on a button before it became a Spirit skill: switched on instead, if it fits
    const D=spiritDef(c,id),used=c.spi.reduce((a,x)=>a+spiritDef(c,x).cost,0);
    if(!c.spi.includes(id)&&!c.spi.some(x=>gemKeyAt(c,x)===D.not)&&used+D.cost<=SPIRIT_BASE+SPIRIT_PER_BOSS*bossBits(c))c.spi.push(id);}
  if(c.sub)grantPathGems(c,false);
  fixSets(c);supFix(c);} // weaponset.js, support.js
// ---------- finding and levelling gems ----------
const GEM_DROP={normal:0.003,elite:0.06,su:0.25,zboss:0.35,boss:1}; // chance per kill of an uncut skill gem
function dropGem(kind){const c=G.char;if(Math.random()>=(GEM_DROP[kind]||0))return;
  c.uncut=(c.uncut||0)+1;toast('💎 Uncut skill gem found','Open ✨ and choose the skill it becomes',true);$('skDot').classList.remove('hidden');saveChar();}
// Gems on a button earn the XP the hero earns. A gem's level is also capped by the hero's: one more every 3 levels.
const GEM_START={warden:'leap_slam',arcanist:'fireball',ranger:'multishot',gravecaller:'raise_dead',stormlancer:'lightning_throw',ashenmonk:'flicker_step'}; // a new hero's second gem
const gemCap=c=>Math.min(MAX_RANK,1+Math.floor(c.lvl/3));
const gemXpNeed=l=>Math.round(xpNeed(l*3-1)*1.5);
function gemXp(c,v){if(!(v>0))return;const cap=gemCap(c),X=c.gx||(c.gx={});let up=false;
  for(const id of c.bar.concat(c.spi||[])){if(id==null)continue;let l=c.skills[id];if(!(l>0)||l>=cap)continue;
    let x=(X[id]||0)+v;while(l<cap&&x>=gemXpNeed(l)){x-=gemXpNeed(l);l++;}
    if(l>c.skills[id]){c.skills[id]=l;up=true;toast(`${skDef(c,id).name} is now level ${l}`,CH_RANK.includes(l)?'A new change is open: tap ✨':SUP_SLOT_LVL.includes(l)?'A new support slot is open: tap ✨':'');}
    X[id]=l>=cap?0:x;}
  if(up){refreshStats();saveChar();}}
