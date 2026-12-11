// Game sounds, made in the browser with the Web Audio API: no audio file to
// download or credit, arcade style to match the design system.
//
// Browsers only allow sound after the user clicked or typed on the page: the
// audio context is created on the first click or key press, and every sound
// before that is skipped. Sound only adds to what the screen already shows.

const MUTED_KEY = "ft_sound_muted";
const VOLUME = 0.5; // master volume, kept moderate (headphones, open space)

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = localStorage.getItem(MUTED_KEY) === "1";
const listeners = new Set();

function unlock() {
  if (!ctx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    ctx = new AudioContext();
    // Square waves are harsh: a low-pass filter softens everything a bit.
    const soften = ctx.createBiquadFilter();
    soften.type = "lowpass";
    soften.frequency.value = 4500;
    master = ctx.createGain();
    master.gain.value = VOLUME;
    master.connect(soften).connect(ctx.destination);
    // One second of white noise, reused by the explosion.
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
}
window.addEventListener("pointerdown", unlock, true);
window.addEventListener("keydown", unlock, true);

function ready() {
  return ctx && !muted && ctx.state === "running";
}

// One note: starts at `freq`, can slide to `to`, fades out over `dur` seconds,
// `start` seconds from now.
function tone({ freq, to, type = "square", start = 0, dur = 0.12, gain = 0.2 }) {
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(env).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// A burst of filtered noise: from bright to dull, like a blast.
function noise({ start = 0, dur = 0.6, gain = 0.5, from = 2000, to = 80 }) {
  const t = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(env).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

const NOTE = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, G4: 392, E4: 329.63, C4: 261.63 };

const SOUNDS = {
  // The game starts: three quick blips.
  start() {
    tone({ freq: 660, dur: 0.08, gain: 0.12 });
    tone({ freq: 660, start: 0.12, dur: 0.08, gain: 0.12 });
    tone({ freq: 990, start: 0.24, dur: 0.16, gain: 0.14 });
  },
  // It is my turn: a clear two-note ding, `start` seconds from now.
  myTurn(start = 0) {
    tone({ freq: 880, type: "triangle", start, dur: 0.1, gain: 0.25 });
    tone({ freq: 1320, type: "triangle", start: start + 0.08, dur: 0.18, gain: 0.25 });
  },
  // A word was accepted: a rising blip. Softer when it is someone else's.
  accepted(mine) {
    const gain = mine ? 0.14 : 0.07;
    tone({ freq: 520, to: 1040, dur: 0.1, gain });
    tone({ freq: 1560, start: 0.07, dur: 0.1, gain: gain * 0.8 });
  },
  // My word was refused: a short low buzz.
  rejected() {
    tone({ freq: 170, to: 110, type: "sawtooth", dur: 0.18, gain: 0.12 });
  },
  // The bomb exploded: a blast and a low thump.
  explosion() {
    noise({ dur: 0.7, gain: 0.45 });
    tone({ freq: 120, to: 40, type: "sine", dur: 0.5, gain: 0.5 });
  },
  // A player is out: a sad "wou-wou".
  eliminated() {
    tone({ freq: 440, to: 300, type: "square", start: 0.25, dur: 0.22, gain: 0.08 });
    tone({ freq: 330, to: 200, type: "square", start: 0.5, dur: 0.32, gain: 0.08 });
  },
  // I won (or I watched someone win): a four-note arcade jingle, timed with
  // the victory card that pops in after the last explosion.
  victory() {
    [NOTE.C5, NOTE.E5, NOTE.G5].forEach((freq, i) =>
      tone({ freq, start: 0.9 + i * 0.11, dur: 0.12, gain: 0.12 }),
    );
    tone({ freq: NOTE.C6, start: 1.23, dur: 0.45, gain: 0.14 });
  },
  // I lost: the same notes going down, shorter.
  defeat() {
    [NOTE.G4, NOTE.E4, NOTE.C4].forEach((freq, i) =>
      tone({ freq, type: "triangle", start: 0.9 + i * 0.15, dur: i === 2 ? 0.35 : 0.14, gain: 0.16 }),
    );
  },
};

// play("explosion"), play("accepted", true)...
export function play(name, ...args) {
  if (!ready()) return;
  SOUNDS[name](...args);
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
  localStorage.setItem(MUTED_KEY, value ? "1" : "0");
  for (const fn of listeners) fn();
}

// For useSyncExternalStore: re-render when the sound is muted or unmuted.
export function subscribeMuted(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
