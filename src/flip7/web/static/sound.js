// Sound effects, all synthesised with WebAudio (no audio files): card snaps, a soft shuffle and a little bell.

let ctx = null;
let out = null;
let muted = localStorage.getItem("flip7.muted") === "1";
let volume = Number(localStorage.getItem("flip7.volume") ?? 0.8);
let noiseBuffer = null;
const BOOST = 5;

export const isMuted = () => muted;
export const getVolume = () => volume;

export function setMuted(value) {
  muted = value;
  localStorage.setItem("flip7.muted", value ? "1" : "0");
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  localStorage.setItem("flip7.volume", String(volume));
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
  // the deal: a riffle of flicks
  deal: (cards = 6) => {
    for (let i = 0; i < Math.min(cards, 12); i++) flick(0.05 + i * 0.07, 0.035);
  },
  // a card turned over from the pile and slapped down
  flip: () => {
    flick(0, 0.05);
    slap(0.09, 0.06);
  },
  stay: () => {
    tick(0, 2600, 0.04);
    tone(330, 0.16, { type: "triangle", gain: 0.035, at: 0.03, slide: 0.85 });
  },
  // a duplicate: a low thud and a falling tone
  bust: () => {
    noise(0.22, { gain: 0.09, freq: 520, q: 0.7, slide: 0.4 });
    tone(220, 0.38, { type: "sawtooth", gain: 0.045, slide: 0.45 });
    tone(165, 0.4, { type: "triangle", gain: 0.05, at: 0.12, slide: 0.5 });
  },
  // Second Chance: a warm rising chime
  saved: () => {
    [523, 784, 1047].forEach((f, i) => bell(f, i * 0.1, 0.04));
  },
  freeze: () => {
    noise(0.35, { gain: 0.04, freq: 6000, q: 4, slide: 0.5 });
    [1568, 2093, 2637].forEach((f, i) => tone(f, 0.28, { type: "sine", gain: 0.025, at: 0.04 + i * 0.07 }));
  },
  flip3: () => {
    for (let i = 0; i < 3; i++) {
      flick(i * 0.11, 0.04);
      tone(440 + i * 110, 0.1, { type: "triangle", gain: 0.03, at: i * 0.11 });
    }
  },
  give: () => {
    noise(0.16, { gain: 0.04, freq: 2200, q: 0.8, slide: 1.8 });
    tone(520, 0.1, { type: "triangle", gain: 0.03, at: 0.05, slide: 1.2 });
  },
  flip7: () => {
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => bell(f, i * 0.09, 0.05));
  },
  shuffle: () => {
    for (let i = 0; i < 9; i++) flick(i * 0.05, 0.03);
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
