// Seeded randomness. No Math.random() anywhere in game code.
//
// A run has one seed. Each system draws from its own named stream
// (map, shoe, wheel, reels, rewards, ...), so a choice in one system
// never shifts the outcomes of another. Stream state is four uint32s,
// which makes it cheap to save after every action.

/** Hash a string into four 32-bit seeds (cyrb128). */
export function hashSeed(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/** One stream: sfc32 generator with helpers. */
export class Stream {
  constructor(state) {
    this.s = state.slice();
  }

  /** Raw uint32. */
  nextU32() {
    let [a, b, c, d] = this.s;
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    const out = (t + d) | 0;
    c = (c + out) | 0;
    this.s = [a >>> 0, b >>> 0, c >>> 0, d >>> 0];
    return out >>> 0;
  }

  /** Float in [0, 1). */
  next() {
    return this.nextU32() / 4294967296;
  }

  /** Integer in [0, n). */
  int(n) {
    return Math.floor(this.next() * n);
  }

  pick(arr) {
    return arr[this.int(arr.length)];
  }

  /** Pick an index from an array of non-negative weights. */
  weighted(weights) {
    const total = weights.reduce((a, w) => a + w, 0);
    let r = this.next() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r < 0) return i;
    }
    return weights.length - 1;
  }

  /** Fisher-Yates shuffle, returns a new array. */
  shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  getState() {
    return this.s.slice();
  }
}

/** A run's RNG: one seed, many named streams. */
export function createRng(seed) {
  const streams = new Map();
  return {
    seed,
    stream(name) {
      if (!streams.has(name)) streams.set(name, new Stream(hashSeed(`${seed}:${name}`)));
      return streams.get(name);
    },
    /** Serializable snapshot of every stream used so far. */
    save() {
      return { seed, streams: Object.fromEntries([...streams].map(([k, s]) => [k, s.getState()])) };
    },
  };
}

/** Restore an RNG from save(). Unused streams start fresh from the seed. */
export function restoreRng(saved) {
  const rng = createRng(saved.seed);
  for (const [name, state] of Object.entries(saved.streams)) {
    rng.stream(name).s = state.slice();
  }
  return rng;
}

/** Short shareable seed code, e.g. "GAE-7Q2K". */
export function makeSeedCode(stream) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 7; i++) code += chars[stream.int(chars.length)];
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}
