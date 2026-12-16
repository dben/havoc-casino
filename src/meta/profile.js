// The player's profile: what carries over between nights. Tracks the tutorial,
// archetype unlock progress (Sal beaten, paid slot pulls) and the chosen archetype.
// Every function takes an optional Storage; pass null for none (tests, the sim).
const KEY = 'havoc:profile:v1';

const DEFAULTS = { tutorialDone: false, archetype: 'regular', salBeaten: false, slotPulls: 0, pullNight: null };

function store() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function loadProfile(storage = store()) {
  try {
    return { ...DEFAULTS, ...JSON.parse(storage?.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveProfile(p, storage = store()) {
  try { storage?.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

export function markTutorialDone(storage = store()) {
  const p = loadProfile(storage);
  if (!p.tutorialDone) saveProfile({ ...p, tutorialDone: true }, storage);
}

/** Remember the archetype picked at the shrine, so the next night defaults to it. */
export function chooseArchetype(id, storage = store()) {
  const p = loadProfile(storage);
  if (p.archetype !== id) saveProfile({ ...p, archetype: id }, storage);
}

export function recordSalBeaten(storage = store()) {
  const p = loadProfile(storage);
  if (!p.salBeaten) saveProfile({ ...p, salBeaten: true }, storage);
}

/**
 * Sync one night's paid-pull count into the lifetime total. `count` is the night's own
 * running total, so calling again with the same (or an older) count adds nothing.
 * Only the current night is remembered: a night's count is folded in for good once
 * another night reports.
 */
export function recordPaidPulls(nightId, count, storage = store()) {
  const p = loadProfile(storage);
  const before = p.pullNight?.id === nightId ? p.pullNight.count : 0;
  const add = Math.max(0, count - before);
  if (!add) return p;
  const next = { ...p, slotPulls: (p.slotPulls ?? 0) + add, pullNight: { id: nightId, count } };
  saveProfile(next, storage);
  return next;
}
