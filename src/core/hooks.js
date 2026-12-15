// The hook bus. Items, archetypes and quirks register handlers on named
// hooks; engines fire hooks at fixed points with a mutable context.
// See docs/11-tech-architecture.md for the hook list.

/** Handlers run in this order, then by registration order within a layer. */
export const LAYERS = ['archetype', 'quirk', 'charm', 'rig', 'consumable'];

export function createHookBus() {
  const handlers = new Map(); // hook name -> [{ layer, seq, owner, fn }]
  let seq = 0;

  return {
    /**
     * Register every handler in an item's `hooks` object.
     * @param {object} owner  the item (or archetype, quirk...) instance
     * @param {string} layer  one of LAYERS
     */
    register(owner, layer) {
      if (!LAYERS.includes(layer)) throw new Error(`Unknown hook layer: ${layer}`);
      for (const [name, fn] of Object.entries(owner.hooks ?? {})) {
        if (!handlers.has(name)) handlers.set(name, []);
        handlers.get(name).push({ layer, seq: seq++, owner, fn });
        handlers.get(name).sort(
          (a, b) => LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer) || a.seq - b.seq,
        );
      }
    },

    /** Remove every handler belonging to an owner (item sold, confiscated...). */
    unregister(owner) {
      for (const list of handlers.values()) {
        for (let i = list.length - 1; i >= 0; i--) if (list[i].owner === owner) list.splice(i, 1);
      }
    },

    /**
     * Fire a hook. Each handler gets the shared ctx plus `self`, the owner.
     * Returns the list of owners that ran, so the UI can show items triggering.
     * `only(owner)`, when given, skips handlers whose owner it rejects.
     */
    fire(name, ctx, only) {
      const ran = [];
      for (const h of handlers.get(name) ?? []) {
        if (only && !only(h.owner)) continue;
        h.fn({ ...ctx, self: h.owner });
        ran.push(h.owner);
      }
      return ran;
    },
  };
}
