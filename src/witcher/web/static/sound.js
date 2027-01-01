// Sound effects, all synthesised in the browser (no files). `sfx.name()` plays; nothing runs until the first click.
const VOL_KEY = "bg.witcher.volume";
const MUTE_KEY = "bg.witcher.muted";
let ctx = null;
let master = null;
const load = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage blocked: defaults
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the setting lasts for this page only */
  }
};
const USUAL = 0.6;
let muted = load(MUTE_KEY) === "1";
let volume = Number(load(VOL_KEY) ?? USUAL);
if (!Number.isFinite(volume)) volume = USUAL;
let noiseBuf = null;

/** Is there nothing to hear: switched off, or turned all the way down? */
export const isSilent = () => muted || !volume;
export const getVolume = () => volume;
export function setMuted(m) {
  muted = m;
  save(MUTE_KEY, m ? "1" : "0");
  if (master) master.gain.value = m ? 0 : volume;
}
export function setVolume(v) {
  volume = v;
  save(VOL_KEY, String(v));
  if (master && !muted) master.gain.value = v;
}
/** Sound off, or on again (at the usual volume when it had been turned all the way down). */
export function toggleSound() {
  const on = isSilent();
  if (on && !volume) setVolume(USUAL);
  setMuted(!on);
}
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
}
// closing the page frees the audio device (tech rule 5.6)
addEventListener("pagehide", (e) => {
  if (e.persisted || !ctx) return;
  ctx.close();
  ctx = null;
  master = null;
  noiseBuf = null;
});
const ready = () => ctx && !muted && ctx.state === "running";

function tone(freq, dur, { type = "sine", gain = 0.2, at = 0, slide = 0, attack = 0.005 } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hiss(dur, { gain = 0.15, at = 0, freq = 2000, q = 0.8, type = "bandpass", slide = 0 } = {}) {
  if (!ready()) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

const chord = (freqs, dur, o = {}) => freqs.forEach((f, i) => tone(f, dur, { ...o, at: (o.at || 0) + i * (o.stagger || 0) }));

export const sfx = {
  click: () => tone(520, 0.05, { type: "triangle", gain: 0.08 }),
  select: () => tone(740, 0.07, { type: "triangle", gain: 0.09 }),
  error: () => tone(160, 0.18, { type: "sawtooth", gain: 0.1, slide: 0.7 }),
  chat: () => (tone(880, 0.08, { gain: 0.08 }), tone(1175, 0.1, { gain: 0.07, at: 0.07 })),
  dice() {
    for (let i = 0; i < 9; i++) {
      hiss(0.045, { gain: 0.16, at: i * 0.075 + Math.random() * 0.02, freq: 1400 + Math.random() * 2600, q: 2.5 });
      tone(260 + Math.random() * 220, 0.04, { type: "square", gain: 0.03, at: i * 0.075 });
    }
    hiss(0.12, { gain: 0.2, at: 0.78, freq: 900, q: 1.5 });
  },
  success: () => chord([587, 784, 1175], 0.28, { type: "triangle", gain: 0.09, stagger: 0.06 }),
  fail: () => (tone(233, 0.2, { type: "triangle", gain: 0.12, slide: 0.8 }), tone(175, 0.32, { type: "triangle", gain: 0.11, at: 0.13, slide: 0.75 })),
  coin: () => (tone(1318, 0.09, { type: "square", gain: 0.06 }), tone(1760, 0.22, { type: "square", gain: 0.06, at: 0.07 })),
  spend: () => tone(1100, 0.12, { type: "square", gain: 0.04, slide: 0.6 }),
  lead: () => (tone(660, 0.1, { type: "triangle", gain: 0.1 }), tone(990, 0.14, { type: "triangle", gain: 0.08, at: 0.06 })),
  proof: () => chord([523, 659, 784], 0.3, { type: "triangle", gain: 0.09, stagger: 0.06 }),
  vp: () => chord([784, 988, 1175, 1568], 0.35, { type: "sine", gain: 0.09, stagger: 0.07 }),
  loseVp: () => chord([392, 330, 262], 0.3, { type: "triangle", gain: 0.1, stagger: 0.1 }),
  sword() {
    hiss(0.22, { gain: 0.22, freq: 6000, q: 0.9, type: "highpass", slide: 0.4 });
    tone(2400, 0.4, { type: "sine", gain: 0.05, at: 0.05, slide: 0.9 });
  },
  shield: () => (tone(110, 0.25, { type: "square", gain: 0.16, slide: 0.5 }), hiss(0.1, { gain: 0.18, freq: 700, q: 1 }), tone(1500, 0.25, { gain: 0.03, at: 0.03 })),
  wound: () => (tone(90, 0.3, { type: "sawtooth", gain: 0.2, slide: 0.45 }), hiss(0.16, { gain: 0.18, freq: 400, q: 0.7 })),
  severe: () => (tone(70, 0.5, { type: "sawtooth", gain: 0.24, slide: 0.4 }), hiss(0.3, { gain: 0.2, freq: 300, q: 0.6 }), tone(55, 0.6, { type: "sine", gain: 0.2, at: 0.1 })),
  fate: () => chord([220, 233, 330], 0.9, { type: "sawtooth", gain: 0.07, stagger: 0.05, slide: 0.94 }),
  war() {
    for (let i = 0; i < 3; i++) {
      tone(78, 0.24, { type: "sine", gain: 0.34, at: i * 0.32, slide: 0.55 });
      hiss(0.08, { gain: 0.12, at: i * 0.32, freq: 180, q: 0.7 });
    }
  },
  monster: () => (tone(70, 0.7, { type: "sawtooth", gain: 0.17, slide: 1.4 }), tone(66, 0.7, { type: "square", gain: 0.07, at: 0.05, slide: 1.3 }), hiss(0.5, { gain: 0.06, freq: 200, q: 0.5 })),
  defeat: () => chord([196, 247, 294, 392], 0.5, { type: "triangle", gain: 0.1, stagger: 0.09 }),
  flip: () => (hiss(0.1, { gain: 0.12, freq: 2600, q: 0.5, type: "highpass" }), tone(420, 0.07, { type: "triangle", gain: 0.07, at: 0.07 })),
  draw: () => (hiss(0.12, { gain: 0.12, freq: 3600, q: 0.6, type: "highpass" }), tone(660, 0.09, { type: "triangle", gain: 0.06, at: 0.05 })),
  token: () => (tone(300, 0.05, { type: "square", gain: 0.1 }), tone(210, 0.07, { type: "square", gain: 0.08, at: 0.04 })),
  travel() {
    for (let i = 0; i < 6; i++) {
      tone(140, 0.05, { type: "triangle", gain: 0.12, at: i * 0.13 });
      tone(112, 0.05, { type: "triangle", gain: 0.09, at: i * 0.13 + 0.065 });
    }
  },
  heal: () => chord([523, 659, 784, 1047], 0.5, { type: "sine", gain: 0.07, stagger: 0.09 }),
  delay: () => tone(300, 0.5, { type: "triangle", gain: 0.12, slide: 0.5 }),
  quest: () => chord([392, 494, 587, 784, 988], 0.5, { type: "triangle", gain: 0.1, stagger: 0.1 }),
  turn: () => (tone(880, 0.5, { gain: 0.12 }), tone(1320, 0.7, { gain: 0.07, at: 0.02 }), tone(1760, 0.5, { gain: 0.04, at: 0.04 })),
  charge: () => (tone(520, 0.2, { gain: 0.08, slide: 2 }), tone(780, 0.22, { gain: 0.06, at: 0.08, slide: 1.6 })),
  discharge: () => (tone(780, 0.16, { gain: 0.06, slide: 0.55 }), tone(420, 0.2, { gain: 0.05, at: 0.07, slide: 0.6 })),
  fanfare() {
    const n = [523, 523, 523, 659, 784, 659, 784, 1047];
    n.forEach((f, i) => tone(f, i === n.length - 1 ? 0.9 : 0.22, { type: "triangle", gain: 0.12, at: i * 0.17 }));
    chord([262, 330, 392], 1.2, { type: "sawtooth", gain: 0.03, at: 1.2 });
  },
  lose: () => chord([392, 349, 311, 262], 0.55, { type: "triangle", gain: 0.1, stagger: 0.22, slide: 0.97 }),
};
