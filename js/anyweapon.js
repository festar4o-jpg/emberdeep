'use strict';
// The basic attacks never go dead: held without the weapon they need (gemdefs.js), they become a plain attack with the
// weapon that is held. A bow shoots, a caster weapon fires a bolt, a melee weapon or bare hands swing. That plain attack
// is not the skill, so the skill's changes and unique powers don't apply to it.
function weaponFam(){const s=G.stats,h=s.mh||s.oh;return h?WEAPON_KIND[h.wt]||null:null;}
// [damage at rank r, resource per hit, extra pierce, more options for the hit]
const WBASIC={warden:{0:[r=>1+0.12*(r-1),7,0,{}],5:[r=>1.6+0.14*(r-1),10,0,{bleed:true}]},
  ashenmonk:{0:[r=>1+0.12*(r-1),4,0,{}]},
  duskblade:{0:[r=>1+0.12*(r-1),4,0,{}]},
  stormlancer:{0:[r=>1+0.12*(r-1),4,0,{}]},
  ranger:{0:[r=>0.9+0.13*(r-1),3,0,{}],5:[r=>1.8+0.16*(r-1),2,99,{}]}};
function weaponBasic(fam,r,[dmg,gain,pierce,o]){const p=G.p,m=dmg(r),w=wOf(G.char.equip.mainhand)||FIST;
  if(fam==='melee'){const t=nearest(p.x,p.y,170);if(t)p.face=Math.atan2(t.y-p.y,t.x-p.x);
    for(const e of G.enemies){if(e.dead||e.hidden||dist(e,p)>=w.reach+e.r||angDiff(Math.atan2(e.y-p.y,e.x-p.x),p.face)>=w.arc)continue;hitEnemy(e,m,Object.assign({kb:60,weapon:true},o));gainRes(gain);}
  }else{const bow=fam==='bow';shoot(aimPoint(600),bow?760:600,bow?4:6,bow?'#e8dcc4':'#c48bff',Object.assign({mult:m,weapon:true,arrow:bow,pierce:(G.stats.pierce||0)+pierce,onhit:()=>gainRes(gain)},o));}
  startAtk(w.anim,'mh',0);}
for(const cls in WBASIC)for(const id in WBASIC[cls]){const sk=SKILLS[cls][id],own=sk.cast;
  sk.cast=function(r){if(!skillNeed(G.sk==null?+id:G.sk))return own.call(this,r);const was=G.sk;G.sk=null;try{weaponBasic(heldKinds()[0],r,WBASIC[cls][id]);}finally{G.sk=was;}};}
