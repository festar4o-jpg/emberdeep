'use strict';
// v1.0.176: controller support. A gamepad (standard layout, Bluetooth or USB) is turned into the same key events the
// keyboard makes, so every control, menu key and cast works exactly as with a keyboard. Polled once a frame (main.js).
//   left stick / d-pad  move      A attack (skill 1)   B dodge   X potion   Y use / talk (E)
//   RB RT LB LT         skills 2 3 4 5                 Back inventory      Start menu / close (Esc)
const PAD_KEYS={0:'KeyJ',1:'ShiftLeft',2:'KeyQ',3:'KeyE',5:'Digit2',7:'Digit3',4:'Digit4',6:'Digit5',8:'KeyI',9:'Escape',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'};
const PAD_DEAD=0.35,padOn={};let padSeen=false;
function padKey(code,down){if(!!padOn[code]===down)return;padOn[code]=down;dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code,bubbles:true}));}
function padTick(){let pads;try{pads=typeof navigator!=='undefined'&&navigator.getGamepads?navigator.getGamepads():null;}catch(e){return;}
  const pad=pads&&[...pads].find(p=>p&&p.connected);
  if(!pad){if(padSeen){padSeen=false;for(const c in padOn)padKey(c,false);}return;} // unplugged: let go of everything
  if(!padSeen){padSeen=true;if(typeof toast==='function')toast('Controller connected','A attack · B dodge · X potion · Y use');}
  if(pad.buttons[0]&&pad.buttons[0].pressed&&typeof $==='function'&&$('startOv')&&!$('startOv').classList.contains('hidden'))startTap(); // the Tap to start screen
  const want={};for(const b in PAD_KEYS)if(pad.buttons[b]&&pad.buttons[b].pressed)want[PAD_KEYS[b]]=true;
  const ax=pad.axes[0]||0,ay=pad.axes[1]||0;
  if(ax<-PAD_DEAD)want.ArrowLeft=true;if(ax>PAD_DEAD)want.ArrowRight=true;if(ay<-PAD_DEAD)want.ArrowUp=true;if(ay>PAD_DEAD)want.ArrowDown=true;
  for(const c of new Set([...Object.values(PAD_KEYS),...Object.keys(padOn)]))padKey(c,!!want[c]);}
