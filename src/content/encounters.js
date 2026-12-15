// Encounters (docs/10-gaetano-and-story.md, "Encounters"). Short text events
// with 2–4 choices. A choice's run(api) applies its effects and returns the
// line shown afterwards. The run supplies `api` (src/run/run.js):
//
//   api.cash(n)            add (or with n < 0, take) bankroll
//   api.heat(n)            add Heat (negative cools it)
//   api.give(id, params?)  add an item
//   api.drink(id?)         add a drink (random if no id); false if your slots are full
//   api.pick(filter)       a random item id not owned yet: { rarity?, family?, game?, tag? }
//   api.marker(n)          add n to your markers
//   api.roll()             a number in [0, 1) from the events stream
//   api.cheats()           owned Cheat items (ids)
//   api.remove(id)         lose an item
//   api.bankroll, api.minimum, api.heatNow, api.name(id)
//
// A choice may set cost (cash needed) or when(api) returning false to grey it out.

export const encounters = [
  {
    id: 'old_lady',
    title: 'The Lucky Old Lady',
    portrait: null,
    text: 'An old woman at the nickel slots waves you over. A troll doll with neon hair sits on her machine. "He\'s never lost me a dime. Go on, rub his head."',
    choices: [
      {
        label: 'Rub its head',
        run(api) {
          if (api.roll() < 0.5) {
            api.cash(api.minimum * 3);
            return `She cackles and tips you a chip. +${api.money(api.minimum * 3)}.`;
          }
          api.heat(-5);
          return 'Nothing happens, but the floor man watching you relaxes. Heat −5.';
        },
      },
      {
        label: 'Buy the troll ($800)',
        cost: 800,
        when: (api) => !api.owns('troll_doll'),
        run(api) {
          api.cash(-800);
          api.give('troll_doll');
          return 'She counts the bills twice. "Feed him wins. He gets cranky." You get the Troll Doll.';
        },
      },
      { label: 'Leave her be', run: () => 'She shrugs and pulls again.' },
    ],
  },
  {
    id: 'mechanic',
    title: 'Bathroom Card Mechanic',
    text: 'A man in the far stall talks through the door. "Marked cards. They go in the shoe, they come out where you want them. Four hundred, cash."',
    choices: [
      {
        label: 'Buy two cards ($400)',
        cost: 400,
        run(api) {
          api.cash(-400);
          const got = [api.pick({ family: 'shoe' }), api.pick({ family: 'shoe' })].filter(Boolean);
          for (const id of got) api.give(id);
          api.heat(8);
          return got.length
            ? `Two cards slide under the door: ${got.map(api.name).join(' and ')}. Someone saw you go in. Heat +8.`
            : 'He has nothing you don\'t already own. He keeps the money anyway. Heat +8.';
        },
      },
      {
        label: 'Tip off security',
        run(api) {
          api.heat(-10);
          return 'Two guards walk past you toward the stalls. Heat −10.';
        },
      },
      { label: 'Wash your hands and go', run: () => 'You use the hand dryer for a long time.' },
    ],
  },
  {
    id: 'lounge_singer',
    title: 'The Lounge Singer',
    text: 'Between sets, the singer at the piano bar asks if you have a request. The tip jar is a brandy snifter with one dollar in it.',
    choices: [
      {
        label: 'Something slow ($100)',
        cost: 100,
        run(api) {
          api.cash(-100);
          api.heat(-12);
          return 'Half the pit stops to listen. Nobody is watching you. Heat −12.';
        },
      },
      {
        label: 'Something upbeat ($100)',
        cost: 100,
        run(api) {
          api.cash(-100);
          const d = api.drink();
          return d ? `The bartender sends over a ${api.name(d)}.` : 'The bartender sends over a drink, but your hands are full.';
        },
      },
      {
        label: 'Ask about the tables ($250)',
        cost: 250,
        run(api) {
          api.cash(-250);
          api.effect('tip', {});
          return '"The pit is generous tonight. Ask for the good comps." Your next reward pick gets +1 rarity tier.';
        },
      },
      { label: 'Keep walking', run: () => 'She starts "My Way" without you.' },
    ],
  },
  {
    id: 'lost_chip',
    title: 'The Lost Chip',
    text: 'A purple chip lies under a stool at an empty table. Nobody seems to have noticed it.',
    choices: [
      {
        label: 'Pocket it',
        run(api) {
          const amount = api.minimum * 10;
          api.cash(amount);
          api.heat(12);
          return `${api.money(amount)}. The camera dome over the table turns slowly toward you. Heat +12.`;
        },
      },
      {
        label: 'Hand it to the floor man',
        run(api) {
          api.heat(-8);
          const d = api.drink('club_soda');
          return `"Appreciate it." He gives you a nod${d ? ' and a drink ticket (Club Soda)' : ''}. Heat −8.`;
        },
      },
    ],
  },
  {
    id: 'atm',
    title: 'The ATM',
    text: 'The machine by the cashier cage takes your card. It offers to advance you money against an overdraft you didn\'t know you had. The fee is printed very small.',
    choices: [
      {
        label: 'Withdraw $2,000',
        run(api) {
          api.cash(2000);
          api.marker(2500);
          return '+$2,000. The receipt says you owe $2,500, payable to an outfit whose name you don\'t recognize. It\'s on your markers.';
        },
      },
      {
        label: 'Check the balance',
        run: () => 'The screen shows a number with a minus sign in front of it. You take the card back.',
      },
      { label: 'Walk away', run: () => 'The machine beeps at you until you\'re out of earshot.' },
    ],
  },
  {
    id: 'errand',
    title: "Gaetano's Errand",
    text: 'A man in a charcoal suit hands you a gym bag. "Mr. Gaetano asks a small favor. Parking level three, the blue sedan. Don\'t look inside."',
    choices: [
      {
        label: 'Carry the bag',
        run(api) {
          api.cash(1500);
          api.heat(10);
          return 'The sedan\'s window rolls down just far enough for the bag. An envelope comes back out. +$1,500. Heat +10.';
        },
      },
      {
        label: 'Look inside',
        run(api) {
          const id = api.pick({ rarity: 'rare', tag: 'any' });
          if (id) api.give(id);
          api.heat(20);
          return `It's full of casino chips that don't belong to this casino, and a ${id ? api.name(id) : 'gold lighter'}. You keep the second thing. Somebody knows. Heat +20.`;
        },
      },
      { label: 'Hand it back', run: () => '"Another time, then." He doesn\'t seem surprised.' },
    ],
  },
  {
    id: 'buffet',
    title: 'The Buffet Line',
    text: 'The midnight buffet opens early. A carving station, a chocolate fountain, and shrimp that has been out since dinner.',
    choices: [
      {
        label: 'Load a plate',
        run(api) {
          const d = api.drink();
          api.heat(-4);
          return `You eat standing up. ${d ? `There's a ${api.name(d)} on the tray.` : ''} Heat −4.`;
        },
      },
      {
        label: 'Skip the shrimp',
        run: () => 'Probably wise.',
      },
    ],
  },
];

/** Forced at every Encounter node while Heat is 75 or more (Marked). */
export const securitySweep = {
  id: 'security',
  title: 'Security Sweep',
  text: 'Two guards with earpieces fall in step beside you. "Got a minute? Just a couple of questions."',
  choices: [
    {
      label: 'Smooth it over (10× min)',
      costFn: (api) => api.minimum * 10,
      run(api) {
        api.cash(-api.minimum * 10);
        api.heat(-15);
        return 'A handshake with something folded in it. "Have a good night." Heat −15.';
      },
    },
    {
      label: 'Bluff',
      run(api) {
        if (api.roll() < 0.5) {
          api.heat(-15);
          return 'You talk about your sister\'s wedding until they lose interest. Heat −15.';
        }
        api.heat(10);
        return 'They write your name down. Heat +10.';
      },
    },
    {
      label: 'Ditch a Cheat item',
      when: (api) => api.cheats().length > 0,
      run(api) {
        const id = api.cheats()[Math.floor(api.roll() * api.cheats().length)];
        api.remove(id);
        api.heat(-30);
        return `You drop the ${api.name(id)} in a planter. They pat you down and find nothing. Heat −30.`;
      },
    },
  ],
};

export const ENCOUNTER_BY_ID = Object.fromEntries([...encounters, securitySweep].map((e) => [e.id, e]));
