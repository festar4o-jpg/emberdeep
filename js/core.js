'use strict';
// Shared helpers, save storage and the global game state G.
// ---------- helpers ----------
const $=id=>document.getElementById(id);
const rand=(a,b)=>a+Math.random()*(b-a);
const randi=(a,b)=>Math.floor(rand(a,b+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const TAU=Math.PI*2;
const pct=v=>Math.round(v*100)+'%';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const angDiff=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return Math.abs(d);};

// ---------- saves ----------
// Game version: shown in the pause menu; bump it (and VERSION in sw.js) after every change.
const GAME_VERSION='1.0.207';
const SAVE_KEY='emberdeep_v1';
let SAVES=[];
// v1.0.183: one fresh start with the skill tree (agreed: only test saves existed). Runs once, keeps Settings.
// Never add another of these: from here on old saves are migrated (items.js migrateChar).
const FRESH_KEY='ed_fresh183'; // not 'emberdeep…': Restore backup (backup.js) replaces those, and must not set off the wipe again
try{if(!localStorage.getItem(FRESH_KEY)){const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('emberdeep')&&k!=='emberdeep_settings')ks.push(k);}
  for(const k of ks)localStorage.removeItem(k);localStorage.setItem(FRESH_KEY,'1');}}catch(e){}
try{SAVES=JSON.parse(localStorage.getItem(SAVE_KEY))||[];}catch(e){SAVES=[];}
// backupSoon(): every store*() calls it; js/backup.js sets the hook (the Android app copies saves outside the app)
let backupHook=null;const backupSoon=()=>{if(backupHook)backupHook();};
// Writes to the phone's storage. When it is full, the oldest backup copy (kept from save format changes, '_backup')
// is deleted and the write tried again, until it fits or no backups are left; then a warning (at most once a minute).
// Backups are only ever deleted when the space is needed.
let saveWarnT=-1e9;
function storeSafe(k,v){for(let n=0;n<20;n++){try{localStorage.setItem(k,v);return true;}catch(e){if(!dropOldestBackup())break;}}
  const now=Date.now();if(now-saveWarnT>60000){saveWarnT=now;if(typeof toast==='function')toast("Couldn't save","Your phone's storage is full: free some space");}return false;}
function dropOldestBackup(){try{const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.includes('_backup'))ks.push(k);}
  if(!ks.length)return false;const ver=k=>{if(k.includes('prerestore'))return 1e9; /* the copy kept before a restore: last to go */const m=/_backup_v(\d+)/.exec(k);return m?+m[1]:0;};ks.sort((a,b)=>ver(a)-ver(b));localStorage.removeItem(ks[0]);return true;}catch(e){return false;}}
function storeSaves(){storeSafe(SAVE_KEY,JSON.stringify(SAVES));backupSoon();}
// v1.0.181: crashes stay on the phone. The last 20 errors are kept in ed_crashlog (not part of backups); Settings can copy them
// so a player can send them in. Nothing is ever sent anywhere by the game.
if(typeof window!=='undefined'){const logErr=(m,w)=>{try{const L=JSON.parse(localStorage.getItem('ed_crashlog')||'[]');L.push({t:new Date().toISOString(),v:typeof GAME_VERSION!=='undefined'?GAME_VERSION:'?',m:String(m).slice(0,300),w:String(w||'').slice(0,160)});localStorage.setItem('ed_crashlog',JSON.stringify(L.slice(-20)));}catch(e){}};
  window.addEventListener('error',e=>logErr(e.message,(e.filename||'').split('/').pop()+':'+e.lineno));window.addEventListener('unhandledrejection',e=>logErr(e.reason&&e.reason.message||e.reason,'promise'));}
function saveChar(){if(!G.char||G.char.fallen)return;if(G.p)G.char.potions=G.p.potions;const i=SAVES.findIndex(c=>c.id===G.char.id);if(i>=0)SAVES[i]=G.char;else SAVES.push(G.char);storeSaves();}

// ---------- game state ----------
const G={ehaz:[],feats:[],walls:[],nearFeat:null,paused:true,char:null,stats:null,p:null,enemies:[],proj:[],fx:[],parts:[],texts:[],loot:[],hazards:[],delayed:[],grid:null,explored:null,mapCv:null,lights:[],splats:[],hitStop:0,rooms:[],portal:null,boss:null,cam:{x:0,y:0},shake:0,time:0,flow:null,flowTile:-1,flowT:0,depth:1,bagFullT:0,exploreT:0,mmT:0,saveT:0};
const held=[false,false,false,false,false];
const keys={};
