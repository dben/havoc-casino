import { sfx } from './sound.js';
import { h } from './dom.js';
import { colorOf } from '../games/roulette/wheel.js';

// Coordinates use a 60-unit radius. Keep the track, numbered band and ball
// seats separate so the winning number stays visible after the ball settles.
const SEAT = 33;
const TRACK = 50;

export function wheelFace(wheel, last) {
  const angle = pocketAngle(wheel, last);
  const half = Math.tan(Math.PI / wheel.length);
  const wedge = (outer, inner) =>
    `M${-half * outer} -${outer} H${half * outer} L${half * inner} -${inner} H${-half * inner}Z`;
  const pockets = wheel.map(({ pocket }, i) => `
    <g transform="rotate(${360 * i / wheel.length})">
      <path d="${wedge(46, 29)}" fill="${{ red: '#c51022', black: '#151116', green: '#008456' }[colorOf(pocket)]}"/>
      <path d="${wedge(37, 29)}" fill="#170800" opacity=".4" stroke="#ffdb83" stroke-width=".6"/>
      <path d="M${half * 46} -46 L${half * 29} -29" stroke="#f6d895" stroke-width=".43"/>
      <text y="-39.5" text-anchor="middle" fill="white" font-family="Arial, sans-serif"
        font-weight="bold" font-size="5.1">${pocket}</text>
    </g>`).join('');
  const diamonds = Array.from({ length: 8 }, (_, i) =>
    `<path transform="rotate(${45 * i})" d="M0 -54l2 1-2 1-2-1Z" fill="url(#brass)"/>`).join('');
  return h('div', { class: 'rl-wheel', 'aria-hidden': 'true', html: `
    <svg viewBox="-60 -60 120 120">
      <defs>
        <radialGradient id="bowl">
          <stop stop-color="#c88039"/><stop offset=".36" stop-color="#67200d"/>
          <stop offset=".45" stop-color="#240c07"/><stop offset=".48" stop-color="#c57d37"/>
          <stop offset=".77" stop-color="#351308"/><stop offset=".84" stop-color="#150906"/>
          <stop offset=".89" stop-color="#a34b19"/><stop offset=".9" stop-color="#361308"/>
          <stop offset=".93" stop-color="#d48340"/><stop offset=".97" stop-color="#6d220c"/>
          <stop offset="1" stop-color="#200902"/>
        </radialGradient>
        <linearGradient id="brass" x2="1" y2="1">
          <stop stop-color="#fffbd3"/><stop offset=".3" stop-color="#d59636"/>
          <stop offset=".55" stop-color="#fff4a6"/><stop offset="1" stop-color="#905013"/>
        </linearGradient>
        <radialGradient id="ivory" cx=".32" cy=".28" r=".72">
          <stop stop-color="white"/><stop offset=".6" stop-color="#fff9df"/><stop offset="1" stop-color="#b6a086"/>
        </radialGradient>
      </defs>
      <circle r="60" fill="url(#bowl)"/>
      <g stroke="url(#brass)" fill="none">
        <circle r="59" stroke-width="1.2"/><circle r="54" stroke-width=".55"/>
        <circle r="46.7"/><circle r="28.6"/><circle r="25" stroke-width=".4"/>
      </g>
      ${diamonds}
      <g class="rl-rotor">
        ${pockets}
        <circle r="37" fill="none" stroke="#eac37a" stroke-width=".55"/>
        <g transform="rotate(28)" fill="url(#brass)" stroke="#542609" stroke-width=".6">
          <path d="M-21 -1.6H-1.6V-21H1.6V-1.6H21V1.6H1.6V21H-1.6V1.6H-21Z"/>
          <circle r="10"/><circle r="7"/><circle r="4"/>
          <circle cy="20" r="3"/><circle cy="-20" r="3"/><circle cx="-20" r="3"/><circle cx="20" r="3"/>
        </g>
      </g>
      <circle class="rl-ball" data-angle="${angle}" r="2.85" fill="url(#ivory)" stroke="#392310" stroke-width=".45"
        visibility="${last == null ? 'hidden' : 'visible'}" transform="rotate(${angle}) translate(0 -${SEAT})"/>
    </svg>` });
}

// The rotor makes two full turns. The ball runs against it, drops from the
// track, then rides the winning pocket through the final 24 degrees.
export function spinWheel(root, wheel, pocket) {
  const rotor = root.querySelector('.rl-rotor');
  const ball = root.querySelector('.rl-ball');
  const start = Number(ball.dataset.angle);
  const target = pocketAngle(wheel, pocket);
  const end = start - 1080 - ((start - target + 360) % 360);
  const timing = { duration: 2250, fill: 'forwards' };
  const roll = (angle, radius, offset, easing) => ({
    transform: `rotate(${angle}deg) translateY(-${radius}px)`, offset, easing,
  });
  const message = root.querySelector('.table-msg');
  message.className = 'abs speech table-msg';
  message.textContent = 'No more bets…';
  ball.style.visibility = 'visible';
  sfx('ballRoll', { duration: timing.duration });
  return [
    rotor.animate([
      { transform: 'rotate(0deg)', easing: 'cubic-bezier(.22,.42,.56,.89)' },
      { transform: 'rotate(696deg)', offset: .8, easing: 'ease-out' },
      { transform: 'rotate(720deg)' },
    ], timing),
    ball.animate([
      roll(start, SEAT, 0),
      roll(start - 100, TRACK, .05, 'cubic-bezier(.25,.4,.65,.95)'),
      roll(end + 14, TRACK, .69, 'ease-out'),
      roll(end - 21, SEAT - 1, .75),
      roll(end - 27, SEAT + 4, .77),
      roll(end - 24, SEAT, .8, 'ease-out'),
      roll(end, SEAT, 1),
    ], timing),
  ];
}

function pocketAngle(wheel, pocket) {
  return Math.max(0, wheel.findIndex((p) => p.pocket === pocket)) * 360 / wheel.length;
}
