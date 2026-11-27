// audio.js — all sound is synthesised with WebAudio: engine hum, wind, splash,
// radio blips. No audio files, no network. Starts on first user gesture.
export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windSrc = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Engine: two detuned saws through a lowpass, gain follows throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 93;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 320;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt); engineOsc2.connect(filt);
    filt.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start(); engineOsc2.start();
    // Wind: looped filtered noise buffer.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = buf; windSrc.loop = true;
    const windFilt = ctx.createBiquadFilter();
    windFilt.type = 'bandpass'; windFilt.frequency.value = 500; windFilt.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilt); windFilt.connect(windGain); windGain.connect(ctx.destination);
    windSrc.start();
    return ctx;
  }

  function blip(freq, dur, type, vol) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }

  return {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    setEngine(throttle, speed) {
      if (!ctx || muted) return;
      if (engineOsc) engineOsc.frequency.value = 55 + throttle * 55 + speed * 0.2;
      if (engineGain) engineGain.gain.value = 0.015 + throttle * 0.05;
      if (windGain) windGain.gain.value = Math.min(0.06, speed * 0.0006);
    },
    splash() { blip(220, 0.35, 'sine', 0.2); blip(110, 0.5, 'triangle', 0.15); },
    drop() { blip(520, 0.12, 'square', 0.08); },
    pickup() { blip(660, 0.15, 'sine', 0.14); setTimeout(() => blip(880, 0.2, 'sine', 0.14), 140); },
    stall() { blip(180, 0.4, 'sawtooth', 0.12); },
    complete() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'sine', 0.15), i * 130)); },
    crash() { blip(90, 0.7, 'sawtooth', 0.2); },
    toggleMute() { muted = !muted; return muted; },
  };
}
