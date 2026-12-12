// Seconds in the supplied recordings, measured before the final cadences.
export const tracks = {
  menu:   { start: 5.70, end: 94.50, gain: .84 },
  battle: { start: 2.30, end: 76.09, gain: 1 },
  boss:   { start: 10.95, end: 137.34, gain: .94 }
};

export function soundScene(screen, boss, quiet) {
  const title = ['menu', 'intro', 'select'].includes(screen);
  const silent = ['defeat','boss-intro'].includes(screen);
  const track = silent ? null : title ? 'menu' :
    boss && ['battle','second-chance'].includes(screen) ? 'boss' : 'battle';
  const level = quiet || screen === 'second-chance' ? .22 :
    screen === 'random-event' ? .32 : ['reward','event-reward'].includes(screen) ? .52 : 1;
  return {track, level};
}

export function loopPosition(track, seconds) {
  const {start,end} = tracks[track];
  return seconds < end ? seconds : start + (seconds-start) % (end-start);
}

// Blend into the phrase immediately preceding loopStart, once per decoded file.
// Native Web Audio looping then needs no timers, even if rendering stalls.
export function joinLoop(buffer, {start,end}) {
  const rate = buffer.sampleRate;
  const n = Math.round(rate*.18);
  const a = Math.round(start*rate)-n, b = Math.round(end*rate)-n;
  if (b+n > buffer.length || a < 0) throw Error('Invalid music loop');
  for (let c=0;c<buffer.numberOfChannels;c++) {
    const data=buffer.getChannelData(c);
    for(let i=0;i<n;i++) {
      const w = .5-.5*Math.cos(Math.PI*i/(n-1));
      data[b+i] = data[b+i]*(1-w)+data[a+i]*w;
    }
  }
  return buffer;
}

export function preferences(saved={}) {
  const level = (v,fallback) => Number.isFinite(v) ? Math.min(1,Math.max(0,v)) : fallback;
  return {
    music:level(saved?.music,.35), effects:level(saved?.effects,saved?.volume == null ? .65 : level(saved.volume,.65)),
    musicOn:saved?.musicOn ?? !saved?.muted, effectsOn:saved?.effectsOn ?? !saved?.muted
  };
}
