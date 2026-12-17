// Player settings, saved in the browser.

const KEY = 'havoc:settings:v1';
// replayScenes: play each character scene again the first time you meet them each night.
// sound: sound effects on; volume 0–1.
const DEFAULTS = { blunders: true, replayScenes: false, sound: true, volume: 0.6 };

export function loadSettings(storage = globalThis.localStorage) {
  let saved = {};
  try {
    saved = JSON.parse(storage?.getItem(KEY) ?? '{}') ?? {};
  } catch {
    saved = {};
  }
  const settings = { ...DEFAULTS, ...saved };
  settings.save = () => {
    const { save, ...plain } = settings;
    storage?.setItem(KEY, JSON.stringify(plain));
  };
  return settings;
}
