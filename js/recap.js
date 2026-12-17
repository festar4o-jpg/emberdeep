'use strict';
// v1.0.259: the death recap. p.hits holds the last hits taken (burning, poison, lava and ground damage: one growing line
// each); checkDeath freezes them into p.recap for the death screen (game.js) and the Hall of the Fallen (hardcore.js).
const RECAP_N=5,RECAP_T=15; // lines shown; seconds before the death a line may be from
// Takes d from Energy Shield and Life (pass: the share that goes past the shield) and writes it down.
function recapTake(p,d,pass,who,atk,el,dot){
  if(trialTake(p,d))return; /* trials.js: Honour instead of Life */
  const es0=p.es||0,life=esTake(p,d,pass),es=es0-(p.es||0),t=G.time,H=p.hits||(p.hits=[]);
  p.hp-=life;leTake(p); /* lastember.js */if(es+life<=0)return;
  if(dot){const i=H.findIndex(h=>h.dot&&h.who===who&&t-h.t<1.5);
    if(i>=0){const h=H.splice(i,1)[0];h.t=t;h.es+=es;h.life+=life;H.push(h);return;}}
  H.push({t,who,atk,el:el||'',es,life,dot:!!dot});if(H.length>RECAP_N)H.shift();}
const ZB_NAMES={sandspray:'Sand Spray',divebomb:'Dive Bomb',goldrain:'Gold Rain',hopslam:'Hop Slam',shardburst:'Shard Burst',shieldcharge:'Shield Charge',
  firebreath:'Fire Breath',magmaburst:'Magma Burst',lavatrail:'Lava Trail',bonecage:'Bone Cage',firewall:'Fire Wall'};
const zbName=m=>ZB_NAMES[m]||m[0].toUpperCase()+m.slice(1);
function recapTip(H){const k=H[H.length-1],S=G.stats;
  if(k.el){const v=Math.round(resOf(S,k.el));if(v<resCap(S)-15)return `Your ${RES_NAME[k.el]} resistance is ${v}% in ${DIFFS[G.char.diff||0].name}`;}
  if(k.who==='Lava')return 'Lava takes a share of your Life every moment: step out of it at once';
  const quick=H.filter(h=>!h.dot&&k.t-h.t<=1);
  if(quick.length>=3){const b=quick.find(h=>!/^(Melee|Shot|Attack)$/.test(h.atk));return `${quick.length} hits in 1 second: ${b?'try dodging '+b.atk:'dodge out when they gang up on you'}`;}
  if(k.dot)return `${k.who} finished you: get clear and drink a potion before your Life is low`;
  const pct=Math.round(100*(k.es+k.life)/S.life);
  if(pct>=35)return `${k.atk} took ${pct}% of your Life in one hit: try dodging it`;
  if(!k.el)return 'The last hit was Physical: more Armour would soften it';
  return 'Dodging makes you untouchable for a moment: save it for the big attacks';}
function recapMake(p){const H=(p.hits||[]).filter(h=>G.time-h.t<RECAP_T);p.hits=null;if(!H.length)return null;
  return {tip:recapTip(H),rows:H.map(h=>({s:Math.max(0,G.time-h.t),who:h.who,atk:h.atk,el:h.el,es:Math.round(h.es),life:Math.round(h.life)}))};}
// Also draws recaps read back from storage (the Hall), so nothing in it is trusted.
function recapHtml(R){if(!R||!Array.isArray(R.rows)||!R.rows.length)return '';
  const txt=v=>esc(String(v==null?'':v)),n=v=>Math.round(+v)||0,k=R.rows[R.rows.length-1];
  return `<div class="recap"><div class="recapby">Killed by <b>${txt(k.who)}</b></div>
    <table><tr><th></th><th>Who</th><th>Attack</th><th>Type</th><th>Shield</th><th>Life</th></tr>${R.rows.map(h=>`<tr${h===k?' class="kill"':''}>
      <td>${(Math.max(0,+h.s)||0).toFixed(1)}s</td><td>${txt(h.who)}${h===k?'<small>Killing blow</small>':''}</td><td>${txt(h.atk)}</td>
      <td style="color:${RES_COL[h.el]||'#cfc6b8'}">${RES_NAME[h.el]||'Physical'}</td><td>${n(h.es)}</td><td>${n(h.life)}</td></tr>`).join('')}</table>
    ${R.tip?`<div class="recaptip">💡 ${txt(R.tip)}</div>`:''}</div>`;}
