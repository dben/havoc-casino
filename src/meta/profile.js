// The player's profile: what carries over between nights. M3 only tracks the tutorial;
// the collection and unlocks arrive with M4.
const KEY = 'havoc:profile:v1';

function store() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function loadProfile() {
  const s = store();
  try {
    return { tutorialDone: false, ...JSON.parse(s?.getItem(KEY) ?? '{}') };
  } catch {
    return { tutorialDone: false };
  }
}

export function saveProfile(p) {
  try { store()?.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

export function markTutorialDone() {
  const p = loadProfile();
  if (!p.tutorialDone) saveProfile({ ...p, tutorialDone: true });
}
