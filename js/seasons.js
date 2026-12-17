'use strict';
// v1.0.180: Seasons. Every three months (calendar quarters; Oct-Dec 2026 is Season 1) has one twist. A hero made with the
// Season tick (c.season = 's1', 's2'...) lives under that twist for good, and has its own stash, so a season is a fresh
// start. Gold, currency and the Book stay shared. Twists rotate through SEASON_TW; append one there (and in seasonStats /
// seasonTaken if it changes numbers) to add another.
const SEASON_TW=[{k:'glass',name:'Glass Cannons',d:'You deal 35% more damage and take 35% more'},{k:'plenty',name:'Plenty',d:'60% more gold from the ground'},{k:'haste',name:'Haste',d:'+15% attack speed and +10% move speed'}];
// Held back for the game release (v1.0.185): to switch on, move these to the END of SEASON_TW (Seasons 1-3 must keep
// their twist). Their effects are already in seasonStats / seasonTaken.
const SEASON_LATER=[{k:'elements',name:'Elemental',d:'Your added elemental damage is doubled'},{k:'swift',name:'Swift Mind',d:'Skill cooldowns are 15% shorter'},{k:'fortune',name:'Fortune',d:'+30% item rarity, but you take 15% more damage'}];
let pickSeason=false;
const SEASONS_ON=false; // hidden until the game release (v1.0.186); heroes already made in a season keep it
const seasonTw=n=>SEASON_TW[((n-1)%SEASON_TW.length+SEASON_TW.length)%SEASON_TW.length];
function seasonNow(d){d=d||new Date();const n=(d.getFullYear()-2026)*4+Math.floor(d.getMonth()/3)-2;return {id:'s'+n,n,tw:seasonTw(n)};}
function seasonOf(c){const m=c&&typeof c.season==='string'&&/^s(\d+)$/.exec(c.season);return m?{id:c.season,n:+m[1],tw:seasonTw(+m[1])}:null;}
function seasonStats(c,s){const S=seasonOf(c);if(!S)return;const k=S.tw.k;
  if(k==='glass')s.dmg+=35;else if(k==='plenty')s.gold=(s.gold||0)+60;else if(k==='haste'){s.aspd+=15;s.move+=10;}
  else if(k==='elements')for(const a in ADD_ELEM)s[a]*=2; /* on top of ADD_CAP: that is the twist */
  else if(k==='swift')s.cdr+=15;else if(k==='fortune')s.rarity=(s.rarity||0)+30;}
const seasonTaken=()=>{const S=seasonOf(G.char);return !S?1:S.tw.k==='glass'?1.35:S.tw.k==='fortune'?1.15:1;};
function renderSeasonPick(){const S=seasonNow(),b=$('seasonPick');b.classList.toggle('hidden',!SEASONS_ON);b.classList.toggle('on',pickSeason);b.innerHTML=`<span class="box"></span> 🌱 Season ${S.n}: ${S.tw.name}. ${S.tw.d}. Own stash`;}
tap('seasonPick',()=>{pickSeason=!pickSeason;renderSeasonPick();renderSkipPick();});
