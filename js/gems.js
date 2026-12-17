'use strict';
// Skill gems on a hero. c.skills[id] is the gem's level (0: not owned), c.bar the 5 buttons, c.sm the changes picked,
// c.sup the support links, c.uncut the gems waiting to be cut, c.tree {branch: points} the class bonus tree.
// Ids: gemdefs.js. The screen is in gemui.js.
const MAX_RANK=20,TREE_MAX=30,TREE_PER=2; // TREE_PER: % more damage per point, for hits of the branch's element
const BR_OF_EL={warden:{phys:'core'},arcanist:{arcane:'core'},ranger:{phys:'core'},gravecaller:{phys:'core'},stormlancer:{phys:'core'},ashenmonk:{phys:'core'},duskblade:{phys:'core'}};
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
// Uncut gems: c.uncut is how many, c.uncutLv their levels (one with no level written down counts as 1).
const uncutLvs=c=>Array.from({length:c.uncut||0},(_,i)=>clamp(Math.floor(+(c.uncutLv||[])[i])||1,1,MAX_RANK));
function addUncut(c,lv,n=1){c.uncutLv=uncutLvs(c).concat(Array(n).fill(lv));c.uncut=c.uncutLv.length;}
function takeUncut(c,lv,n=1){const L=uncutLvs(c);if(L.filter(v=>v===lv).length<n)return false;
  while(n--)L.splice(L.indexOf(lv),1);c.uncutLv=L;c.uncut=L.length;return true;}
const uncutBest=c=>Math.max(1,...uncutLvs(c));
function cutGem(c,k,lv=uncutBest(c)){if(!uncutLvs(c).includes(lv)||!GEM_DEFS[k]||!gemCanCut(c,k)||!giveGem(c,gemIdOf(c,k)))return false;takeUncut(c,lv);
  c.skills[gemIdOf(c,k)]=Math.min(lv,gemCap(c));
  if(G.char===c&&G.p)refreshStats();return true;}
// use an uncut gem of level lv on a skill already owned: it rises to that level, as far as the hero's level allows
function levelGem(c,id,lv){const to=Math.min(lv,gemCap(c));if(!(c.skills[id]>0)||!gemKeyAt(c,id)||to<=c.skills[id]||!takeUncut(c,lv))return false;
  c.skills[id]=to;if(G.char===c&&G.p)refreshStats();return true;}
function mergeGems(c,lv){if(lv>=MAX_RANK||!takeUncut(c,lv,3))return false;addUncut(c,lv+1);return true;}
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
  if(!Array.isArray(c.uncutLv)){const d=c.maxDepth||1,lv=gemAreaLvl(areaLvl(d+25*(d<=25?(c.diff||0):Math.max(0,(c.diffDone||0)-1))));c.uncutLv=Array(c.uncut).fill(lv);} // from before gems had levels
  c.uncutLv=uncutLvs(c);delete c.uncutXp;delete c.gx;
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
// ---------- reshaping: a cut gem back into an uncut one, at the Blacksmith (smith.js) ----------
const RESHAPE_GOLD=250,RESHAPE_SUP_GOLD=1000; // per skill gem level; per support gem
const reshapeCost=(c,id)=>RESHAPE_GOLD*c.skills[id];
const reshapeLv=(c,id)=>Math.max(1,c.skills[id]-1);
// why skill gem id can't be reshaped ('' if it can). The basic attack and path gems are granted again by fixTree.
function reshapeBlock(c,id){if(!(c.skills[id]>0)||!gemKeyAt(c,id))return 'Not a gem you own';
  if(id===0)return 'Your basic attack stays with you';
  if(id in (treeOf(c).psk||{}))return 'A free gem from your path';
  return c.gold<reshapeCost(c,id)?'Not enough gold':'';}
function reshapeGem(c,id){if(reshapeBlock(c,id))return false;
  const lv=reshapeLv(c,id);c.gold-=reshapeCost(c,id);
  c.bar=c.bar.map((x,b)=>{if(x!==id)return x;if(G.char===c&&G.p){G.p.cd[b]=0;G.p.cdMax[b]=1;}return null;});
  c.spi=(c.spi||[]).filter(x=>x!==id);
  for(const m of [c.sm,c.sup,c.sset])if(m)delete m[id];
  c.skills[id]=0;addUncut(c,lv);
  if(G.char===c&&G.p){G.pets=(G.pets||[]).filter(q=>q.sk!==id);refreshStats();}
  return true;}
function reshapeSup(c,k){const own=supOwned(c),i=own.indexOf(k);if(i<0||c.gold<RESHAPE_SUP_GOLD)return false;
  c.gold-=RESHAPE_SUP_GOLD;own.splice(i,1);c.uncutSup=(c.uncutSup||0)+1;
  for(const id in c.sup||{})c.sup[id]=c.sup[id].map(x=>x===k?null:x);
  if(G.char===c&&G.p)refreshStats();return true;}
// ---------- finding gems ----------
// About one uncut gem per hero level on a full clear. Bosses don't drop more, they drop higher (GEM_DROP_UP levels).
const GEM_DROP={normal:0.0015,elite:0.03,su:0.15,zboss:0.2,boss:0.5}; // chance per kill of an uncut skill gem
const GEM_DROP_UP={su:1,zboss:1,boss:2};
const gemAreaLvl=a=>clamp(1+Math.floor(a/3),1,MAX_RANK);
function dropGem(kind){const c=G.char;if(Math.random()>=(GEM_DROP[kind]||0))return;
  const lv=Math.min(MAX_RANK,gemAreaLvl(areaLvl(PD()))+(GEM_DROP_UP[kind]||0));
  addUncut(c,lv);toast(`💎 Uncut skill gem found · level ${lv}`,'Open ✨ to cut a new skill or level one up',true);$('skDot').classList.remove('hidden');saveChar();}
const GEM_START={warden:'leap_slam',arcanist:'fireball',ranger:'multishot',gravecaller:'raise_dead',stormlancer:'lightning_throw',ashenmonk:'flicker_step',duskblade:'jaw_trap'}; // a new hero's second gem
// a gem's level is capped by the hero's: one more every 3 levels, Paragon levels included (20 needs level 50 + Paragon 7)
const gemCap=c=>Math.min(MAX_RANK,1+Math.floor((c.lvl+(c.para||0))/3));
