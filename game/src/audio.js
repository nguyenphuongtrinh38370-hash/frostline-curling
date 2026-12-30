// Frostline Curling — synthesized sound, WebAudio only, no audio files.
let ctx = null;
let muted = false;
let slideGain = null;
let slideSrc = null;
let sweepGain = null;
let sweepSrc = null;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Slide: looping filtered noise, gain follows stone speed.
    const slideBuf = noiseBuffer(2);
    slideSrc = ctx.createBufferSource();
    slideSrc.buffer = slideBuf;
    slideSrc.loop = true;
    const slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'lowpass';
    slideFilter.frequency.value = 900;
    slideGain = ctx.createGain();
    slideGain.gain.value = 0;
    slideSrc.connect(slideFilter).connect(slideGain).connect(ctx.destination);
    slideSrc.start();
    // Sweep: looping bandpassed noise, gain while sweeping.
    const sweepBuf = noiseBuffer(2);
    sweepSrc = ctx.createBufferSource();
    sweepSrc.buffer = sweepBuf;
    sweepSrc.loop = true;
    sweepSrc.playbackRate.value = 1.7;
    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = 'bandpass';
    sweepFilter.frequency.value = 2400;
    sweepFilter.Q.value = 0.8;
    sweepGain = ctx.createGain();
    sweepGain.gain.value = 0;
    sweepSrc.connect(sweepFilter).connect(sweepGain).connect(ctx.destination);
    sweepSrc.start();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function unlockAudio() { ensure(); }

export function setMuted(m) {
  muted = m;
  if (ctx) ctx.destination.gain.value = muted ? 0 : 1;
}
export function isMuted() { return muted; }

// speed in px/s; 0 silences the slide loop.
export function setSlide(speed) {
  if (!ctx || !slideGain) return;
  const target = muted ? 0 : Math.min(0.16, (speed / 560) * 0.16);
  slideGain.gain.setTargetAtTime(target, ctx.currentTime, 0.06);
}

export function setSweep(on) {
  if (!ctx || !sweepGain) return;
  sweepGain.gain.setTargetAtTime(on && !muted ? 0.11 : 0, ctx.currentTime, 0.05);
}

function blip(freq, dur, type, vol, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Stone-on-stone click; strength 0..1 from impact speed.
export function playClick(strength) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  g.gain.setValueAtTime(Math.min(0.5, 0.12 + strength * 0.4), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.1);
}

export function playThrow() { ensure(); blip(320, 0.12, 'sine', 0.18); }
export function playScore() { blip(523, 0.16, 'sine', 0.22); blip(659, 0.2, 'sine', 0.22, 0.14); blip(784, 0.3, 'sine', 0.22, 0.28); }
export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.3, 'triangle', 0.2, i * 0.16));
}
export function playLose() { blip(392, 0.3, 'sine', 0.18); blip(311, 0.45, 'sine', 0.18, 0.22); }
