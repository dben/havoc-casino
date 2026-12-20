// The player's profile: what carries over between nights (docs/09-meta-progression.md).
// Tracks the tutorial, archetype and build unlock progress, feats, items seen, Clout and
// the Black Book, Respect, corruption and the history of past suckers.
// Every function takes an optional Storage; pass null for none (tests, the sim).
// Older v1 profiles load as-is: missing fields take their defaults.
const KEY = 'havoc:profile:v1';
const HISTORY = 20; // past suckers kept for former-player cameos

const DEFAULTS = {
  tutorialDone: false, archetype: 'regular', salBeaten: false, slotPulls: 0, pullNight: null,
  feats: {}, // id → { at: ISO date, sucker }
  seen: [], // item and drink ids shown in a reward, shop or kit
  clout: 0, // to spend in the Black Book
  cloutEarned: 0, // lifetime
  book: [], // Black Book nodes bought
  respect: 0,
  corruption: 0,
  // Restorations (the secret ending): who won the Havoc back, for the shrine's plaque.
  restorations: [],
  // Highest Gaetano's Terms won, per archetype.
  termsWon: {},
  nights: 0,
  wins: 0,
  history: [], // newest first: { name, job, archetype, ending, won, netWorth, act }
  endedNight: null, // the last night whose ending was recorded, so a reload can't count it twice
  scenes: [], // character scenes already played (src/content/scenes.js)
  tierWins: {}, // archetype id → highest house tier won with it
  deeds: 0, // unspent Deeds, for Black Book keystones
  deedTiers: [], // house tiers whose first win has paid a Deed
};

/** House tiers that pay a Deed on their first win, with any character (docs/09-meta-progression.md). */
export const DEED_FROM_TIER = 2;

/** The highest house tier this archetype has won (0 for none). */
export const tierWon = (p, archetype) => p.tierWins?.[archetype] ?? 0;

function store() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function loadProfile(storage = store()) {
  try {
    const raw = JSON.parse(storage?.getItem(KEY) ?? '{}');
    const p = { ...DEFAULTS, ...raw };
    // Profiles from before house tiers: every win was at the Starter Home.
    if (!raw.tierWins) p.tierWins = Object.fromEntries(p.history.filter((e) => e.won).map((e) => [e.archetype, 1]));
    return { ...p, feats: { ...p.feats }, seen: [...p.seen], book: [...p.book], history: [...p.history], scenes: [...p.scenes], tierWins: { ...p.tierWins }, deedTiers: [...p.deedTiers], restorations: [...(p.restorations ?? [])], termsWon: { ...p.termsWon } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function saveProfile(p, storage = store()) {
  try { storage?.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

/** Load, change and save in one step. `fn` edits the profile in place; returns the saved profile. */
export function updateProfile(fn, storage = store()) {
  const p = loadProfile(storage);
  fn(p);
  saveProfile(p, storage);
  return p;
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

/** A feat done for the first time. Returns true if it's new. */
export function recordFeat(id, sucker, storage = store()) {
  const p = loadProfile(storage);
  if (p.feats[id]) return false;
  p.feats[id] = { at: new Date().toISOString().slice(0, 10), sucker: sucker ?? null };
  saveProfile(p, storage);
  return true;
}

/** A character scene has played. */
export function recordScene(id, storage = store()) {
  const p = loadProfile(storage);
  if (p.scenes.includes(id)) return;
  p.scenes.push(id);
  saveProfile(p, storage);
}

/** Items (and drinks) the player has now seen. Only writes when something is new. */
export function recordSeen(ids, storage = store()) {
  const p = loadProfile(storage);
  const fresh = ids.filter((id) => id && !p.seen.includes(id));
  if (!fresh.length) return;
  p.seen.push(...new Set(fresh));
  saveProfile(p, storage);
}

/** Corruption stages (docs/10-gaetano-and-story.md): the stage reached at each threshold. */
export const CORRUPTION_STAGES = [
  { stage: 0, at: 0, name: 'Opening Night' },
  { stage: 1, at: 6, name: 'Renovations' },
  { stage: 2, at: 20, name: 'Under New Management' },
  { stage: 3, at: 40, name: 'Hot Streak' },
  { stage: 4, at: 70, name: 'The Lower Floors' },
  { stage: 5, at: 110, name: 'Hell Itself' },
];
/** Highest stage with implemented narrative and encounter rules. Artwork follows the full counter. */
export const MAX_BUILT_STAGE = 5;
/** Stan's folded name tag (docs/10-gaetano-and-story.md): the fold slips at stage 3, he unfolds it at 5. */
export const stanTag = (stage = 0) => (stage >= 5 ? 'S. GAETANO' : stage >= 3 ? 'S.TANO' : 'S.TAN');
/** What Carmine calls his game: at stages 4–5 he's a devil, and the desk is on fire. */
export const officeGame = (stage = 0) => (stage >= 4 ? 'Three Card Brimstone' : 'Three Card Poker');
/** Corruption per night. Losing nights at the Starter Home (tier 1) add nothing, so the first change waits for a winner. */
export const CORRUPTION = { win: 6, loss: 1, lossFromTier: 2 };
export const corruptionFor = (won, tier = 1) => (won ? CORRUPTION.win : tier >= CORRUPTION.lossFromTier ? CORRUPTION.loss : 0);

export function corruptionStage(corruption) {
  return CORRUPTION_STAGES.filter((s) => corruption >= s.at).at(-1);
}
/** Stage used by the story and encounter rules, capped at implemented content. */
export const shownStage = (corruption) => Math.min(MAX_BUILT_STAGE, corruptionStage(corruption).stage);

/**
 * Record a finished night once: Clout, corruption, Respect, the night count and the
 * history line former players come from. `nightId` guards against counting it twice.
 * Returns the profile, or null if this night was already recorded.
 */
export function recordNight(nightId, { clout = 0, respect = 0, won = false, tier = 1, tutorial = false, archetype = null, restoration = false, terms = 0, entry }, storage = store()) {
  const p = loadProfile(storage);
  if (nightId && p.endedNight === nightId) return null;
  p.endedNight = nightId ?? null;
  p.clout += clout;
  p.cloutEarned += clout;
  p.respect = Math.max(0, p.respect + respect);
  if (!tutorial) {
    p.nights++;
    if (won) p.wins++;
    if (won && archetype) p.tierWins[archetype] = Math.max(tierWon(p, archetype), tier);
    // Gaetano's Terms stamp: the highest Terms this character has won at.
    if (won && archetype && terms) p.termsWon = { ...p.termsWon, [archetype]: Math.max(p.termsWon?.[archetype] ?? 0, terms) };
    if (won && tier >= DEED_FROM_TIER && !p.deedTiers.includes(tier)) {
      p.deedTiers.push(tier);
      p.deeds++;
    }
    p.corruption += corruptionFor(won, tier);
    // Restoration (the secret act): the Havoc is Opening Night again, and a plaque remembers who did it.
    if (restoration) {
      p.corruption = 0;
      p.restorations = [...(p.restorations ?? []), { name: entry?.name ?? 'A sucker', job: entry?.job ?? null, night: p.nights }];
    }
    if (entry) p.history = [entry, ...p.history].slice(0, HISTORY);
  }
  saveProfile(p, storage);
  return p;
}

/** Spend Clout (and Deeds, for a keystone) on a Black Book node. Checks the price only; the caller checks prerequisites. */
export function buyNode(id, cost, storage = store(), deeds = 0) {
  const p = loadProfile(storage);
  if (p.book.includes(id)) throw new Error('Already in your book');
  if (p.clout < cost) throw new Error(`You need ${cost} Clout`);
  if (p.deeds < deeds) throw new Error('You need a Deed');
  p.clout -= cost;
  p.deeds -= deeds;
  p.book.push(id);
  saveProfile(p, storage);
  return p;
}
