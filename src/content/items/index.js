// Every run item, by id, and how an owned item turns into hook handlers.

import { techniques } from './techniques.js';
import { stakes } from './stakes.js';
import { charms } from '../charms.js';
import { blackjackItems } from './blackjack.js';
import { rouletteItems } from './roulette.js';
import { slotsItems } from './slots.js';
import { createHookBus } from '../../core/hooks.js';

export const ITEMS = [...charms, ...blackjackItems, ...rouletteItems, ...slotsItems, ...techniques, ...stakes];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((it) => [it.id, it]));

export const FAMILY_LABEL = {
  charm: 'Charm', shoe: 'Shoe Card', move: 'Move', aid: 'Aid',
  pocket: 'Pocket mod', chip: 'Chip',
  control: 'Control', grid: 'Reel kit', mult: 'Multiplier',
};

/** Hook layer by family (docs/11-tech-architecture.md): charms first, then rig items. */
export const layerOf = (def) => (def.family === 'charm' || def.family === 'aid' ? 'charm' : 'rig');

/**
 * An owned item: { id, params?, state }. The instance shares `params` and
 * `state` with the saved entry, so hook handlers' state is saved with it.
 */
export function instantiate(entry) {
  const def = ITEM_BY_ID[entry.id];
  if (!def) throw new Error(`Unknown item ${entry.id}`);
  entry.state ??= {};
  if (def.params) entry.params = { ...def.params, ...entry.params };
  return { ...def, params: entry.params, state: entry.state };
}

export const itemsFor = (owned, game) => owned.map(instantiate).filter((it) => it.game === game || it.game === 'any');

/** A hook bus holding the owned items that apply to one game. */
export function busFor(owned, game) {
  const hooks = createHookBus();
  for (const it of itemsFor(owned, game)) hooks.register(it, layerOf(it));
  return hooks;
}
