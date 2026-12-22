// Gaetano's Offer at 8 PM (docs/10-gaetano-and-story.md): three drawn each run, pick one.
// apply(api, choice) uses the same api as encounters. `choose` asks for a value first
// (e.g. a roulette number) and passes it as `choice`. `lines` are Gaetano's pitch; one shows per night.
// `games`: only offered on nights when one of these is open.

export const offers = [
  {
    id: 'little_something',
    name: 'A Little Something',
    text: '+$5,000 now as a marker. Vig starts with Act 2.',
    lines: [
      '"Between friends. Pay me back when it\'s convenient."',
      '"Think of it as a head start. We\'ll sort out the details later."',
      '"No interest until later. I\'m not a monster."',
    ],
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
    lines: [
      '"It was my father\'s. People will notice it on you."',
      '"Wear it on your right hand. Security knows what it means, so be careful."',
      '"Lucky for me for thirty years. Let\'s see what it does for you."',
    ],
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
    lines: [
      '"I know some people upstairs. They\'ll treat you right."',
      '"The high limit room is all friends of mine. I\'ll tell them you\'re coming."',
      '"Mention my name upstairs. Watch what happens."',
    ],
    apply(api) {
      api.effect('introductions', {});
      return 'Your first High Roller reward includes a Legendary.';
    },
  },
  {
    id: 'old_friends_shoe',
    games: ['blackjack', 'poker'],
    name: "Old Friend's Shoe",
    text: '3 random Shoe Cards.',
    lines: [
      '"A dealer I knew. He doesn\'t need these anymore."',
      '"These came out of a shoe in Reno. Don\'t ask how."',
      '"Slip them in when nobody\'s counting. Somebody\'s always counting, but still."',
    ],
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
    games: ['roulette'],
    name: 'The Wheel Remembers',
    text: 'A level 2 Magnet on a number you pick.',
    lines: [
      '"Every wheel has a favorite. Pick one."',
      '"The croupier owes me a favor. Tell me your number."',
      '"Pick a number you like. The wheel will learn to like it too."',
    ],
    choose: 'pocket',
    apply(api, pocket) {
      api.give('magnet', { pocket, level: 2 });
      return `A level 2 Magnet on ${pocket}. Cheat: +1 Heat whenever the ball lands there.`;
    },
  },
  {
    id: 'trust_me',
    name: 'Trust Me',
    text: 'Swap your bankroll for a random amount from $5,000 to $20,000.',
    lines: [
      '"Close your eyes. Hold out your hand."',
      '"You trust me, don\'t you? Of course you do."',
      '"Could be more, could be less. That\'s what makes it fun."',
    ],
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
    lines: [
      '"Tell the bartender Gaetano sent you. He\'ll pretend not to know me."',
      '"Drinks are on me tonight. Stan will grumble, but he\'ll pour."',
      '"Three rounds, my treat. Pace yourself."',
    ],
    apply(api) {
      const got = [api.drink(), api.drink(), api.drink()].filter(Boolean);
      return `Drinks: ${got.map(api.name).join(', ')}.`;
    },
  },
];

export const OFFER_BY_ID = Object.fromEntries(offers.map((o) => [o.id, o]));
