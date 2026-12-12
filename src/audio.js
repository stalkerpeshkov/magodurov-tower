// Shared lightweight audio adapter. Future music playback can subscribe to the same hooks.
let context,muted=false,volume=0.3;try{const saved=JSON.parse(localStorage.getItem('magodurov.audio.v1')??'null');muted=!!saved?.muted;volume=Math.min(1,Math.max(0,saved?.volume??0.3));}catch{}
const patterns={glitch:[740,185],spawn:[330,440,330],lever:[140,100],spin:[210,230],stop:[360,260],minor_curse:[440,330,220],major_curse:[390,260,130],special_curse:[330,220,110,70],blessing:[330,440,660],major_blessing:[440,660,880],jackpot:[523,659,784,1046,784,1046]};
function hook(name,detail={}){window.dispatchEvent(new CustomEvent('game-audio',{detail:{name,...detail}}));}
export const audio={
 unlock(){try{context??=new(window.AudioContext||window.webkitAudioContext)();void context.resume().catch(()=>{});}catch{}},
 play(name){hook(name);if(muted||!context||document.hidden)return;const notes=patterns[name]??[];notes.forEach((f,i)=>{try{const osc=context.createOscillator(),gain=context.createGain(),at=context.currentTime+i*.1;osc.type='square';osc.frequency.value=f;gain.gain.setValueAtTime(volume*.12,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.13);osc.connect(gain);gain.connect(context.destination);osc.start(at);osc.stop(at+.14);}catch{}});},
 duck(value){hook('duck',{factor:value});},
 get muted(){return muted;},toggle(){muted=!muted;try{localStorage.setItem('magodurov.audio.v1',JSON.stringify({muted,volume}));}catch{}if(muted)void context?.suspend().catch(()=>{});else this.unlock();return muted;},
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)void context?.suspend().catch(()=>{});else if(!muted)void context?.resume().catch(()=>{});});
