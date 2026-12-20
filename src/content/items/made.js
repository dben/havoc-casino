// Made items (docs/08-run-items.md, "Rarity"): Gaetano's own collection. Powerful, always
// with a cost. From corruption stage 2 ("Under New Management") his Booth offers one a visit,
// free to take; they never show up as rewards or in the Gift Shop. `unlock: 'stage:2'`.

import { addMult, timesMult } from '../../core/payout.js';

const made = { game: 'any', family: 'charm', rarity: 'made', unlock: 'stage:2' };

export const madeItems = [
  {
    id: 'family_ring',
    name: 'The Family Ring',
    text: '×1.5 Mult on every win. Heat gains are doubled.',
    ...made,
    tags: ['any', 'made'],
    hooks: {
      'payout:xmult': ({ payout }) => timesMult(payout, 1.5, 'The Family Ring'),
      'run:heat': ({ heat }) => { heat.gain *= 2; },
    },
  },
  {
    id: 'blood_marker',
    name: 'Blood Marker',
    text: 'Markers take no vig. Seat fees are doubled.',
    ...made,
    tags: ['any', 'made', 'run', 'debt'],
    // The vig is checked in run.js (nextAct), as for Carmine's Ledger.
    hooks: { 'run:seatFee': ({ fee }) => { fee.amount *= 2; } },
  },
  {
    id: 'handshake',
    name: "Gaetano's Handshake",
    text: '+0.5 Mult on every win. Comp ratings are one tier lower.',
    ...made,
    tags: ['any', 'made'],
    hooks: {
      'payout:mult': ({ payout }) => addMult(payout, 0.5, "Gaetano's Handshake"),
      'run:comp': ({ comp }) => { comp.bonus -= 1; },
    },
  },
  {
    id: 'signed_contract',
    name: 'The Signed Contract',
    text: 'Two more picks at every item table. Each act starts with +10 Heat.',
    ...made,
    tags: ['any', 'made', 'run'],
    // The act's Heat is added in run.js (nextAct).
    hooks: { 'run:reward': ({ reward }) => { reward.count += 2; } },
  },
];
