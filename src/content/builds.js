// Gaetano's optional starters and their first Silver reward. These items stay
// outside the random pool, so a normal offer still plays the original seed.
export const builds = [
  { id: 'martyr', name: 'The Martyr', starter: 'grudge', partner: 'last_laugh' },
  { id: 'sharp', name: 'The Card Sharp', starter: 'marked_deck', partner: 'cold_read' },
  { id: 'mechanic', name: 'The Mechanic', starter: 'parts_bin', partner: 'flywheel',
    hint: 'Make 5 paid slot pulls across nights.', ready: p => p.slotPulls >= 5 },
  { id: 'inside', name: 'The Inside Man', starter: 'inside_man', partner: 'dirty_money',
    hint: 'Finish a table at 50+ Heat.', terms: '+35 Heat now.', heat: 35,
    earned: s => s.run.heat >= 50 },
  { id: 'debtor', name: 'The Debtor', starter: 'loan_shark', partner: 'credit_line',
    hint: 'Finish a table owing markers.', terms: 'Borrow $5,000 on a marker.', loan: 5000,
    earned: s => s.markers > 0 },
  { id: 'roller', name: 'The High Roller', starter: 'big_spender', partner: 'all_in',
    hint: 'Finish a High Roller table.', earned: s => s.node.type === 'highroller' },
];

export const buildById = id => builds.find(b => b.id === id);
export const buildReady = (b, profile) => !b.hint || !!b.ready?.(profile) || !!profile.builds?.[b.id];
