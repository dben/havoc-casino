// Encounters (docs/10-gaetano-and-story.md, "Encounters"). Short text events
// with 2–4 choices. A choice's run(api) applies its effects and returns the
// line shown afterwards. The run supplies `api` (src/run/run.js):
//
//   api.cash(n)            add (or with n < 0, take) bankroll
//   api.heat(n)            add Heat (negative cools it)
//   api.give(id, params?)  add an item
//   api.drink(id?)         add a drink (random if no id); false if your slots are full
//   api.plays(game)        is this game open tonight
//   api.pick(filter)       a random item id not owned yet: { rarity?, family?, game?, tag? }
//   api.marker(n)          add n to your markers
//   api.roll()             a number in [0, 1) from the events stream
//   api.cheats()           owned Cheat items (ids)
//   api.remove(id)         lose an item
//   api.charms(), api.rigs() owned charm / rig item ids (no Stan's aids or boss charms)
//   api.effect(key, v)     set a run effect (e.g. 'errand')
//   api.bankroll, api.minimum (the row's table minimum), api.act, api.heatNow, api.name(id)
//
//   api.stage              the corruption stage the casino shows tonight
//   api.former             the past sucker at this encounter, if it has `former: true`
//
// A choice may set cost (cash needed), costFn(api), or when(api) returning false to grey it out.
// An encounter may set `acts` to appear only in those acts, `stage` for the lowest corruption
// stage it appears at, and available(api) to appear only when that returns true.
// `text` and `character` can be functions of api.

export const encounters = [
  {
    id: 'old_lady',
    character: { portrait: 'portrait.old_lady', name: 'Lucky Lady' },
    title: 'The Lucky Old Lady',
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
    // Shoe Cards only play at blackjack and poker.
    available: (api) => api.plays('blackjack') || api.plays('poker'),
    character: { portrait: 'portrait.mechanic', name: 'Card Mechanic' },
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
    character: { portrait: 'portrait.lounge_singer', name: 'Lounge Singer' },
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
          return 'She tucks the tip under her sheet music. "I sing at the pit boss\'s birthday. Tell him I sent you." Your next reward pick gets +1 rarity tier.';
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
          return `"I was wondering when you\'d pick that up." He gives you a nod${d ? ' and a drink ticket (Club Soda)' : ''}. Heat −8.`;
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
      { label: 'Hand it back', when: (api) => !api.forced, run: () => '"Another time, then." He doesn\'t seem surprised.' },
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
  // ---------- M3 additions. `acts` limits an encounter to those acts. ----------
  {
    id: 'whale',
    character: { portrait: 'portrait.whale', name: 'The Whale' },
    title: 'The Whale',
    acts: [2, 3],
    text: 'A big man in a gold watch has a stack of black chips and nobody to talk to. "Bet with me. Same number, same time. Brothers."',
    choices: [
      {
        label: 'Ride along (10× min)',
        costFn: (api) => api.minimum * 10,
        run(api) {
          const stake = api.minimum * 10;
          if (api.roll() < 0.48) {
            api.cash(stake);
            api.heat(5);
            return `Seventeen black. He hugs you in front of the cameras. +${api.money(stake)}, Heat +5.`;
          }
          api.cash(-stake);
          return `Red again. "Next time, brother." −${api.money(stake)}.`;
        },
      },
      {
        label: 'Take his cigar',
        when: (api) => !api.owns('cheap_cigar'),
        run(api) {
          api.give('cheap_cigar');
          return 'He clips one for you. It smells like a tire fire and relaxes everybody. You get the Cheap Cigar.';
        },
      },
      { label: 'Excuse yourself', run: () => '"Your loss, brother."' },
    ],
  },
  {
    id: 'pawn_broker',
    title: 'The Man by the ATM',
    text: 'A man in a windbreaker stands by the ATM with a roll of bills. "Need cash? I buy jewelry, watches, lucky charms. No questions."',
    choices: [
      {
        label: 'Sell a charm (15× min)',
        when: (api) => api.charms().length > 0,
        run(api) {
          const list = api.charms();
          const id = list[Math.floor(api.roll() * list.length)];
          api.remove(id);
          api.cash(api.minimum * 15);
          return `He picks the ${api.name(id)} out of your hand himself. +${api.money(api.minimum * 15)}.`;
        },
      },
      {
        label: 'Sell a rig item (8× min)',
        when: (api) => api.rigs().length > 0,
        run(api) {
          const list = api.rigs();
          const id = list[Math.floor(api.roll() * list.length)];
          api.remove(id);
          api.cash(api.minimum * 8);
          return `"This? Sure." The ${api.name(id)} goes into his windbreaker. +${api.money(api.minimum * 8)}.`;
        },
      },
      { label: 'Keep walking', run: () => 'He finds someone else to stand near.' },
    ],
  },
  {
    id: 'bachelor_party',
    title: 'The Bachelor Party',
    acts: [1, 2],
    text: 'Eight men in matching T-shirts adopt you. The groom is asleep standing up. One of them hands you a glass.',
    choices: [
      {
        label: 'Join the toast',
        run(api) {
          const ok = api.drink('champagne');
          api.heat(5);
          return ok ? 'Somebody hands you a bottle for later. You get Champagne. Heat +5 from the noise.' : 'You toast, but your pockets are full of drinks already. Heat +5.';
        },
      },
      {
        label: "Lift the groom's wallet",
        run(api) {
          api.cash(api.minimum * 8);
          api.heat(15);
          return `Easy. Too easy. +${api.money(api.minimum * 8)}, and the camera above the bar saw it. Heat +15.`;
        },
      },
      { label: 'Slip away', run: () => 'They chant your name, which they made up.' },
    ],
  },
  {
    id: 'stan_note',
    title: 'A Note on a Napkin',
    text: 'A cocktail waitress drops off a napkin you didn\'t order. In neat handwriting: "The man by the cage has been watching your hands. Come sit at the bar a while. — S."',
    choices: [
      {
        label: 'Tip her (2× min)',
        costFn: (api) => api.minimum * 2,
        run(api) {
          api.cash(-api.minimum * 2);
          api.heat(-12);
          return 'She takes the long way past the pit boss and tells him a story about you being a dentist. Heat −12.';
        },
      },
      {
        label: 'Ditch a Cheat item',
        when: (api) => api.cheats().length > 0,
        run(api) {
          const list = api.cheats();
          const id = list[Math.floor(api.roll() * list.length)];
          api.remove(id);
          api.heat(-25);
          return `The ${api.name(id)} goes in the napkin, and the napkin goes in the trash. Heat −25.`;
        },
      },
      { label: 'Fold it into your pocket', run: () => 'You keep the napkin. You don\'t keep the advice.' },
    ],
  },
  {
    id: 'creditor',
    title: 'Someone You Owe',
    text: 'Your brother-in-law spots you from across the floor. You owe him from the boat thing. He is walking very fast.',
    choices: [
      {
        label: 'Pay him (5× min)',
        costFn: (api) => api.minimum * 5,
        run(api) {
          api.cash(-api.minimum * 5);
          return '"That\'s all of it? That\'s not all of it." He leaves anyway.';
        },
      },
      {
        label: 'Let him make a scene',
        run(api) {
          api.heat(12);
          return 'He makes a scene. Two security guards learn your name. Heat +12.';
        },
      },
      {
        label: 'Hide behind a slot machine',
        run(api) {
          if (api.roll() < 0.5) return 'He walks right past you. Your knees hurt.';
          api.cash(-api.minimum * 8);
          return `He finds you. "You can hide from my sister. You can\'t hide from me." −${api.money(api.minimum * 8)}.`;
        },
      },
    ],
  },
  {
    id: 'gaetano_drink',
    character: { portrait: 'portrait.gaetano', name: 'Gaetano' },
    title: 'A Drink with Gaetano',
    acts: [2, 3],
    text: 'Gaetano waves you into a booth. Two glasses are already poured. "I saw you at the shrine. I thought you might like a little something to carry with you."',
    choices: [
      {
        label: 'Take the gift (a rare charm, on a marker)',
        run(api) {
          const id = api.pick({ rarity: 'rare', family: 'charm' });
          const owed = api.minimum * 6;
          if (id) api.give(id);
          api.marker(owed);
          return id
            ? `He slides a box across the table. Inside is the ${api.name(id)}. "Go on, open it. We can do the paperwork in a minute." Marker +${api.money(owed)}.`
            : `He has nothing you don't already own, but the marker is already written. Marker +${api.money(owed)}.`;
        },
      },
      {
        label: 'Ask him to call off security',
        run(api) {
          api.heat(-20);
          api.marker(api.minimum * 3);
          return `He makes one phone call. Heat −20. "Put it on your tab." Marker +${api.money(api.minimum * 3)}.`;
        },
      },
      { label: 'Finish your drink and go', run: () => '"Another time. I\'m always here."' },
    ],
  },
  {
    id: 'dealer_break',
    character: { portrait: 'portrait.dealer', name: 'Dealer' },
    title: 'Dealer on Break',
    text: 'A dealer on her smoke break recognizes you from her table. "You play like my uncle. He lost a car. Want a trick?"',
    choices: [
      {
        label: 'Learn a trick (4× min)',
        costFn: (api) => api.minimum * 4,
        run(api) {
          // Start from a random family and take the first with something you can use tonight.
          const at = Math.floor(api.roll() * 3);
          let id = null;
          for (let i = 0; i < 3 && !id; i++) id = api.pick({ family: ['move', 'chip', 'control'][(at + i) % 3] });
          api.cash(-api.minimum * 4);
          if (id) api.give(id);
          return id ? `She shows you twice, slowly. You get ${api.name(id)}.` : 'She has nothing new to show you. She keeps the money for the lesson anyway.';
        },
      },
      {
        label: 'Buy her a coffee',
        run(api) {
          api.heat(-5);
          return 'She tells the pit boss you\'re harmless. Heat −5.';
        },
      },
      { label: 'Wave and keep moving', run: () => 'She waves back with the cigarette.' },
    ],
  },
  {
    id: 'fortune_teller',
    character: { portrait: 'portrait.fortune_teller', name: 'Fortune Teller' },
    title: 'The Fortune Teller',
    acts: [3],
    text: 'In a back corridor that wasn\'t there an hour ago, a woman sets a deck of Italian cards on the table. "Go on, cut. You\'ve paid to see worse things tonight."',
    choices: [
      {
        label: 'Cut the deck (3× min)',
        costFn: (api) => api.minimum * 3,
        run(api) {
          api.cash(-api.minimum * 3);
          if (api.roll() < 0.5) {
            const id = api.pick({ rarity: 'rare' });
            if (id) api.give(id);
            return id ? `The King of Coins. "Lucky." She hands you the ${api.name(id)}.` : 'The King of Coins. She smiles, but has nothing left to give you.';
          }
          api.heat(10);
          return 'The Fool. She laughs until a guard comes to see what\'s funny. Heat +10.';
        },
      },
      { label: 'Back away', run: () => 'When you look back, the corridor is a wall again.' },
    ],
  },
  {
    id: 'blackout',
    title: 'The Lights Go Out',
    acts: [3],
    text: 'Every light in the Back Room dies at once. In the dark, someone\'s chip rack is right in front of you.',
    choices: [
      {
        label: 'Grab a handful',
        run(api) {
          api.cash(api.minimum * 10);
          api.heat(20);
          return `The lights come back. So do the cameras. +${api.money(api.minimum * 10)}, Heat +20.`;
        },
      },
      {
        label: 'Stand very still',
        run(api) {
          api.heat(-5);
          return 'When the lights come on, you\'re the only one who didn\'t move. The pit boss nods at you. Heat −5.';
        },
      },
    ],
  },
  {
    id: 'familiar_face',
    former: true,
    available: (api) => api.cameoOpen(),
    character: (api) => ({ portrait: api.former?.portrait ?? 'portrait.regular', name: api.former?.name ?? 'A regular' }),
    title: 'A Familiar Face',
    text: (api) => `Someone waves from the change booth. It's ${api.former?.name ?? 'a face you know'}, ${api.former?.job ?? 'a regular'}. Their night here ${api.former?.won ? 'went well, by the look of the watch' : 'did not go well, by the look of the jacket'}. ${api.former?.line ?? ''}`,
    choices: [
      {
        label: 'Buy them a drink ($250)',
        cost: 250,
        run(api) {
          api.cash(-250);
          if (api.former?.won) {
            const tip = api.minimum * 4;
            api.cash(tip);
            return `They insist on paying you back, with interest. "Winners tip." +${api.money(tip)}.`;
          }
          api.heat(-10);
          return 'They wave over the floor man, who used to be their cousin\'s neighbor. He stops watching you. Heat −10.';
        },
      },
      { label: 'Hear them out', run: (api) => `You listen for twenty minutes. ${api.former?.won ? 'They mostly talk about the boat.' : 'They mostly talk about next time.'}` },
      { label: 'Pretend you didn\'t see them', run: () => 'You study a slot machine very closely until they leave.' },
    ],
  },
  {
    id: 'renovations',
    stage: 1,
    character: { portrait: 'portrait.dealer', name: 'Night Dealer' },
    title: 'Renovations',
    text: 'Part of the floor is behind plastic sheeting, though nobody seems to be working. Through a gap, a dealer files her nails to points. She notices you and smiles with too many teeth.',
    choices: [
      {
        label: 'Slip behind the sheeting',
        run(api) {
          if (api.roll() < 0.5) {
            const chip = api.minimum * 5;
            api.cash(chip);
            api.heat(6);
            return `She deals you one hand on an unfinished table, face up, and lets you win it. +${api.money(chip)}. Someone saw you come out. Heat +6.`;
          }
          api.heat(10);
          return 'The sheeting leads to another sheet, and another. Security walks you out the long way. Heat +10.';
        },
      },
      {
        label: 'Tell Stan',
        run(api) {
          api.heat(-8);
          return 'Stan puts down his broom. "Come back with me. I don\'t want you walking that hall alone." He walks you back to the floor. Heat −8.';
        },
      },
      { label: 'Keep walking', run: () => 'When you look back, the gap in the sheeting is gone.' },
    ],
  },
  {
    id: 'new_management',
    stage: 2,
    character: { portrait: 'portrait.dealer', name: 'Floor Manager' },
    title: 'Under New Management',
    text: 'A new floor manager in a red-and-gold vest is handing out welcome envelopes. "Compliments of the new owner. He asked for you by name."',
    choices: [
      {
        label: 'Open the envelope',
        run(api) {
          const cash = api.minimum * 6;
          api.cash(cash);
          api.marker(Math.round(cash / 2));
          return `Inside: ${api.money(cash)} in chips and a marker for half of it, already signed in your handwriting. Markers +${api.money(Math.round(cash / 2))}.`;
        },
      },
      {
        label: 'Hand it back',
        run(api) {
          api.heat(-6);
          return 'The manager looks at you like you\'ve spoken in tongues, then smiles. "He\'ll be so interested to hear that." Nobody on the floor watches you for a while. Heat −6.';
        },
      },
    ],
  },
  {
    id: 'horns',
    stage: 3,
    character: { portrait: 'portrait.dealer', name: 'Blackjack Dealer' },
    title: 'Did She Have Horns?',
    text: 'The dealer at an empty blackjack table waves you over. Under the lights there\'s something on her forehead, two small bumps, or the shadow of her visor. "One hand. On the house. If you win, you tell nobody what you saw."',
    choices: [
      {
        label: 'Play the hand',
        run(api) {
          if (api.roll() < 0.6) {
            const win = api.minimum * 8;
            api.cash(win);
            api.heat(8);
            return `Twenty-one, face up. She slides you ${api.money(win)} and taps the side of her nose. The pit noticed. Heat +8.`;
          }
          const loss = Math.min(api.bankroll, api.minimum * 4);
          api.cash(-loss);
          return `She turns a card you didn't see her deal. "House." −${api.money(loss)}.`;
        },
      },
      {
        label: 'Look closer',
        run(api) {
          api.heat(4);
          return 'She takes off the visor. It\'s just a visor. When she puts it back on, you\'re less sure. "Move along, honey." Heat +4.';
        },
      },
      { label: 'Walk to the Bar', run: () => 'Stan sees you coming and pours a water before you sit. "Don\'t look at her again," he says. You don\'t.' },
    ],
  },
  {
    id: 'behind_the_glass',
    stage: 4,
    character: { portrait: 'portrait.gaetano', name: 'Gaetano' },
    title: 'Behind the Glass',
    text: 'The mirrored wall behind the slots has gone clear. On the other side, a long way down, there are flames, and a whole other casino full of people who never left. Gaetano is beside you. "My lower floors. Would you like the tour?"',
    choices: [
      {
        label: 'Take the tour',
        run(api) {
          const item = api.pick({ tag: 'infernal' }) ?? api.pick({ rarity: 'rare' });
          if (item) api.give(item);
          api.heat(10);
          return `He walks you past rows of players who don't look up. At the end, he gives you a souvenir: ${item ? api.name(item) : 'a matchbook'}. You smell like smoke for the rest of the night. Heat +10.`;
        },
      },
      {
        label: 'Look away',
        run(api) {
          api.heat(-5);
          return '"Another time, then." When you look back, it\'s a mirror again, and your reflection is a little late. Heat −5.';
        },
      },
    ],
  },
];

/** Forced at every Encounter node while Heat is 75 or more (Marked). */
export const securitySweep = {
  id: 'security',
  character: { portrait: 'portrait.sal', name: 'Sal' },
  title: 'Security Sweep',
  text: 'Two guards with earpieces fall in step beside you. Sal cuts you off at the end of the aisle. "You see me coming and you keep walking? Stop."',
  choices: [
    {
      label: 'Smooth it over (10× min)',
      costFn: (api) => api.minimum * 10,
      run(api) {
        api.cash(-api.minimum * 10);
        api.heat(-15);
        return 'Sal palms the folded bills. "Get out of my sight." Heat −15.';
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

/** At the start of an act, when markers are past your credit line (docs/03-economy.md, "Markers"). */
export const collection = {
  id: 'collection',
  character: { portrait: 'portrait.carmine', name: 'Carmine', sub: "Gaetano's man" },
  title: 'Collection',
  text: 'Carmine is waiting at the top of the stairs. "Mr. Gaetano sent me to collect. He said to let you decide how. I told him that was generous."',
  choices: [
    {
      label: 'Give up a charm',
      when: (api) => api.charms().length > 0,
      run(api) {
        const list = api.charms();
        const id = list[Math.floor(api.roll() * list.length)];
        api.remove(id);
        return `He takes the ${api.name(id)} and puts it in his breast pocket. "That covers the interest."`;
      },
    },
    {
      label: 'Take the Heat (+30)',
      run(api) {
        api.heat(30);
        return 'He tells security you\'re a person of interest. Heat +30.';
      },
    },
    {
      label: 'Run an errand',
      run(api) {
        api.effect('errand', true);
        return '"When you win, bring the rack to me. I\'ll see that he gets it." Your next winning table pays down your markers.';
      },
    },
  ],
};

export const ENCOUNTER_BY_ID = Object.fromEntries([...encounters, securitySweep, collection].map((e) => [e.id, e]));
