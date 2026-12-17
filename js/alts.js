'use strict';
// v1.0.275: faster alts. Waypoints any hero found are open to the others, and once a hero has beaten an act a new one
// can start in a later town. Kept in ALT_KEY by pool ('' for normal and Hardcore heroes, a season's id for that season):
// {acts: acts beaten on Normal, wps: {difficulty: [zones]}}.
const ALT_KEY='emberdeep_alts';
let ALT=null,pickSkip=1;
const altPool=c=>c.season||'';
function altReset(){ALT={};storeSafe(ALT_KEY,'{}');} // tests
function altOf(pool){if(!ALT){ALT={};try{const o=JSON.parse(localStorage.getItem(ALT_KEY));if(o&&typeof o==='object')ALT=o;}catch(e){}}
  const A=ALT[pool]||(ALT[pool]={acts:0,wps:{}});if(!A.wps)A.wps={};A.acts=A.acts|0;return A;}
// Takes in what the heroes have now (also heroes from before this update), so it survives them being deleted.
function altSync(){let dirty=false;const L=SAVES.concat(G.char&&!SAVES.includes(G.char)?[G.char]:[]);
  for(const c of L){const A=altOf(altPool(c));
    for(let d=0;d<DIFF_N;d++){const S=diffState(c,d),W=A.wps[d]||(A.wps[d]=[]);for(const z of S&&S.wps||[])if(!W.includes(z)){W.push(z);dirty=true;}}
    let n=(c.diffDone||0)>0?5:Math.min(5,Math.floor(((diffState(c,0).maxDepth||1)-1)/5));while(n<5&&(c.pasBoss||0)>>n&1)n++;
    if(n>A.acts){A.acts=n;dirty=true;}}
  if(dirty){storeSafe(ALT_KEY,JSON.stringify(ALT));backupSoon();}}
function sharedWps(c,d){altSync();return altOf(altPool(c)).wps[d]||[];}
const sharedTown=(c,d,first)=>sharedWps(c,d).some(z=>ZONES[z]&&actIdx(ZONES[z].depth)===actIdx(first));
function actsBeaten(pool){altSync();return altOf(pool).acts;}
const SKIP_LAST=5;
const skipMax=pool=>Math.min(SKIP_LAST,actsBeaten(pool)+1);
// Makes a new hero one who starts in act n's town: that act's level, plain magic gear, the points of the acts skipped.
function applySkip(c,n){if(!(n>1))return;const d=(n-1)*5+1,was=G.char;G.char=c;
  Object.assign(c,{coach:0,lvl:(n-1)*10,depth:d,maxDepth:d,town:1,actSeen:n-1,pasBoss:(1<<Math.min(5,n-1))-1,gold:400*n,uncutSup:n-1});
  c.skillPts=c.lvl-1;addUncut(c,gemAreaLvl(areaLvl(d)),n-1);
  const make=(type,wt)=>{let it;for(let k=0;k<80;k++){DROP_R=1;it=genItem(d,c.cls,0,type,0,wt,Math.min(5,n));if(type!=='body'||c.cls!=='ashenmonk'||it.kind==='robe')break;}return it;};
  const w=c.equip.mainhand,o=c.equip.offhand;c.equip.mainhand=make('weapon',w.wt);
  if(o)c.equip.offhand=make(o.slot,o.wt);
  for(const s of ['helm','body','gloves','boots','belt'])c.equip[s]=make(s);
  for(let i=0;i<c.skills.length;i++)if(c.skills[i]>0)c.skills[i]=Math.min(gemCap(c),1+2*(n-1));
  migrateZones(c);G.char=was;}
// The New Character screen (ui.js).
function renderSkipPick(){const el=$('skipPick'),max=skipMax(pickSeason?seasonNow().id:'');if(pickSkip>max)pickSkip=1;
  el.classList.toggle('hidden',max<2);if(max<2){el.innerHTML='';return;}
  let h='<div class="fdim" style="width:100%">Start in</div><div class="row" style="flex-wrap:wrap">';
  for(let n=1;n<=max;n++)h+=`<div class="btn sm${n===pickSkip?' on':''}" data-skip="${n}">Act ${n}${n===1?' (play it all)':` · level ${(n-1)*10}`}</div>`;
  el.innerHTML=h+'</div>';
  el.querySelectorAll('[data-skip]').forEach(b=>b.onclick=()=>{pickSkip=+b.dataset.skip;renderSkipPick();});}
