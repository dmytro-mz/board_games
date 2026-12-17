// Sound effects, all synthesised with WebAudio (no audio files): card snaps, a soft shuffle and a little bell.

let ctx = null;
let out = null;
let muted = localStorage.getItem("schadenfreude.muted") === "1";
let volume = Number(localStorage.getItem("schadenfreude.volume") ?? 0.8);
let noiseBuffer = null;
const BOOST = 5;

export const isMuted = () => muted;
export const getVolume = () => volume;

export function setMuted(value) {
  muted = value;
  localStorage.setItem("schadenfreude.muted", value ? "1" : "0");
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  localStorage.setItem("schadenfreude.volume", String(volume));
  if (out) out.gain.setTargetAtTime(volume * BOOST, ctx.currentTime, 0.02);
}

// Browsers only start audio after a user gesture.
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    out = ctx.createGain();
    out.gain.value = volume * BOOST;
    out.connect(limiter).connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
}

// Closing the page frees the audio graph.
window.addEventListener("pagehide", () => {
  if (ctx && ctx.state !== "closed") ctx.close();
  ctx = null;
  out = null;
});

const ready = () => !muted && volume > 0 && ctx && ctx.state === "running";

function tone(freq, dur, { type = "sine", gain = 0.06, at = 0, slide = 0, attack = 0.012 } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur, { gain = 0.06, at = 0, freq = 2500, q = 0.9, slide = 0, type = "bandpass" } = {}) {
  if (!ready()) return;
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t);
  if (slide) filter.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  filter.Q.value = q;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(out);
  src.start(t);
  src.stop(t + dur + 0.05);
}

const tick = (at = 0, freq = 3000, gain = 0.04) => {
  noise(0.03, { gain, freq, q: 3, at });
  tone(freq / 5, 0.05, { type: "triangle", gain: gain * 0.5, at, slide: 0.8 });
};
const bell = (freq, at = 0, gain = 0.045) => {
  tone(freq, 0.7, { type: "sine", gain, at, attack: 0.006 });
  tone(freq * 2.01, 0.4, { type: "sine", gain: gain * 0.35, at, attack: 0.006 });
};
// a card slapped down: a short papery whack and a soft thud
const slap = (at = 0, gain = 0.09) => {
  noise(0.07, { gain, freq: 1800, q: 0.8, at, slide: 0.5 });
  tone(150, 0.08, { type: "triangle", gain: gain * 0.7, at, slide: 0.6 });
};
const flick = (at = 0, gain = 0.04) => noise(0.05, { gain, freq: 4200, q: 1.1, at, slide: 0.6 });

export const sfx = {
  select: () => tick(0, 3600, 0.03),
  // the deal: a riffle of flicks, then the turned-up card
  deal: (cards = 8) => {
    for (let i = 0; i < Math.min(cards, 14); i++) flick(0.12 + i * 0.075, 0.035);
  },
  turnUp: () => {
    noise(0.12, { gain: 0.05, freq: 2400, q: 0.7, slide: 2 });
    tone(520, 0.12, { type: "triangle", gain: 0.03, slide: 1.3, at: 0.05 });
  },
  play: () => slap(0, 0.08),
  // two equal values cancel: a hollow little pop
  pair: () => {
    tone(330, 0.12, { type: "triangle", gain: 0.04, slide: 0.5 });
    tone(247, 0.16, { type: "sine", gain: 0.035, at: 0.09, slide: 0.6 });
  },
  // sweeping the trick to its winner
  trick: (mine = false) => {
    noise(0.28, { gain: 0.04, freq: 1500, q: 0.7, slide: 2.2 });
    if (mine) {
      bell(784, 0.18, 0.04);
      bell(1047, 0.3, 0.035);
    } else tone(300, 0.14, { type: "triangle", gain: 0.03, at: 0.1, slide: 0.8 });
  },
  hit: () => {
    bell(784, 0, 0.035);
    bell(988, 0.1, 0.035);
  },
  miss: () => {
    tone(260, 0.2, { type: "triangle", gain: 0.035, slide: 0.7 });
  },
  turn: () => {
    bell(880, 0, 0.04);
    bell(1175, 0.14, 0.04);
  },
  chat: () => tone(1400, 0.08, { type: "triangle", gain: 0.03 }),
  error: () => tone(160, 0.2, { type: "sawtooth", gain: 0.04, slide: 0.7 }),
  win: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, i * 0.13, 0.05));
  },
  end: () => {
    [392, 523, 659].forEach((f, i) => bell(f, i * 0.16, 0.04));
  },
};
