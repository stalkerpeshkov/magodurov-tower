import {joinLoop, loopPosition, preferences, soundScene, tracks} from './soundtrack.js';

const storageKey='magodurov.audio.v1';
let settings=preferences();
try { settings=preferences(JSON.parse(localStorage.getItem(storageKey))); } catch {}
let context, effectsBus, active, background=false, duck=1;
let slotMuted=false;
let scene=soundScene('menu'), lastScreen='', ticket=0, pending;
const cache=new Map(), positions=new Map();
const patterns={
  secret:[392,523,784],secretGold:[523,659,784,1047],secretRed:[392,523,659,784,1047,1319,1568],unlockCode:[330,494,659],badCode:[247,165,110],magicStart:[784,659,523,1047],
  edition:[587,880,1175,1760], patch:[930,147,466,110],
  wanted:[659,988], mostWanted:[523,784,988,1318,1568],
  click:[520], hero:[392,587], legendary:[523,659,784,1047], cursed:[294,220,147],
  flask:[440,660,880], reroll:[740,554,740], victory:[392,523,659,784,1047],
  revive:[330,494,659,988], defeat:[392,330,247,196], warning:[147,139,98],
  glitch:[740,185],spawn:[330,440,330],lever:[140,100],spin:[210,230],stop:[360,260],
  minor_curse:[440,330,220],major_curse:[390,260,130],special_curse:[330,220,110,70],
  blessing:[330,440,660],major_blessing:[440,660,880],jackpot:[523,659,784,1046,784,1046]
};
const hidden=()=>background || document.hidden;
function hook(name,detail={}) { window.dispatchEvent(new CustomEvent('game-audio',{detail:{name,...detail}})); }
function ramp(param, value, seconds) {
  const t=context.currentTime;
  const current=param.value;
  param.cancelScheduledValues(t);
  param.setValueAtTime(current,t);
  param.linearRampToValueAtTime(value,t+seconds);
}
function load(id) {
  if (!cache.has(id)) {
    const task=fetch(import.meta.env.BASE_URL+'music/'+id+'.mp3')
      .then(response=>{ if(!response.ok) throw Error('Music unavailable'); return response.arrayBuffer(); })
      .then(data=>context.decodeAudioData(data))
      .then(buffer=>joinLoop(buffer,tracks[id]))
      .catch(()=>{ cache.delete(id); return null; });
    cache.set(id,task);
  }
  return cache.get(id);
}
function targetGain(id) { return settings.music*scene.level*duck*tracks[id].gain; }
function fadeOut(seconds) {
  if (!active) return;
  const {id,source,gain,started,offset}=active;
  if(lastScreen!=='defeat') positions.set(id,loopPosition(id,offset+context.currentTime-started));
  ramp(gain.gain,0,seconds);
  source.stop(context.currentTime+seconds+.01);
  active=null;
}
async function sync() {
  if (!context || hidden()) return;
  const id=!slotMuted && settings.musicOn && settings.music>0 ? scene.track : null;
  if (pending===id && id) return;
  const token=++ticket;
  pending=null;
  if (!id) {
    fadeOut(!settings.musicOn || !settings.music ? .06 : lastScreen==='defeat' ? 1.2 : .55);
    return;
  }
  if (active?.id===id) { ramp(active.gain.gain,targetGain(id),.18); return; }
  pending=id;
  const buffer=await load(id);
  if (ticket!==token) return;
  pending=null;
  if (!buffer || hidden()) { fadeOut(.45); return; }
  const duration=id==='boss' ? .05 : .55;
  fadeOut(duration);
  const source=context.createBufferSource(), gain=context.createGain();
  source.buffer=buffer;
  source.loop=true;
  source.loopStart=tracks[id].start;
  source.loopEnd=tracks[id].end;
  gain.gain.value=0;
  source.connect(gain).connect(context.destination);
  source.onended=()=>{source.disconnect();gain.disconnect();};
  const offset=positions.get(id)??0;
  active={id,source,gain,started:context.currentTime,offset};
  source.start(0,offset);
  ramp(gain.gain,targetGain(id),duration);
  hook('music',{track:id,offset});
  // Keep battle + boss in a run. The menu recording can be released.
  if(id==='battle') cache.delete('menu');
  if(id==='menu') cache.delete('boss');
}
function apply() {
  try { localStorage.setItem(storageKey,JSON.stringify(settings)); } catch {}
  if(effectsBus) ramp(effectsBus.gain,!slotMuted && settings.effectsOn ? settings.effects : 0,.025);
  void sync();
}
function visibility() {
  if (!context) return;
  if(hidden()) { ticket++; pending=null; void context.suspend().catch(()=>{}); }
  else { void context.resume().catch(()=>{}); void sync(); }
}
document.addEventListener('visibilitychange',visibility);
for(const event of ['pagehide','game-background','pageshow','game-foreground']) {
  window.addEventListener(event,()=>{background=event==='pagehide'||event==='game-background';visibility();});
}
export const audio={
  unlock() {
    if(hidden()) return;
    try {
      if (!context) {
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio) return;
        try {context=new Audio({sampleRate:32000});} catch {context=new Audio();}
        effectsBus=context.createGain();
        effectsBus.gain.value=settings.effectsOn ? settings.effects : 0;
        effectsBus.connect(context.destination);
      }
      if(context.state!=='running') void context.resume().catch(()=>{});
      if(!active) void sync();
    } catch { /* Sound is optional on older webviews. */ }
  },
  scene(screen,run,quiet=false) {
    const boss=run?.isBoss && !run.skippedFloor;
    if(screen!==lastScreen) {
      if(screen==='boss-intro') {positions.delete('boss');this.play('warning');}
      if(screen==='reward' && boss) this.play('victory');
      if(screen==='defeat') {this.play('defeat');positions.clear();}
      if(screen==='menu'||screen==='select') {positions.delete('battle');cache.delete('boss');}
      if(screen!=='random-event') {
        duck=1;
        if (slotMuted) {slotMuted=false;apply();}
      }
    }
    lastScreen=screen;
    scene=soundScene(screen,boss,quiet);
    if(context && !hidden() && settings.musicOn && settings.music>0) {
      if(screen==='boss-intro'||(screen==='reward' && run?.cleared%10===9)) void load('boss');
      if(screen==='select') void load('battle');
    }
    void sync();
  },
  play(name) {
    hook(name);
    if(slotMuted || !settings.effectsOn || !effectsBus || hidden()) return;
    const short=['click','hero','reroll','flask'].includes(name);
    (patterns[name]??[]).forEach((freq,i)=>{
      try {
        const osc=context.createOscillator(), env=context.createGain();
        const t=context.currentTime+i*(short ? .055:.1);
        osc.type=short?'triangle':'square';
        osc.frequency.value=freq;
        env.gain.setValueAtTime(.0001,t);
        env.gain.linearRampToValueAtTime(short ? .11:.055,t+.005);
        env.gain.exponentialRampToValueAtTime(.0001,t+(short ? .09:.18));
        osc.connect(env).connect(effectsBus);osc.start(t);osc.stop(t+.2);
      } catch {}
    });
  },
  duck(value) { duck=value;hook('duck',{factor:value});void sync(); },
  get settings(){return {...settings};},
  set(key,value) { settings=preferences({...settings,[key]:value});apply(); },
  get muted(){return slotMuted || (!settings.effectsOn && !settings.musicOn);},
  toggle() {
    if(!settings.effectsOn && !settings.musicOn) settings.effectsOn=true;
    else slotMuted=!slotMuted;
    apply();
    return this.muted;
  }
};
