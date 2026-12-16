'use strict';
// Omens (PoE2 style): put one on an item at the Crafting Bench and it changes what the next matching orb does there
// (it.om: the omen's key). They come from blood altars (a harder area for a while) and sometimes from act bosses.
const OMENS={
  blade:{name:'Blade',ic:'🗡️',col:'#ff8a7a',orb:'Void Ash',desc:'The next Void Ash on this item removes its worst stat'},
  mercy:{name:'Mercy',ic:'🕊️',col:'#e8f0ff',orb:'Greater Essence',desc:'The next Greater Essence on this item eats its worst stat'},
  keeping:{name:'Keeping',ic:'🔒',col:'#f2d04a',orb:'Cinder of Unmaking',desc:'The next Cinder of Unmaking on this item keeps its best stat'},
  plenty:{name:'Plenty',ic:'🌾',col:'#d8e070',orb:'Shard of Accretion',desc:'The next Shard of Accretion on this item adds 2 stats, when there is room for 2'},
  heights:{name:'Heights',ic:'⛰️',col:'#ffb347',orb:'Star-Iron',desc:'The next Star-Iron on this item raises its best stat that can still go up'},
  fortune:{name:'Fortune',ic:'🩸',col:'#e05060',orb:'Abyssal Ember',desc:'The next Abyssal Ember on this item always does something'},
  grave:{name:'the Grave',ic:'👁️',col:'#c890ff',orb:'Reveal',desc:'Revealing the buried stat on this item shows 5 choices instead of 3'},
  anchor:{name:'the Anchor',ic:'⚓',col:'#9fe8ff',orb:'Fracturing Hammer',desc:'The next Fracturing Hammer on this item locks its best stat'}};
const OM_FOR={ash:'blade',cinder:'keeping',shard:'plenty',star:'heights',corrupt:'fortune',hammer:'anchor'};
const OM_CHANCE=1/4,OM_BOSS=0.25,OM_KILLS=40,OM_MIN=10,OM_DMG=1.3,OM_WEAK=0.75;
for(const id in OMENS){const O=OMENS[id];CURS['om_'+id]={name:'Omen of '+O.name,ic:O.ic,col:O.col,w:0,om:id,desc:O.desc};CUR_KEYS.push('om_'+id);}
function omBlock(k,it){if(it.om)return 'An omen is already waiting on this item';const id=CURS[k].om;
  if(id==='fortune')return it.slot==='charm'||it.rb?'Not on charms or Runebinds':null;
  if(id==='grave')return !curEditable(it)||it.slot==='charm'||it.rarity!==2?'Only rare (yellow) gear':it.des&&(it.des.opts||it.des.st)?'Its buried stat was already revealed':null;
  if(id==='anchor')return !curEditable(it)||it.slot==='charm'||it.rarity!==2?'Only rare (yellow) gear':fzOf(it)?'This item already has a locked stat':null;
  if(!curEditable(it))return 'Only white, magic and rare gear and charms';
  return id==='mercy'&&it.slot==='charm'?'Not on charms':null;}
// Is orb k the one the item's omen is waiting for?
const omOn=(k,it)=>!!it.om&&!!CURS[it.om]&&CURS[it.om].om===(CURS[k].ess?CURS[k].ess.g?'mercy':null:OM_FOR[k]);
const omTier=a=>a.t&&tiered(a.k)?a.t:0;
const omWorst=L=>L.reduce((w,a)=>!w||omTier(a)>omTier(w)?a:w,null);
const omBest=L=>L.reduce((b,a)=>!b||omTier(a)&&(!omTier(b)||omTier(a)<omTier(b))?a:b,null);
const omStats=it=>it.affs.filter(a=>a.k!=='skill');
const omStar=it=>omBest(tieredAffs(it).filter(a=>a.t>bestTierFor(it)));
// Plenty only spends itself when a second stat really fits.
function omTwo(it){if(!isCharm(it)&&statCount(it)+2>ADD_MAX)return false;
  return curAddPool(it).some(k=>curAddPool({...it,affs:it.affs.concat({k:k==='resist'?RES_KEYS.find(x=>!it.affs.some(a=>a.k===x)):k})}).length);}
// What the omen will do to this orb, for the bench ('' when it has nothing to say).
function omNote(k,it){if(!omOn(k,it)||curBlock(k,it))return '';const O=CURS[it.om],id=O.om,say=(w,a)=>`${O.ic} ${w}: ${affText(a,1,it.cls)}${a.t?` (T${a.t})`:''}`;
  if(id==='blade')return say('Will remove',omWorst(fzFree(it)));
  if(id==='anchor')return say('Will lock',omBest(fzFree(it)));
  if(id==='mercy')return say('Will eat',omWorst(essOut(it,essStat(CURS[k].ess,it))));
  if(id==='keeping')return fzFree(it).length?say('Will keep',omBest(fzFree(it))):'';
  if(id==='heights')return say('Will raise',omStar(it));
  if(id==='plenty')return O.ic+(omTwo(it)?' Will add 2 stats':' Only room for 1: the omen will keep waiting');
  return O.ic+' Will do something for sure';}
// Cinder with Keeping: every stat rerolled except the best one.
function omCinder(it){if(fzOf(it)){fzCinder(it,omBest(fzFree(it)));return;}const keep=omBest(omStats(it)),ch=isCharm(it),C=ch&&CHARM[it.size];
  const n=ch?Math.max(omStats(it).length,1):Math.max(rerollN(it),3);
  const P=(ch?charmPool(it,it.cls):affPool(it)).filter(k=>k!==keep.k&&!(k==='resist'&&RES_KEYS.includes(keep.k))),pre=isPre(keep.k)?1:0;
  const keys=n>1?keysWithCat(it,P,n-1,ch?9:MAX_PRE-pre,ch?9:MAX_SUF-(1-pre)):[];
  it.affs=(ch?it.affs.filter(a=>a.k==='skill'):[]).concat([keep],keys.map(x=>newAff(it,x)));}
function omTakeOff(it){if(!it.om)return;curAdd(it.om);delete it.om;playSfx('click');}
// ---------- the blood altar ----------
const OM_PRICE={hard:'monsters here deal 30% more damage',weak:'you deal 25% less damage here'};
let OM=null; // the altar whose bargain is running
function placeAltar(depth,q,always){if(!q||!always&&Math.random()>=OM_CHANCE)return;
  G.feats.push({kind:'altar',x:q.x,y:q.y,r:22,done:false,om:'om_'+pick(Object.keys(OMENS)),price:pick(Object.keys(OM_PRICE)),sure:false,
    get label(){return this.sure?'Tap again to accept':'Blood altar: '+CURS[this.om].name;},use:useAltar,zdraw:drawAltar});}
function useAltar(f){const n=G.enemies.filter(e=>!e.dead&&!e.summoned&&e.type!=='thief').length;
  if(n<OM_MIN){toast('The altar is silent','Too few monsters are left here to pay it');return;}
  if(!f.sure){f.sure=true;toast(CURS[f.om].name,`Price: ${OM_PRICE[f.price]}. Kill ${Math.min(OM_KILLS,Math.floor(n*0.8))} monsters and it's yours. Tap again to accept.`,true);playSfx('click');return;}
  f.done=true;f.need=Math.min(OM_KILLS,Math.floor(n*0.8));f.got=0;OM=f;
  playSfx('shrine');playSfx('warn',0.3);burst(f.x,f.y,40,'#e03040',240);G.shake=Math.max(G.shake,8);toast('The bargain is made',`Kill ${f.need} monsters`);}
const omLive=()=>OM&&G.feats.includes(OM)&&!G.inTown&&G.p&&!G.p.dead?OM:null;
const omTaken=()=>{const f=omLive();return f&&f.price==='hard'?OM_DMG:1;};
const omDealt=()=>{const f=omLive();return f&&f.price==='weak'?OM_WEAK:1;};
function omTick(){if(OM&&!omLive()){OM=null;toast('The bargain is broken','No omen this time');}}
// game.js killEnemy
function omKill(e,kind){
  if(kind==='boss'&&Math.random()<OM_BOSS)G.loot.push({x:e.x,y:e.y,cur:'om_'+pick(Object.keys(OMENS)),t:0});
  const f=omLive();if(!f||e.summoned||e.type==='thief')return;
  if(++f.got>=f.need){OM=null;curAdd(f.om);playSfx('unique');toast(CURS[f.om].name+' is yours','Use it at the Crafting Bench',true);}
  else if(f.got%10===0)floatText(G.p.x,G.p.y-50,`🩸 ${f.got}/${f.need}`,'#ff7080',false);}
const omHud=()=>{const f=omLive();return f?`🩸 ${f.got}/${f.need}  `:'';};
function drawAltar(f){if(!G.explored[tileIdx(f.x,f.y)])return;const C=CURS[f.om],x=f.x,y=f.y,t=G.time,on=OM===f,g=0.6+0.4*Math.sin(t*(on?5:2));
  ctx.save();ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.ellipse(x,y+12,38,13,0,0,TAU);ctx.fill();
  if(propArt(ctx,'altar',x,y+14,1.3)){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=f.done&&!on?0.18:g*0.75;ctx.drawImage(sparkSprite('230,30,40'),x-46,y-58,92,66);ctx.restore();}
  else{ctx.fillStyle='#3b3438';ctx.strokeStyle='#120d0f';ctx.lineWidth=2;ctx.fillRect(x-28,y-16,56,28);ctx.strokeRect(x-28,y-16,56,28);
  ctx.fillStyle='#4d4348';ctx.fillRect(x-34,y-26,68,12);ctx.strokeRect(x-34,y-26,68,12);
  ctx.fillStyle='#8a0f1c';ctx.globalAlpha=f.done&&!on?0.35:g;ctx.beginPath();ctx.ellipse(x,y-21,24,4.5,0,0,TAU);ctx.fill();ctx.fillRect(x-14,y-16,4,17);ctx.fillRect(x+9,y-16,3,11);}
  ctx.globalAlpha=1;ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000';
  const say=(s,dy,col,sz)=>{ctx.font=sz+'px Georgia';ctx.strokeText(s,x,y+dy);ctx.fillStyle=col;ctx.fillText(s,x,y+dy);};
  if(on){say(`${C.ic} ${f.got}/${f.need}`,-42,'#ff7080',13);}
  else if(!f.done){ctx.font='26px Georgia';ctx.globalAlpha=0.75+0.25*g;ctx.fillText(C.ic,x,y-42+Math.sin(t*2)*4);ctx.globalAlpha=1;
    say(C.name,-86,C.col,12);say('Price: '+OM_PRICE[f.price],-72,'#ff9aa0',10);}
  ctx.restore();}
