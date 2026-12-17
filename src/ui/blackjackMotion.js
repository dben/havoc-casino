import { cardBack, chipStack } from './widgets.js';
import { sfx } from './sound.js';

// Capture the old card centers before rebuilding the hands. Splitting moves
// the second card into a new hand, and a hit recenters the whole fan.
function center(node) {
  const box = node.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

export function animateHand(root, next, action, active, session, log) {
  const old = root.querySelector('.bj-table');
  const opening = action === 'bet';
  const splitting = action === 'split';
  const discards = opening ? [...old.querySelectorAll('.hand .card')].map((card) => ({
    card, from: center(card),
  })) : [];
  const oldHands = opening ? [] : [...old.querySelectorAll('.hand-box .hand')].map(
    (hand) => [...hand.children].map(center));
  const oldDealer = opening ? [] : [...old.querySelectorAll('.bj-dealer .card')].map(center);
  const hidden = opening || old.querySelector('.bj-hole-down');
  const previousBet = old.querySelector('.bet-circle .chip-stack');
  const stake = previousBet && center(previousBet);
  root.querySelector('.modal-back')?.remove();
  old.replaceWith(next);

  const scale = next.getBoundingClientRect().width / next.offsetWidth;
  const shoe = center(next.querySelector('.bj-shoe'));
  const tray = center(next.querySelector('.bj-tray'));
  const bank = center(next.querySelector('.bj-bank'));
  const motions = [];
  const play = (node, frames, delay, duration, fill = 'both') => {
    motions.push(node.animate(frames, { delay, duration, fill, easing: 'ease-out' }));
  };
  const offset = (node, point) => {
    const dest = center(node);
    return `translate(${(point.x - dest.x) / scale}px,${(point.y - dest.y) / scale}px)`;
  };
  const slide = (node, from, delay) => play(node, [
    { transform: offset(node, from) }, { transform: 'none' },
  ], delay, 190);
  // Sweep the last round into the discard tray while the next bet moves in.
  const start = discards.length ? 180 : 0;
  for (const { card, from } of discards) {
    Object.assign(card.style, { position: 'absolute', left: '0', top: '0' });
    next.append(card);
    play(card, [{ transform: offset(card, from) },
      { transform: offset(card, tray) + ' rotate(-12deg) scale(.7)', opacity: 0 }], 0, 210);
  }
  const deal = (node, delay) => (sfx('card', { delay: start + delay }), play(node, [
    { transform: offset(node, shoe) + ' rotate(22deg) scale(.8)', opacity: 0 },
    { opacity: 1, offset: .12 },
    { transform: 'rotate(-2deg)', offset: .86 },
    { transform: 'none' },
  ], start + delay, 235));

  let time = opening ? start + 700 : splitting ? 200 : 0;
  const boxes = [...next.querySelectorAll('.hand-box')];
  boxes.forEach((box, i) => {
    const cards = box.querySelector('.hand').children;
    const wager = box.querySelector('.chip-stack');
    if (opening && stake) { slide(wager, stake, 0); sfx('chip'); }
    if ((splitting && i === active + 1) || (action === 'double' && i === active)) {
      slide(wager, { x: center(wager).x, y: center(wager).y + 100 * scale }, 0);
    }
    [...cards].forEach((card, j) => {
      if (opening) return deal(card, j * 300);
      let source = oldHands[i]?.[j];
      if (splitting) {
        if (i === active && j === 1) source = null;
        if (i === active + 1) source = j === 0 ? oldHands[active][1] : null;
        if (i > active + 1) source = oldHands[i - 1][j];
      }
      if (!source) {
        deal(card, time);
        time += 205;
      } else slide(card, source, 0);
    });
  });

  const dealer = next.querySelector('.bj-dealer').children;
  if (opening) {
    deal(dealer[0], 150);
    deal(dealer[1], 450);
  } else {
    oldDealer.forEach((pos, i) => slide(dealer[i], pos, 0));
  }
  const done = session.phase === 'bet' || session.phase === 'over';
  if (hidden && !next.querySelector('.bj-hole-down')) {
    // The back travels with the card, then folds away before its face appears.
    const hole = dealer[1];
    const back = cardBack();
    hole.style.position = 'relative';
    Object.assign(back.style, { position: 'absolute', inset: '0' });
    const face = hole.firstElementChild;
    hole.append(back);
    time = Math.max(time, 190);
    play(back, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], time, 130);
    sfx('card', { delay: time + 60 });
    play(face, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], time + 130, 145);
    time += 290;
  }
  for (const card of [...dealer].slice(2)) {
    deal(card, time);
    time += 250;
  }
  if (done) {
    time += 100;
    boxes.forEach((box, i) => {
      const hand = session.hands[i];
      const wager = box.querySelector('.chip-stack');
      const won = ['win', 'blackjack', 'charlie'].includes(hand.result);
      if (won) {
        const label = boxes.length > 1 ? `Hand ${i + 1}` : 'Hand';
        const payout = log.find((entry) => entry.type === 'payout' && entry.label === label);
        const amount = payout?.total ?? Math.floor(hand.bet * (hand.result === 'blackjack' ? session.rules.blackjackPays : 1));
        const chips = chipStack(amount);
        wager.after(chips);
        play(chips, [{ transform: offset(chips, bank), opacity: 0 }, { opacity: 1, offset: .15 },
          { transform: 'none' }], time, 310);
        sfx('chips', { delay: time + 150, count: hand.result === 'blackjack' ? 5 : 3 });
        if (hand.result === 'blackjack') sfx('ding', { delay: time });
      }
      if (hand.result === 'blackjack') {
        play(box.querySelector('.hand'), [
          { filter: 'none' }, { filter: 'drop-shadow(0 0 10px #ffdc48)', transform: 'scale(1.08)' },
          { filter: 'none' },
        ], time, 660);
      }
      const lost = ['lose', 'bust'].includes(hand.result);
      if (hand.result === 'surrender') wager.replaceWith(chipStack(Math.floor(hand.bet / 2)));
      for (const stack of box.querySelectorAll('.chip-stack')) {
        play(stack, [{ opacity: 1 }, { opacity: 0, transform: lost ? offset(stack, bank) : 'translateY(110px)' }],
          time + (won ? 540 : 80), 275, 'forwards');
      }
    });
  }
  return motions;
}
