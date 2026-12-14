// Slot basics: strips and grids of any size, 3x3 up to 8x5 (docs/06-slots.md).

/** Base strip: 20 stops. */
export const BASE_STRIP_COUNTS = {
  cherry: 5,
  lemon: 4,
  bell: 3,
  bar: 3,
  doublebar: 2,
  seven: 1,
  wild: 1,
  scatter: 1,
};

export function buildStrip(counts = BASE_STRIP_COUNTS) {
  const strip = [];
  for (const [sym, n] of Object.entries(counts)) for (let i = 0; i < n; i++) strip.push(sym);
  return strip;
}

/**
 * Lay out a machine's reels once, when the machine is created:
 * each reel is its own fixed ordering of the strip.
 */
export function createReels(stream, reels = 3, strip = buildStrip()) {
  return Array.from({ length: reels }, () => stream.shuffle(strip));
}

/** Spin: pick a stop on each reel. Returns grid[row][reel]. */
export function spinGrid(stream, reelStrips, rows = 3) {
  const columns = reelStrips.map((s) => {
    const stop = stream.int(s.length);
    return Array.from({ length: rows }, (_, i) => s[(stop + i) % s.length]);
  });
  return Array.from({ length: rows }, (_, row) => columns.map((col) => col[row]));
}
