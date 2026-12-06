// Sound effects, all synthesised with WebAudio (no audio files): sonar pings, cards on felt, bells.

let ctx = null;
let out = null;
let muted = localStorage.getItem("crew.muted") === "1";
let volume = Number(localStorage.getItem("crew.volume") ?? 0.8);
let noiseBuffer = null;
const BOOST = 5;

export const isMuted = () => muted;
export const getVolume = () => volume;

export function setMuted(value) {
  muted = value;
  localStorage.setItem("crew.muted", value ? "1" : "0");
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  localStorage.setItem("crew.volume", String(volume));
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
const slap = (at = 0, gain = 0.07) => {
  noise(0.05, { gain, freq: 1400, q: 0.8, at, type: "lowpass" });
  tone(150, 0.08, { type: "triangle", gain: gain * 0.9, at, slide: 0.6 });
};
const swish = (at = 0, dur = 0.2, gain = 0.035, freq = 1800) => noise(dur, { gain, freq, q: 0.7, at, slide: 2.2 });
const bell = (freq, at = 0, gain = 0.045) => {
  tone(freq, 0.7, { type: "sine", gain, at, attack: 0.006 });
  tone(freq * 2.01, 0.4, { type: "sine", gain: gain * 0.35, at, attack: 0.006 });
};

export const sfx = {
  select: () => tick(0, 3600, 0.03),
  deselect: () => tick(0, 2400, 0.025),
  play: () => {
    swish(0, 0.12, 0.03, 1700);
    slap(0.1, 0.06);
  },
  collect: () => {
    swish(0, 0.3, 0.04, 1100);
    tone(300, 0.2, { type: "triangle", gain: 0.03, slide: 0.7, at: 0.05 });
  },
  take: () => {
    swish(0, 0.16, 0.03, 1500);
    tick(0.1, 3200, 0.035);
  },
  ping: () => {
    tone(880, 0.9, { type: "sine", gain: 0.06, attack: 0.004 });
    tone(880, 0.9, { type: "sine", gain: 0.03, at: 0.28, attack: 0.004 });
    tone(1320, 0.5, { type: "sine", gain: 0.02, at: 0.02, slide: 0.99 });
  },
  taskDone: () => {
    bell(988, 0, 0.045);
    bell(1319, 0.11, 0.045);
  },
  taskFail: () => {
    tone(190, 0.45, { type: "sawtooth", gain: 0.04, slide: 0.55 });
    tone(150, 0.5, { type: "triangle", gain: 0.05, slide: 0.6, at: 0.08 });
  },
  turn: () => {
    bell(880, 0, 0.04);
    bell(1175, 0.14, 0.04);
  },
  deal: () => {
    for (let i = 0; i < 5; i++) {
      swish(i * 0.11, 0.12, 0.03, 1500);
      slap(i * 0.11 + 0.07, 0.03);
    }
  },
  tick: () => tick(0, 2600, 0.03),
  chat: () => tone(1400, 0.08, { type: "triangle", gain: 0.03 }),
  error: () => tone(160, 0.2, { type: "sawtooth", gain: 0.04, slide: 0.7 }),
  win: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, i * 0.13, 0.05));
    slap(0, 0.04);
  },
  lose: () => {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, { type: "triangle", gain: 0.05, at: i * 0.2, slide: 0.9 }));
  },
};
