import { h } from './dom.js';
import { asset, assetStage } from '../assets/assets.js';

// Eye centers in the original 256px artwork, lid color and seconds between blinks.
const faces = {
  'portrait.regular': [98, 73, 123, 72, '#e9a17b', 4.7],
  'portrait.frankie': [98, 85, 127, 85, '#c48767', 3.8],
  'portrait.gaetano': [99, 71, 126, 70, '#de9469', 6.1],
  'portrait.sal': [93, 80, 121, 78, '#ce8865', 5.3],
};

function lid(x, y, width) {
  return `<g transform="translate(${x} ${y}) scale(${width} 1)">
    <path d="M-1 0 Q0 -9 1 0 Q0 8 -1 0" fill="currentColor"/>
    <path d="M-1 0 Q0 3 1 0 Q0 7 -1 0" fill="#42221e"/>
  </g>`;
}

const radio = `<g class="radio-call">
  <circle cx="48" cy="144" r="3.5" fill="#ff5033"/>
  <circle cx="48" cy="144" r="1.6" fill="#ffedab"/>
  <path class="radio-mouth" fill="#441d19" d="M99 112 Q108 107 119 111 Q109 121 99 112"/>
</g>`;

// Small reflections on props in the original 256px portraits.
const glints = {
  carmine: [195, 207], croupier: [81, 81], dealer: [71, 217], exdealer: [110, 186],
  fortune_teller: [202, 125], lounge_singer: [199, 119], mechanic: [69, 169],
  nonna: [188, 163], old_lady: [102, 112], stan: [69, 177],
  valentina: [138, 36], whale: [186, 216],
};

// Local coordinates in the two 4x4 art sheets. Each effect follows a prop
// at Renovations and the transformed character's eyes at Hell Itself.
const sparks = {
  carmine: ['#ff8536', [63, 243], [119, 94, 158, 84]],
  croupier: ['#adff45', [172, 296], [180, 89, 209, 104]],
  dealer: ['#fa60ff', null, [172, 102, 210, 110]],
  exdealer: ['#66ffff', [92, 168, 256, 155], [128, 105, 166, 95]],
  fortune_teller: ['#ff57dd', [131, 50], [116, 81, 162, 66, 132, 45]],
  frankie: ['#64e8ff', [202, 90], [106, 78, 146, 60]],
  gaetano: ['#ffb321', [121, 87, 157, 86], [118, 95, 157, 90]],
  lounge_singer: ['#91eaff', [260, 133], [125, 71, 157, 60]],
  mechanic: ['#ff8c17', [62, 104], [149, 50]],
  nonna: ['#c0ff29', [229, 210], [149, 98, 187, 106]],
  old_lady: ['#fff249', [79, 156, 110, 144], [112, 106, 153, 86, 65, 165, 80, 164]],
  regular: ['#ff8021', [162, 183], [144, 72]],
  sal: ['#ff351e', [49, 62], [103, 96, 151, 85]],
  stan: ['#9dff00', [81, 207], [115, 73, 152, 60]],
  valentina: ['#ff183d', [147, 42], [175, 102, 214, 115]],
  whale: ['#ffc129', [204, 249], [137, 49, 181, 47]],
};

// Anchors on the artwork for particles that rise from the character's props.
// Each entry gives the origin, horizontal drift and rise, in sheet-cell units.
const trails = {
  carmine: [[64, 244, -28, 110], [230, 78, 42, 70]],
  dealer: [null, [90, 254, -22, 88]],
  mechanic: [[76, 118, -33, 94], [85, 102, -38, 60]],
  regular: [[158, 187, 56, 103], [111, 184, -35, 65]],
  stan: [[80, 179, -15, 110], [67, 150, -24, 108]],
  nonna: [[240, 213, 33, 122], [225, 201, 40, 103]],
  lounge_singer: [[251, 117, 17, 100], [250, 147, 16, 112]],
  exdealer: [[218, 180, 37, 94], [52, 184, -27, 92]],
  fortune_teller: [[46, 175, -18, 80], [258, 130, 27, 93]],
  frankie: [[192, 113, 0, -63], [137, 124, 10, -50]],
};

function accents(name, max) {
  const pieces = [];
  const trail = trails[name]?.[max ? 1 : 0];
  if (trail) {
    const [x, y, dx, dy] = trail;
    for (let i = 0; i < 3; i++) {
      const color = name === 'frankie' ? '#220913' : 'currentColor';
      const style = `--dx:${dx + (i - 1) * 11}px;--dy:${-dy}px;animation-delay:-${i * .87}s`;
      pieces.push(`<circle class="portrait-mote" style="${style}" cx="${x + i * 6}" cy="${y}"
        r="${name === 'stan' ? 5 : 3}" fill="${name === 'stan' ? 'none' : color}" stroke="${color}" stroke-width="2"/>`);
    }
  }
  if (name === 'sal') {
    pieces.push(`<path class="radio-arc" fill="none" stroke="#ffe6b2" stroke-width="3"
      d="${max ? 'M14 98l30 -21 -5 16 25 -8 -12 21 21 -3' : 'M34 91l13 -29 -16 -15 24 -9 -11 -13 19 -19'}"/>`);
  }
  if (name === 'old_lady') {
    // The doll blinks independently of its owner.
    const eyes = max ? [[65, 165], [80, 163]] : [[80, 156], [110, 145]];
    for (const [x, y] of eyes) {
      pieces.push(`<ellipse class="doll-lid" cx="${x}" cy="${y}" rx="${max ? 6 : 11}"
        ry="${max ? 6 : 8}" fill="#801114" transform="rotate(-18 ${x} ${y})"/>`);
    }
  }
  if (name === 'croupier') {
    pieces.push(max
      ? '<path class="forked-tongue" d="M195 132q15 0 22 10t20 4l9 -4m-9 4 9 6" stroke="#ff4a42" fill="none" stroke-width="3"/>'
      : '<ellipse class="watching-eye" cx="172" cy="295" rx="6" ry="10" fill="#2c0c00"/>');
  }
  if (name === 'whale' || name === 'valentina' || name === 'gaetano') {
    const point = {
      whale: max ? [169, 289] : [238, 259],
      valentina: max ? [153, 30] : [150, 35],
      gaetano: max ? [142, 244] : [144, 240],
    }[name];
    pieces.push(glint(...point));
  }
  return pieces.join('');
}

function glint(x, y) {
  return `<g transform="translate(${x} ${y})"><path class="portrait-glint"
    d="M0 -17L3 -3 14 0 3 3 0 17 -3 3 -14 0 -3 -3Z" fill="white"/></g>`;
}

function reflection(id, stage) {
  const name = id.slice('portrait.'.length);
  const spec = sparks[name];
  if (!spec) return null;
  const max = stage >= 5;
  const coords = stage ? spec[max ? 2 : 1] : glints[name];
  if (!coords) return null;
  const [color] = spec;
  const lights = [];
  for (let i = 0; i < coords.length; i += 2) {
    const x = coords[i];
    const y = coords[i + 1];
    lights.push(stage
      ? `<circle cx="${x}" cy="${y}" r="${max ? 7 : 14}" fill="currentColor"/>`
      : glint(x, y));
  }
  const effects = stage
    ? `<g class="portrait-glow">${lights.join('')}</g>${accents(name, max)}`
    : lights.join('');
  const size = stage ? '2 2 310 310' : '0 0 256 256';
  return h('span', { class: 'expression', 'aria-hidden': 'true',
    style: { color: name === 'valentina' && !max ? '#55ff95' : color,
      '--period': (max ? 2.7 : stage ? 4.2 : 6) + coords[0] % 19 / 10 + 's' },
    html: `<svg viewBox="${size}">${effects}</svg>` });
}

export function portraitImage(id, name, style) {
  const stage = assetStage(id);
  const face = stage === 0 && faces[id];
  const frame = h('span', { class: 'portrait', style },
    h('img', { src: asset(id), alt: name }));
  if (face) {
    const [x, y, x2, y2, color, period] = face;
    frame.append(h('span', { class: 'expression', 'aria-hidden': 'true',
      style: { color, '--blink': period + 's' },
      html: `<svg viewBox="0 0 256 256">
        <g class="eyelids">${lid(x, y, 7)}${lid(x2, y2, 10)}</g>
        ${id === 'portrait.sal' ? radio : ''}
      </svg>` }));
  }
  // The middle dealer only gains ears. Keep the ordinary card glint.
  // The hand-positioned effects are anchored to these specific original images.
  const light = [0, 1, 5].includes(stage)
    ? reflection(id, id === 'portrait.dealer' && stage === 1 ? 0 : stage)
    : null;
  if (light) frame.append(light);
  return frame;
}
