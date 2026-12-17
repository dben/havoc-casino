// Sound effects, synthesized with Web Audio: no sound files to load. Everything is short
// and quiet by design, so the tables get some color without drowning out the room.
//   sfx(name, { delay, ... })  delay in ms; extra options per sound (see SOUNDS)
// Sounds are off until the first call after a click (browsers block audio before that),
// and do nothing where there's no AudioContext (tests, the sim).

let audio = null;
let master = null;
let noiseBuffer = null;
let enabled = true;
let level = 0.6;

/** Apply the player's settings: { sound, volume }. */
export function configureSound({ sound = true, volume = 0.6 } = {}) {
  enabled = !!sound;
  level = Math.max(0, Math.min(1, volume));
  if (master) master.gain.value = level * 0.8;
}

function context() {
  if (!enabled) return null;
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AC) return null;
  if (!audio) {
    audio = new AC();
    const squash = audio.createDynamicsCompressor();
    squash.threshold.value = -18;
    squash.ratio.value = 4;
    master = audio.createGain();
    master.gain.value = level * 0.8;
    master.connect(squash).connect(audio.destination);
  }
  if (audio.state === 'suspended') audio.resume?.();
  return audio;
}

function noise(a) {
  if (!noiseBuffer) {
    noiseBuffer = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

/** A gain envelope: silence, quick rise to `peak`, exponential fall over `decay` seconds. */
function envelope(a, t, peak, attack, decay) {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

/** Filtered noise: card swishes, clicks, ratchets. */
function burst(a, t, { freq = 2000, q = 1, filter = 'bandpass', peak = 0.2, attack = 0.002, decay = 0.05, rate = 1 }) {
  const src = a.createBufferSource();
  src.buffer = noise(a);
  src.playbackRate.value = rate;
  const f = a.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  src.connect(f).connect(envelope(a, t, peak, attack, decay)).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + attack + decay + 0.05);
}

/** A pitched tone, optionally sliding to `slide` Hz: bells, thunks. */
function tone(a, t, { freq = 440, type = 'sine', peak = 0.2, attack = 0.003, decay = 0.3, slide = null }) {
  const osc = a.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + attack + decay);
  osc.connect(envelope(a, t, peak, attack, decay)).connect(master);
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

/** A small bell: a few inharmonic partials. */
function bell(a, t, freq, peak = 0.16, decay = 0.9) {
  tone(a, t, { freq, peak, decay });
  tone(a, t, { freq: freq * 2.01, peak: peak * 0.35, decay: decay * 0.55 });
  tone(a, t, { freq: freq * 3.02, peak: peak * 0.15, decay: decay * 0.3 });
}

const jitter = (x, spread) => x * (1 + (Math.random() * 2 - 1) * spread);

const SOUNDS = {
  /** A card dealt from the shoe: a swish, then a soft landing. */
  card(a, t) {
    burst(a, t, { freq: jitter(3200, 0.15), q: 0.7, peak: 0.6, attack: 0.004, decay: 0.07 });
    burst(a, t + 0.07, { freq: 5200, q: 1.5, peak: 0.25, decay: 0.012 });
  },
  /** One chip on the felt. */
  chip(a, t) {
    tone(a, t, { freq: jitter(3300, 0.05), type: 'triangle', peak: 0.12, decay: 0.05 });
    tone(a, t + 0.022, { freq: jitter(4300, 0.05), type: 'triangle', peak: 0.08, decay: 0.05 });
    burst(a, t, { freq: 6000, q: 2, peak: 0.15, decay: 0.012 });
  },
  /** A short stack of chips: winnings pushed across. */
  chips(a, t, { count = 4 } = {}) {
    let at = t;
    for (let i = 0; i < count; i++) {
      SOUNDS.chip(a, at);
      at += 0.03 + Math.random() * 0.035;
    }
  },
  /** The slot lever: a ratchet going down, then the catch. */
  lever(a, t) {
    let at = t;
    for (let i = 0; i < 7; i++) {
      burst(a, at, { freq: 1900, q: 5, peak: 0.3, decay: 0.018 });
      at += 0.042 - i * 0.002;
    }
    tone(a, at + 0.02, { freq: 110, slide: 55, peak: 0.25, decay: 0.14 });
    burst(a, at + 0.02, { freq: 900, q: 1.5, peak: 0.08, decay: 0.04 });
  },
  /** One reel locking into place. */
  reelStop(a, t) {
    tone(a, t, { freq: jitter(150, 0.04), slide: 70, peak: 0.3, decay: 0.08 });
    burst(a, t, { freq: 1400, q: 2, peak: 0.25, decay: 0.03 });
  },
  /** A winning pull: one ding, or a run of them for a big one. */
  ding(a, t, { big = false } = {}) {
    const notes = big ? [1047, 1319, 1568, 2093] : [1568];
    notes.forEach((f, i) => bell(a, t + i * 0.11, f, big ? 0.13 : 0.15, big ? 1.1 : 0.8));
  },
  /** The roulette ball around the track, slowing down. `duration` in ms. */
  ballRoll(a, t, { duration = 2250 } = {}) {
    const len = duration / 1000;
    const src = a.createBufferSource();
    src.buffer = noise(a);
    src.loop = true;
    const f = a.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2.5;
    f.frequency.setValueAtTime(2600, t);
    f.frequency.exponentialRampToValueAtTime(800, t + len * 0.7);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.08, t + len * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.72);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + len * 0.75);
    // The drop: a few bounces across the frets, closer together, then the pocket.
    let at = t + len * 0.69;
    for (const [gap, peak] of [[0.085, 0.35], [0.065, 0.26], [0.05, 0.18], [0.04, 0.12]]) {
      burst(a, at, { freq: jitter(3600, 0.1), q: 3, peak, decay: 0.02 });
      at += gap;
    }
    tone(a, at, { freq: 900, type: 'triangle', peak: 0.08, decay: 0.05 });
  },
  /** Cash in hand: a few chips and a small register bell. */
  cash(a, t) {
    SOUNDS.chips(a, t, { count: 3 });
    bell(a, t + 0.12, 2093, 0.09, 0.5);
  },
  /** A page turning in a scene. */
  page(a, t) {
    burst(a, t, { freq: 2400, q: 0.8, peak: 0.15, attack: 0.006, decay: 0.035 });
  },
};

export const SOUND_NAMES = Object.keys(SOUNDS);

/** Play a sound now, or `delay` ms from now. Unknown names and missing audio do nothing. */
export function sfx(name, { delay = 0, ...opts } = {}) {
  const play = SOUNDS[name];
  if (!play) return;
  try {
    const a = context();
    if (!a) return;
    play(a, a.currentTime + 0.01 + delay / 1000, opts);
  } catch { /* audio is decoration: never let it break a screen */ }
}
