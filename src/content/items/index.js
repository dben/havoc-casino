// Every run item, by id, and how an owned item turns into hook handlers.

import { techniques } from './techniques.js';
import { stakes } from './stakes.js';
import { nightlong } from './nightlong.js';
import { charms } from '../charms.js';
import { blackjackItems } from './blackjack.js';
import { rouletteItems } from './roulette.js';
import { slotsItems } from './slots.js';
import { pokerItems } from './poker.js';
import { crapsItems } from './craps.js';
import { infernalItems } from './infernal.js';
import { madeItems } from './made.js';
import { createHookBus } from '../../core/hooks.js';

export const ITEMS = [...charms, ...blackjackItems, ...rouletteItems, ...slotsItems, ...pokerItems, ...crapsItems, ...infernalItems, ...madeItems, ...techniques, ...stakes, ...nightlong];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((it) => [it.id, it]));

export const FAMILY_LABEL = {
  charm: 'Charm', shoe: 'Shoe Card', move: 'Move', aid: 'Aid',
  pocket: 'Wheel mod', chip: 'Chip',
  control: 'Control', grid: 'Reel kit', mult: 'Multiplier', deck: 'Deck edit', dice: 'Dice',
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

/**
 * Items that apply at a table: its game's and any-game items. Cards with an Italian twin also
 * play at Gaetano's table, and items with a `poker` version play at Three Card Poker.
 */
export const appliesTo = (it, game) => it.game === game || it.game === 'any' || (game === 'settemezzo' && !!it.twin) || (game === 'poker' && !!it.poker);
/** Does this item count toward a game (map weights, rewards, shop)? Its own game, or poker for the shared deck. */
export const forGame = (it, game) => it.game === game || (game === 'poker' && !!it.poker);
/** The item's line for the poker table, or null. */
export const pokerLine = (it) => (it.poker ? `At poker: ${it.poker === true ? 'same effect' : it.poker}.` : null);
export const itemsFor = (owned, game) => owned.map((e) => wire(e, owned, game)).filter((it) => appliesTo(it, game));

/** How many owned items do nothing at this game (Carry-On). */
const elsewhere = (owned, game) => owned.filter((e) => ITEM_BY_ID[e.id] && !appliesTo(ITEM_BY_ID[e.id], game)).length;

/** Charms the Understudy can play: ones that work through hooks, with no Heat or drawback of their own. */
const canCopy = (def) => def?.family === 'charm' && def.id !== 'understudy' && Object.keys(def.hooks ?? {}).length > 0
  && !def.setup && def.rarity !== 'made' && !def.tags.includes('cheat');

/** The charm the Understudy plays: the last one you took that it can copy. */
export const understudyRole = (owned) => owned.filter((e) => canCopy(ITEM_BY_ID[e.id])).at(-1) ?? null;

/** instantiate(), plus what the two charms that read your other items need. */
function wire(entry, owned, game) {
  let it = instantiate(entry);
  if (entry.id === 'understudy') {
    const role = understudyRole(owned);
    if (!role) return it;
    // The copy keeps its own state, and starts over when the role changes.
    if (entry.state.of !== role.id) Object.assign(entry.state, { of: role.id, copy: {} });
    const played = instantiate(role);
    it = { ...it, copies: played.name, copiesText: played.text, game: played.game, hooks: played.hooks, params: played.params, state: entry.state.copy };
  }
  it.elsewhere = elsewhere(owned, game);
  return it;
}

/** An owned item's live number for the lists ("+0.3 Mult"). `game` is the table you're at, if any. */
export function itemStatus(entry, owned, game = null) {
  const it = wire(entry, owned, game);
  if (!game) delete it.elsewhere; // away from a table there's no "other game" to count
  return it.status?.(it) ?? null;
}
/** A card item's Italian face for the mazzo: { rank, suit, sc, wild?, metal }. */
export const mazzoCard = (it) => ({ rank: it.twin.rank, suit: it.twin.suit, sc: it.id, metal: it.twin.metal, ...(it.twin.wild ? { wild: true } : {}) });

/** A hook bus holding the owned items that apply to one game. */
export function busFor(owned, game) {
  const hooks = createHookBus();
  for (const it of itemsFor(owned, game)) hooks.register(it, layerOf(it));
  return hooks;
}
