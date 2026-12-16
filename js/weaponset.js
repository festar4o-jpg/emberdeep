'use strict';
// Two weapon sets (PoE2 style). The set in hand is c.equip.mainhand / offhand, as ever; the other one waits in c.w2.
// c.wset: which set is in hand (0: I, 1: II). c.sset {skill id: 0 or 1}: a skill tied to a set swaps to it when cast.
// shortcut: hits still in flight or burning on the ground use the stats of the set in hand when they land; snapshot
// damage at cast time if swapping behind a slow skill turns out too strong.
const WSET_NAME=['I','II'],AUTO_SWAP_GAP=0.25;
const setEquip=(c,id)=>{const n=c.sset&&c.sset[id];return n!=null&&n!==(c.wset||0)&&c.w2?c.w2:c.equip;};
function swapSet(quiet){const c=G.char;if(!c)return;const w=c.w2||{mainhand:null,offhand:null};
  c.w2={mainhand:c.equip.mainhand,offhand:c.equip.offhand};c.equip.mainhand=w.mainhand||null;c.equip.offhand=w.offhand||null;c.wset=1-(c.wset||0);
  refreshStats();playSfx('click');if(!quiet){if(G.p)floatText(G.p.x,G.p.y-G.p.r-24,'Weapon set '+WSET_NAME[c.wset],'#9fe4ff',false);saveChar();}}
function tapSwap(){const p=G.p;if(G.paused||!p||p.dead||p.spin>0||p.leap)return;swapSet();}
// Called by tryCast once a cast is going ahead: puts the skill's set in hand. False: not this moment, try again shortly.
function swapFor(id){const c=G.char,n=c.sset&&c.sset[id],p=G.p;if(n==null||n===(c.wset||0))return true;
  if(p.spin>0||p.leap||G.time<(p.swapAt||0))return false;p.swapAt=G.time+AUTO_SWAP_GAP;swapSet(true);return true;}
function setSkillSet(c,id,n){const S=c.sset||(c.sset={});if(n==null)delete S[id];else S[id]=n;}
// Save cleanup (gems.js fixTree).
function fixSets(c){c.wset=c.wset===1?1:0;const old=c.w2||{},w={mainhand:null,offhand:null};if(!Array.isArray(c.bag))c.bag=[];
  for(const s of ['mainhand','offhand']){const it=old[s]&&migrateItem(old[s]);if(!it)continue;
    if(fitsFor(c,it).includes(s)&&slotOpen(w,s))w[s]=it;else c.bag.push(it);}
  c.w2=w;const S={};for(const k in c.sset||{}){const n=c.sset[k];if((n===0||n===1)&&c.skills[+k]>0)S[k]=n;}c.sset=S;}
