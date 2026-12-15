// Player settings, saved in the browser.

const KEY = 'havoc:settings:v1';
const DEFAULTS = { blunders: true };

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
