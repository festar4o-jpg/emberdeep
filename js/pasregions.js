'use strict';
// The class regions of the passive tree: a wheel of about 95 nodes out past the old tree for each class, joined to
// that class's start by a road. 12 notables on the spokes (6 themes, 2 each), a heart in the middle, 2 keystones on the
// outside. Other classes can walk in too. Loaded after passives.js; adds to PAS_NODES and PAS_EDGES.
PAS_SMALL.pet=['petdmg',5];
// Per class: direction of its region (degrees), heart, themes [small a, small b, notable a, notable b], keystones
// [name, power it grants, {more: damage x, life: Life x, move: added}].
const PAS_REGIONS={
  arcanist:{deg:0,heart:'Heart of the Arcanum',themes:[['spell','mana','Raw Magic','Bottomless Mind'],['ignite','dmg','Kindled Words','Cinder Script'],['shock','crit','Loose Current','Split Second'],
      ['cdr','speed','Short Incantations','Quick Tongue'],['poison','spell','Black Ink','Foul Grammar'],['life','res','Scholar\'s Vigour','Warded Skin']],
    keys:[['Archmage','ouroboros',{life:0.8}],['Living Battery','manaShield',{life:0.9}]]},
  gravecaller:{deg:75,heart:'Heart of the Grave',themes:[['pet','life','Heavy Bones','Marrow Feast'],['pet','speed','Restless Dead','Rattling March'],['poison','dmg','Grave Rot','Carrion King'],
      ['spell','mana','Death Speech','Deep Crypt'],['cdr','pet','Quick Burial','Second Summons'],['dr','regen','Coffin Lid','Undying']],
    keys:[['Endless Legion','graveLegion',{more:0.9}],['Flesh to Bone','uqTwin',{life:0.9}]]},
  ashenmonk:{deg:128,heart:'Heart of Ash',themes:[['ignite','dmg','Coal Fists','Burning Sutra'],['move','evade','Ash Step','Smoke Form'],['speed','crit','Thousand Hands','Still Eye'],
      ['life','regen','Iron Breath','Long Fast'],['critd','dmg','Bell Breaker','Final Palm'],['cdr','res','Short Prayer','Calm Water']],
    keys:[['Prayer of Ash','uqPrayer',{life:0.85}],['Burning Body','burnAura',{life:0.88}]]},
  warden:{deg:180,heart:'Heart of the Keep',themes:[['armor','life','Plate Born','Ox Heart'],['block','dr','Tower Guard','Unmoved'],['bleed','dmg','Butcher','Red Harvest'],
      ['speed','loh','War Rhythm','Blood Price'],['crit','critd','Gap in the Armour','Headsman'],['res','regen','Oathbound','Second Breath']],
    keys:[['Colossus','',{life:1.3,more:0.88}],["Berserker's Oath",'bloodrage',{life:0.85}]]},
  stormlancer:{deg:232,heart:'Heart of the Storm',themes:[['shock','dmg','Live Point','Thunderhead'],['speed','move','Fast Front','Tailwind'],['crit','critd','Lightning Eye','Sky Splitter'],
      ['life','armor','Storm Mail','Weathered'],['cdr','res','Quick Return','Gathering Charge'],['evade','loh','Between Drops','Feeding Current']],
    keys:[['Lightning Rod','uqCoat',{life:0.9}],['Thunder God','uqBolt',{life:0.85}]]},
  ranger:{deg:290,heart:'Heart of the Wild',themes:[['crit','critd','Keen Eye','Killing Shot'],['speed','dmg','Quick Draw','Broadheads'],['pet','life','Alpha','Den Mother'],
      ['poison','dmg','Viper Tips','Slow Death'],['move','evade','Light Boots','Never There'],['cdr','res','Trail Sense','Long Breath']],
    keys:[['Alpha Bond','wildHunt',{more:0.85}],["Sniper's Patience",'uqStill',{move:-15}]]}
};
const PAS_RKEY={};
(function(){const N=PAS_NODES,D=Math.PI/180,
  add=(id,x,y,t,o)=>N[id]=Object.assign({id,x:Math.round(x),y:Math.round(y),t,adj:[]},o),
  link=(a,b)=>{N[a].adj.push(b);N[b].adj.push(a);PAS_EDGES.push([a,b]);},
  small=th=>({st:[PAS_SMALL[th].slice()],th}),
  big=(a,b)=>[[PAS_SMALL[a][0],PAS_SMALL[a][1]*4],[PAS_SMALL[b][0],PAS_SMALL[b][1]*2]];
  for(const cls in PAS_REGIONS){const R=PAS_REGIONS[cls],a0=R.deg*D,cx=Math.cos(a0)*1980,cy=-Math.sin(a0)*1980,
    at=(r,a)=>[cx+Math.cos(a)*r,cy-Math.sin(a)*r],id=s=>`${cls}:${s}`,sp=k=>a0+Math.PI+k*TAU/12;
    add(id('heart'),cx,cy,'notable',{name:R.heart,st:[['dmg',5],['lifepct',4]],side:cls});
    for(let k=0;k<12;k++){const T=R.themes[k>>1];
      add(id('hub'+k),...at(210,sp(k)),'small',small(T[k&1]));
      add(id('in'+k),...at(300,sp(k)),'small',small(T[k&1]));
      add(id('n'+k),...at(395,sp(k)),'notable',{name:T[2+(k&1)],st:big(T[k&1],T[1-(k&1)]),side:cls});
      add(id('out'+k),...at(485,sp(k)),'small',small(T[1-(k&1)]));
      link(id('hub'+k),id('in'+k));link(id('in'+k),id('n'+k));link(id('n'+k),id('out'+k));}
    for(let k=0;k<12;k++)link(id('hub'+k),id('hub'+(k+1)%12));
    for(const k of [0,3,6,9])link(id('heart'),id('hub'+k));
    for(let i=0;i<48;i++)if(i%4)add(id('rim'+i),...at(575,sp(i/4)),'small',small(R.themes[Math.floor(i/8)][i&1]));
    const rim=i=>i%4?id('rim'+i):id('out'+i/4);
    for(let k=0;k<12;k++){const p=N[id('out'+k)];[p.x,p.y]=at(575,sp(k)).map(Math.round);}
    for(let i=0;i<48;i++)link(rim(i),rim((i+1)%48));
    R.keys.forEach(([name,pw,fx],j)=>{const k=j?8:4,ks=id('key'+j);
      const got=pw?((UPOW[pw]||TRAITS[pw]||{}).t||pw):'',txt=[got,fx.life>1?`${Math.round((fx.life-1)*100)}% more maximum Life`:''].filter(Boolean),
        cost=[fx.life<1?`${Math.round((1-fx.life)*100)}% less maximum Life`:'',fx.more?`${Math.round((1-fx.more)*100)}% less damage`:'',fx.move?`${-fx.move}% slower movement`:''].filter(Boolean);
      PAS_RKEY[ks]=Object.assign({pw},fx);
      add(id('kr'+j),...at(670,sp(k)),'small',small('dmg'));link(id('out'+k),id('kr'+j));
      add(ks,...at(775,sp(k)),'key',{name,desc:txt.concat(cost).join(' · '),ks});link(id('kr'+j),ks);});
    // the road: from the class's start to the rim node that faces it
    const S=N[pasStart({cls})],E=N[id('out0')],L=Math.hypot(E.x-S.x,E.y-S.y),others=Object.values(N);let prev=S.id,pts=null;
    // straight if it fits, else bowed to whichever side first misses the nodes already there
    for(const b of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6]){pts=[1,2,3,4,5,6,7].map(j=>{const f=j/8,o=Math.sin(f*Math.PI)*b*55;return [S.x+(E.x-S.x)*f-(E.y-S.y)/L*o,S.y+(E.y-S.y)*f+(E.x-S.x)/L*o];});
      if(pts.every(([x,y])=>others.every(q=>Math.hypot(q.x-x,q.y-y)>=40)))break;}
    pts.forEach(([x,y],j)=>{const n=id('road'+(j+1));add(n,x,y,'small',small(R.themes[0][j&1]));link(prev,n);prev=n;});
    link(prev,E.id);}
})();
// passives.js pasFinal: what a region keystone does
function pasRegionKeys(s,K){for(const k in K){const F=PAS_RKEY[k];if(!F)continue;
  if(F.pw)(s.pw||(s.pw={}))[F.pw]=true;if(F.more)s.more=(s.more||1)*F.more;if(F.life)s.life*=F.life;if(F.move)s.move=(s.move||0)+F.move;}}
