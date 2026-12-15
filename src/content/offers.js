// Gaetano's Offer at 8 PM (docs/10-gaetano-and-story.md): three drawn each run, pick one.
// apply(api, choice) uses the same api as encounters. `choose` asks for a value first
// (e.g. a roulette number) and passes it as `choice`.

export const offers = [
  {
    id: 'little_something',
    name: 'A Little Something',
    text: '+$5,000 now, on a marker at no vig for Act 1.',
    line: '"Between friends. Pay me back when it\'s convenient."',
    apply(api) {
      api.cash(5000);
      api.marker(5000);
      return '+$5,000 and a $5,000 marker.';
    },
  },
  {
    id: 'lucky_ring',
    name: 'My Lucky Ring',
    text: 'A random rare charm. +10 Heat.',
    line: '"It was my father\'s. People will notice it on you."',
    apply(api) {
      const id = api.pick({ rarity: 'rare', family: 'charm' });
      if (id) api.give(id);
      api.heat(10);
      return id ? `You get ${api.name(id)}. Heat +10.` : 'Heat +10.';
    },
  },
  {
    id: 'introductions',
    name: 'Introductions',
    text: 'Your first High Roller table offers a Legendary reward.',
    line: '"I know some people upstairs. They\'ll treat you right."',
    apply(api) {
      api.effect('introductions', {});
      return 'Your first High Roller reward includes a Legendary.';
    },
  },
  {
    id: 'old_friends_shoe',
    name: "Old Friend's Shoe",
    text: '3 random Shoe Cards.',
    line: '"A dealer I knew. He doesn\'t need these anymore."',
    apply(api) {
      const got = [];
      for (let i = 0; i < 3; i++) {
        const id = api.pick({ family: 'shoe', allowOwned: true });
        if (id) {
          api.give(id);
          got.push(api.name(id));
        }
      }
      return `Shoe Cards: ${got.join(', ')}.`;
    },
  },
  {
    id: 'wheel_remembers',
    name: 'The Wheel Remembers',
    text: 'Two Magnets on a number of your choice.',
    line: '"Every wheel has a favorite. Pick one."',
    choose: 'pocket',
    apply(api, pocket) {
      api.give('magnet', { pocket, level: 2 });
      return `Two Magnets on ${pocket}. Cheat: +1 Heat whenever the ball lands there.`;
    },
  },
  {
    id: 'trust_me',
    name: 'Trust Me',
    text: 'Swap your bankroll for a random amount from $5,000 to $20,000.',
    line: '"Close your eyes. Hold out your hand."',
    apply(api) {
      const amount = 5000 + Math.floor(api.roll() * 31) * 500;
      api.cash(amount - api.bankroll);
      return `Your bankroll is now ${api.money(amount)}.`;
    },
  },
  {
    id: 'on_the_house',
    name: 'On the House',
    text: '3 free drinks.',
    line: '"Tell the bartender Gaetano sent you. He\'ll pretend not to know me."',
    apply(api) {
      const got = [api.drink(), api.drink(), api.drink()].filter(Boolean);
      return `Drinks: ${got.map(api.name).join(', ')}.`;
    },
  },
];

export const OFFER_BY_ID = Object.fromEntries(offers.map((o) => [o.id, o]));
