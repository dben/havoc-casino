import { sfx } from './sound.js';
import { h } from './dom.js';
import { chipStack, money } from './widgets.js';

const moving = () => !!Element.prototype.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;

export function balance(value, field = false) {
  return h('span', { class: field ? 'field bevel-in cash-field' : null },
    h('span', { 'data-balance': true }, money(value)));
}

// Counters are presentation only. A new action replaces the old nodes and
// immediately ends their animation without writing to the session.
function count(nodes, before, after) {
  if (!nodes.length || before === after || !moving()) return;
  const start = performance.now();
  const duration = 430;
  for (const node of nodes) {
    node.animate?.([{ backgroundColor: after > before ? '#32df6b77' : '#ff544977' },
      { backgroundColor: 'transparent' }], 640);
  }
  function tick(now) {
    if (!nodes[0].isConnected) return;
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    const amount = Math.round(after + (before - after) * (1 - t) ** 3);
    for (const node of nodes) node.textContent = node.hasAttribute('data-led') ? String(amount) : money(amount);
    if (t < 1) requestAnimationFrame(tick);
  }
  tick(start);
}

export function settleCash(root, before, after, net, paid = 0, paidBefore = 0) {
  const counters = [...root.querySelectorAll('[data-balance]')];
  const consoleBalance = root.closest('.frame')?.querySelector('.console-plate [data-balance]');
  if (consoleBalance?.textContent === money(after)) counters.push(consoleBalance);
  count(counters, before, after);
  count(root.querySelectorAll('[data-led="paid"]'), paidBefore, paid);
  if (!net || !moving()) return;
  const anchor = root.querySelector('.cash-field, .slot-session').closest('.panel');
  const tag = h('div', { class: 'cash-change ' + (net > 0 ? 'gain' : 'loss'),
    'aria-hidden': 'true' }, (net > 0 ? '+' : '') + money(net));
  const { x, y } = point(root, anchor);
  Object.assign(tag.style, { left: x + 'px', top: y + anchor.offsetHeight / 2 + 36 + 'px' });
  root.append(tag);
  const motion = tag.animate([
    { transform: 'translate(-50%,0)', opacity: 0 },
    { transform: 'translate(-50%,-70%)', opacity: 1, offset: .18 },
    { transform: 'translate(-50%,-85%)', opacity: 1, offset: .73 },
    { transform: 'translate(-50%,-130%)', opacity: 0 },
  ], 850);
  motion.onfinish = () => tag.remove();
}

// Both endpoints use the unscaled game frame, including at widescreen sizes.
export function point(root, el) {
  const frame = root.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  return { x: (box.left + box.width / 2 - frame.left) * root.offsetWidth / frame.width,
    y: (box.top + box.height / 2 - frame.top) * root.offsetHeight / frame.height };
}

export function flyChips(root, amount, from, to, delay = 0) {
  if (!amount || !from || !to || !moving() || !root.animate) return;
  sfx('chip', { delay: delay + 250 });
  const stack = chipStack(amount);
  stack.classList.add('cash-flight');
  stack.setAttribute('aria-hidden', 'true');
  root.append(stack);
  const at = (x, y, scale) => `translate(${x - 19}px,${y - 36}px) scale(${scale})`;
  const flight = stack.animate([
    { transform: at(from.x, from.y, .6), opacity: 0 },
    { opacity: 1, offset: .12 },
    { transform: at((from.x + to.x) / 2, (from.y + to.y) / 2 - 24, .9), offset: .5 },
    { opacity: 1, offset: .83 },
    { transform: at(to.x, to.y, .55), opacity: 0 },
  ], { duration: 330, delay, fill: 'both', easing: 'ease-in-out' });
  flight.onfinish = () => stack.remove();
}
