// Sound effects, all synthesised with WebAudio (no audio files). Horns, coins, steel and a ring that sings.

let ctx = null;
let out = null;
let muted = localStorage.getItem("lotrduel.muted") === "1";
let volume = Number(localStorage.getItem("lotrduel.volume") ?? 0.8);
let noiseBuffer = null;
const BOOST = 5;

export const isMuted = () => muted;
export const getVolume = () => volume;

export function setMuted(value) {
  muted = value;
  localStorage.setItem("lotrduel.muted", value ? "1" : "0");
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  localStorage.setItem("lotrduel.volume", String(volume));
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

const ready = () => !muted && volume > 0 && ctx && ctx.state === "running";

function tone(freq, dur, { type = "sine", gain = 0.06, at = 0, slide = 0, attack = 0.02 } = {}) {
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
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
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

const horn = (freq, dur, at = 0, gain = 0.07) => {
  tone(freq, dur, { type: "sawtooth", gain, at, attack: 0.08 });
  tone(freq * 1.5, dur, { type: "triangle", gain: gain * 0.6, at, attack: 0.1 });
};

export const sfx = {
  select: () => tone(660, 0.07, { type: "triangle", gain: 0.04 }),
  error: () => tone(160, 0.18, { type: "square", gain: 0.04 }),
  chat: () => tone(880, 0.09, { type: "triangle", gain: 0.035 }),
  shuffle: () => {
    for (let i = 0; i < 6; i++) noise(0.05, { at: i * 0.04, freq: 3000 + i * 300, gain: 0.04 });
  },
  card: () => {
    noise(0.09, { freq: 3200, gain: 0.05 });
    tone(300, 0.08, { type: "triangle", gain: 0.03, slide: 0.7 });
  },
  discard: () => {
    noise(0.1, { freq: 1800, gain: 0.04, slide: 0.5 });
    tone(220, 0.1, { type: "triangle", gain: 0.03 });
  },
  reveal: () => {
    noise(0.07, { freq: 4200, gain: 0.03 });
    tone(520, 0.1, { type: "sine", gain: 0.025, at: 0.03 });
  },
  coin: () => {
    tone(1318, 0.09, { type: "square", gain: 0.025 });
    tone(1976, 0.2, { type: "square", gain: 0.025, at: 0.07 });
  },
  coins: () => {
    for (let i = 0; i < 3; i++) {
      tone(1318 + i * 90, 0.08, { type: "square", gain: 0.02, at: i * 0.07 });
      tone(1976 + i * 90, 0.16, { type: "square", gain: 0.02, at: i * 0.07 + 0.05 });
    }
  },
  loseCoin: () => tone(520, 0.2, { type: "square", gain: 0.03, slide: 0.5 }),
  unit: () => {
    noise(0.06, { freq: 700, gain: 0.05, q: 2 });
    tone(150, 0.12, { type: "triangle", gain: 0.06, slide: 0.6 });
  },
  march: () => {
    for (let i = 0; i < 3; i++) tone(120 + (i % 2) * 20, 0.07, { type: "triangle", gain: 0.05, at: i * 0.09 });
  },
  clash: () => {
    noise(0.18, { freq: 4500, gain: 0.1, q: 3 });
    noise(0.1, { freq: 2200, gain: 0.08, at: 0.1, q: 4 });
    tone(220, 0.25, { type: "sawtooth", gain: 0.04, slide: 0.4 });
  },
  remove: () => {
    noise(0.14, { freq: 1400, gain: 0.06, slide: 0.4 });
    tone(300, 0.2, { type: "sawtooth", gain: 0.03, slide: 0.4 });
  },
  fortress: () => {
    tone(90, 0.3, { type: "triangle", gain: 0.1, slide: 0.5 });
    noise(0.2, { freq: 400, gain: 0.08, type: "lowpass" });
  },
  ring: () => {
    tone(784, 0.5, { gain: 0.045 });
    tone(1175, 0.7, { gain: 0.035, at: 0.1 });
    tone(1568, 0.9, { gain: 0.025, at: 0.2 });
  },
  bonus: () => {
    for (let i = 0; i < 4; i++) tone(523 * 2 ** (i / 4) , 0.16, { type: "triangle", gain: 0.04, at: i * 0.07 });
  },
  token: () => {
    horn(262, 0.5, 0, 0.04);
    tone(784, 0.4, { gain: 0.035, at: 0.15 });
    tone(988, 0.5, { gain: 0.03, at: 0.25 });
  },
  chapter: () => {
    horn(196, 0.55, 0);
    horn(262, 0.55, 0.45);
    horn(330, 0.9, 0.9);
  },
  turn: () => {
    tone(523, 0.12, { type: "triangle", gain: 0.05 });
    tone(784, 0.2, { type: "triangle", gain: 0.05, at: 0.1 });
  },
  extra: () => {
    tone(659, 0.1, { type: "triangle", gain: 0.045 });
    tone(880, 0.1, { type: "triangle", gain: 0.045, at: 0.09 });
    tone(1175, 0.2, { type: "triangle", gain: 0.045, at: 0.18 });
  },
  fanfare: () => {
    horn(262, 0.4, 0);
    horn(330, 0.4, 0.3);
    horn(392, 0.4, 0.6);
    horn(523, 1.2, 0.9);
    [0, 1, 2, 3].forEach((i) => tone(1047 * 2 ** (i / 3), 0.3, { type: "triangle", gain: 0.03, at: 1.0 + i * 0.12 }));
  },
  lose: () => {
    horn(196, 0.6, 0, 0.05);
    horn(165, 0.9, 0.5, 0.05);
  },
};
