'use strict';
// The class regions of the passive tree: a wheel of about 95 nodes out past the old tree for each class, joined to
// that class's start by a road. 12 notables on the spokes (6 themes, 2 each), a heart in the middle, 2 keystones on the
// outside. Other classes can walk in too. Loaded after passives.js; adds to PAS_NODES and PAS_EDGES.
PAS_SMALL.pet=['petdmg',5];
// Per class: direction of its region (degrees), heart, themes [small a, small b, notable a, notable b], keystones
// [name, power it grants, {more: damage x, life: Life x, move: added}].
const PAS_REGIONS={
  arcanist:{deg:0,heart:'Heart of the Arcanum',themes:[['spell','mreg','Raw Magic','Bottomless Mind'],['ignite','fire','Kindled Words','Cinder Script'],['shock','crit','Loose Current','Split Second'],
      ['cdr','area','Short Incantations','Wide Words'],['poison','spell','Black Ink','Foul Grammar'],['es','esdel','Scholar\'s Ward','Returning Veil']],
    keys:[['Archmage','ouroboros',{life:0.8}],['Living Battery','manaShield',{life:0.9}]]},
  gravecaller:{deg:75,heart:'Heart of the Grave',themes:[['pet','life','Heavy Bones','Marrow Feast'],['pet','ail','Restless Dead','Festering Touch'],['poison','pois','Grave Rot','Carrion King'],
      ['area','mreg','Death Speech','Deep Crypt'],['cdr','pet','Quick Burial','Second Summons'],['es','regen','Coffin Lid','Undying']],
    keys:[['Endless Legion','graveLegion',{more:0.9}],['Flesh to Bone','uqTwin',{life:0.9}]]},
  ashenmonk:{deg:128,heart:'Heart of Ash',themes:[['ignite','fire','Coal Fists','Burning Sutra'],['move','evade','Ash Step','Smoke Form'],['speed','area','Thousand Hands','Widening Ring'],
      ['pot','regen','Bitter Tea','Long Fast'],['ail','phys','Bell Breaker','Final Palm'],['mreg','res','Short Prayer','Calm Water']],
    keys:[['Prayer of Ash','uqPrayer',{life:0.85}],['Burning Body','burnAura',{life:0.88}]]},
  warden:{deg:180,heart:'Heart of the Keep',themes:[['armor','life','Plate Born','Ox Heart'],['block','dr','Tower Guard','Unmoved'],['bleed','phys','Butcher','Red Harvest'],
      ['thorns','loh','Iron Thorns','Blood Price'],['area','critd','Wide Swings','Headsman'],['res','regen','Oathbound','Second Breath']],
    keys:[['Colossus','',{life:1.3,more:0.88}],["Berserker's Oath",'bloodrage',{life:0.85}]]},
  stormlancer:{deg:232,heart:'Heart of the Storm',themes:[['shock','light','Live Point','Thunderhead'],['speed','pen','Fast Front','Through Stone'],['area','critd','Rolling Thunder','Sky Splitter'],
      ['pot','armor','Storm Draught','Weathered'],['mreg','res','Quick Return','Gathering Charge'],['evade','loh','Between Drops','Feeding Current']],
    keys:[['Lightning Rod','uqCoat',{life:0.9}],['Thunder God','uqBolt',{life:0.85}]]},
  ranger:{deg:290,heart:'Heart of the Wild',themes:[['crit','critd','Keen Eye','Killing Shot'],['area','phys','Scatter','Broadheads'],['pet','pot','Alpha','Den Mother'],
      ['ail','pois','Viper Tips','Slow Death'],['move','evade','Light Boots','Never There'],['mreg','pen','Trail Sense','Clean Through']],
    keys:[['Alpha Bond','wildHunt',{more:0.85}],["Sniper's Patience",'uqStill',{move:-15}]]},
  // v1.0.268. late: built after the shared wheels, farther out, so nothing that was already on the tree moves.
  duskblade:{deg:325,dist:3050,late:1,heart:'Heart of Dusk',themes:[['crit','critd','Open Throat','Last Sight'],['move','evade','Soft Soles','Not There'],['poison','pois','Nightshade Oil','Slow Cup'],
      ['bleed','phys','Red Silk','Short Blade'],['area','cdr','Wide Snares','Quick Hands'],['speed','loh','Two Knives','Taking Blade']]
    ,keys:[['The Long Dark','duskLong',{life:0.88}],['Tripwire','duskTraps',{more:0.9}]]}
};
// Between each pair of neighbouring regions: a shared wheel with 5 notables and a road into both regions.
// [class, class, name of its middle node, four themes [small, notable]].
const PAS_BETWEEN=[
  ['arcanist','gravecaller','The Ossuary Library',[['pet','Bound Servants'],['mreg','Candle Debt'],['cold','Forbidden Index'],['es','Dust Lungs']]],
  ['gravecaller','ashenmonk','The Pyre Yard',[['ignite','Funeral Flame'],['pot','Warm Ashes'],['pet','Cinder Servants'],['fire','Last Rites']]],
  ['ashenmonk','warden','The Iron Temple',[['armor','Bronze Skin'],['thorns','Hammer Prayer'],['life','Temple Ox'],['evade','Turned Blade']]],
  ['warden','stormlancer','The Thunder Gate',[['block','Grounded Shield'],['shock','Iron Lightning'],['pen','Opening Bolt'],['dr','Gatekeeper']]],
  ['stormlancer','ranger','The Open Sky',[['area','Long Reach'],['critd','Falling Star'],['speed','Crosswind'],['evade','Feather Weight']]],
  ['ranger','arcanist','The Witchwood',[['poison','Nightshade'],['mreg','Old Paths'],['ail','Nettle Sting'],['res','Bark Skin']]]
];
const PAS_RKEY={};
(function(){const N=PAS_NODES,D=Math.PI/180,
  add=(id,x,y,t,o)=>N[id]=Object.assign({id,x:Math.round(x),y:Math.round(y),t,adj:[]},o),
  link=(a,b)=>{N[a].adj.push(b);N[b].adj.push(a);PAS_EDGES.push([a,b]);},
  small=th=>({st:[PAS_SMALL[th].slice()],th}),
  big=(a,b)=>[[PAS_SMALL[a][0],PAS_SMALL[a][1]*4],[PAS_SMALL[b][0],PAS_SMALL[b][1]*2]];
  const region=cls=>{const R=PAS_REGIONS[cls],a0=R.deg*D,cx=Math.cos(a0)*(R.dist||1980),cy=-Math.sin(a0)*(R.dist||1980),
    at=(r,a)=>[cx+Math.cos(a)*r,cy-Math.sin(a)*r],id=s=>`${cls}:${s}`,sp=k=>a0+Math.PI+k*TAU/12;
    add(id('heart'),cx,cy,'notable',{name:R.heart,st:[['lifepct',5],['ares',5]],side:cls});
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
      add(id('kr'+j),...at(670,sp(k)),'small',small('life'));link(id('out'+k),id('kr'+j));
      add(ks,...at(775,sp(k)),'key',{name,desc:txt.concat(cost).join(' · '),ks});link(id('kr'+j),ks);});
    // the road: from the class's start to the rim node that faces it
    const S=N[pasStart({cls})],E=N[id('out0')],L=Math.hypot(E.x-S.x,E.y-S.y),others=Object.values(N);let prev=S.id,pts=null;
    // straight if it fits, else bowed to whichever side first misses the nodes already there
    for(const b of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6]){pts=[1,2,3,4,5,6,7].map(j=>{const f=j/8,o=Math.sin(f*Math.PI)*b*55;return [S.x+(E.x-S.x)*f-(E.y-S.y)/L*o,S.y+(E.y-S.y)*f+(E.x-S.x)/L*o];});
      if(pts.every(([x,y])=>others.every(q=>Math.hypot(q.x-x,q.y-y)>=40)))break;}
    pts.forEach(([x,y],j)=>{const n=id('road'+(j+1));add(n,x,y,'small',small(R.themes[0][j&1]));link(prev,n);prev=n;});
    link(prev,E.id);};
  for(const cls in PAS_REGIONS)if(!PAS_REGIONS[cls].late)region(cls);
  for(const [A,B,name,T] of PAS_BETWEEN){const id=s=>`${A}+${B}:${s}`,a=PAS_REGIONS[A].deg,b=PAS_REGIONS[B].deg,mid=(a+((b-a+360)%360)/2)*D,others=Object.values(N);
    const shape=(cx,cy)=>{const L=[];for(let i=0;i<16;i++)L.push([cx+Math.cos(i*TAU/16)*195,cy-Math.sin(i*TAU/16)*195]);
      for(let i=0;i<4;i++)L.push([cx+Math.cos(i*TAU/4)*105,cy-Math.sin(i*TAU/4)*105]);L.push([cx,cy]);return L;};
    let pts=null;for(const r of [1600,1500,1700,1400,1800,2450,2350,2550]){pts=shape(Math.cos(mid)*r,-Math.sin(mid)*r);
      if(pts.every(([x,y])=>others.every(q=>Math.hypot(q.x-x,q.y-y)>=60)))break;}
    for(let i=0;i<16;i++)add(id('r'+i),...pts[i],'small',small(T[i>>2][0]));
    add(id('mid'),...pts[20],'notable',{name,st:[['lifepct',4],['ares',5]]});
    for(let i=0;i<4;i++){const [k,n]=T[i];add(id('n'+i),...pts[16+i],'notable',{name:n,st:big(k,k==='res'?'regen':'res')});link(id('r'+i*4),id('n'+i));link(id('n'+i),id('mid'));}
    for(let i=0;i<16;i++)link(id('r'+i),id('r'+(i+1)%16));
    for(const [j,cls] of [A,B].entries()){ // a road from the closest ring node to the closest node on that region's rim
      let best=null,bd=1e9;for(let i=0;i<16;i++)for(const q of others)if(q.id.startsWith(cls+':rim')||q.id.startsWith(cls+':out')){const d=Math.hypot(q.x-N[id('r'+i)].x,q.y-N[id('r'+i)].y);if(d<bd){bd=d;best=[N[id('r'+i)],q];}}
      const [S,E]=best,n=Math.max(1,Math.min(15,Math.round(bd/62)-1)),now=Object.values(N);let way=null;
      for(const bow of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6]){way=Array.from({length:n},(_,m)=>{const f=(m+1)/(n+1),o=Math.sin(f*Math.PI)*bow*50;return [S.x+(E.x-S.x)*f-(E.y-S.y)/bd*o,S.y+(E.y-S.y)*f+(E.x-S.x)/bd*o];});
        if(way.every(([x,y])=>now.every(q=>Math.hypot(q.x-x,q.y-y)>=38)))break;}
      let prev=S.id;way.forEach(([x,y],m)=>{const k=id(`road${j}_${m}`);add(k,x,y,'small',small(T[(m+j)%4][0]));link(prev,k);prev=k;});link(prev,E.id);}}
  for(const cls in PAS_REGIONS)if(PAS_REGIONS[cls].late)region(cls);
})();
// passives.js pasFinal: what a region keystone does
function pasRegionKeys(s,K){for(const k in K){const F=PAS_RKEY[k];if(!F)continue;
  if(F.pw)(s.pw||(s.pw={}))[F.pw]=true;if(F.more)s.more=(s.more||1)*F.more;if(F.life)s.life*=F.life;if(F.move)s.move=(s.move||0)+F.move;}}
