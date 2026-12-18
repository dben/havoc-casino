import { asset } from '../assets/assets.js';

const COURT = { J: 'jack', Q: 'queen', K: 'king', F: 'jack', C: 'cavallo', R: 'king' };
const METALS = {
  gold: { stops: ['#fff8c2', '#deb353', '#8d4f12', '#f6d97e', '#ad6519'], edge: '#74430f', paper: '#faf0d5' },
  silver: { stops: ['#f8fcff', '#bbc8d5', '#58677c', '#eff8ff', '#8494a9'], edge: '#48566d', paper: '#eef2f6' },
  iron: { stops: ['#d7dcdb', '#78807f', '#383d41', '#abb2b0', '#50565b'], edge: '#3d4146', paper: '#e0dfd8' },
};
let nextCardArtId = 0;

/** A common card surface for the French deck and its Italian twins. */
export function cardSurface(item, { paper = '#fff', metal = item?.twin?.metal, ink = '#17202a' } = {}) {
  if (item?.id === 'devils_ace') {
    return {
      ink: '#ffda88', accent: '#ffae50', finish: 'devil',
      frame: `<rect x=".5" y=".5" width="63" height="89" rx="5" fill="#09080c" stroke="#843e24"/>
        <rect x="3.5" y="3.5" width="57" height="83" rx="3" fill="none" stroke="#49261d"/>
        <g fill="none" stroke="#b96736" stroke-width=".8" stroke-linecap="round">
          <path d="M41 6H55Q58 6 58 9V12 M48 6Q53 8 53 11 M23 84H9Q6 84 6 81V78 M16 84Q11 82 11 79"/>
        </g>`,
    };
  }
  if (item?.id === 'marked_queen') {
    return {
      ink: '#9b2632', accent: '#966030', finish: 'marked',
      frame: `<path d="M5 1H48L63 16V84Q63 89 58 89H6Q1 89 1 84V6Q1 1 5 1Z" fill="#f8ebce" stroke="#856541"/>
        <path d="M4 34V84Q4 86 7 86H57Q60 86 60 83V23M19 4H43" fill="none" stroke="#c4a677"/>
        <path d="M48 1L63 16L46 18Z" fill="#9d744b" opacity=".53"/>
        <path d="M48 1L63 16Q56 13 48 15Q51 8 48 1Z" fill="#fff8e6" stroke="#b39469" stroke-width=".65"/>
        <path d="M49 14Q56 12 62 16" fill="none" stroke="#d6bb8b" stroke-width=".75"/>`,
    };
  }
  if (Object.hasOwn(METALS, metal)) {
    const { stops, edge, paper } = METALS[metal];
    const id = `card-foil-${nextCardArtId++}`;
    const accent = `url(#${id})`;
    return {
      ink, accent, finish: metal,
      frame: `<defs><linearGradient id="${id}" x1="12%" y1="0%" x2="86%" y2="100%">
          ${stops.map((color, i) => `<stop offset="${[0, .29, .46, .65, 1][i]}" stop-color="${color}"/>`).join('')}
        </linearGradient></defs>
        <rect x=".5" y=".5" width="63" height="89" rx="5" fill="${accent}" stroke="${edge}"/>
        <rect x="4.5" y="4.5" width="55" height="81" rx="2.5" fill="${paper}" stroke="${edge}"/>
        <rect x="5.8" y="5.8" width="52.4" height="78.4" rx="1.5" fill="none" stroke="${accent}" stroke-width=".8"/>
        <path d="M3 33V6Q3 3 6 3H26 M39 87H58Q61 87 61 84V65" fill="none" stroke="${stops[0]}" stroke-opacity=".82" stroke-width=".85"/>`,
    };
  }
  if (item?.rarity === 'legendary') {
    const kind = item.id === 'stans_seven';
    return {
      ink: kind ? '#31534a' : '#ffe195', accent: kind ? '#997534' : '#e9b552', finish: kind ? 'stan' : 'legend',
      frame: `<rect x="1" y="1" width="62" height="88" rx="5" fill="${kind ? '#edf0d8' : '#17121e'}" stroke="#b6873f" stroke-width="2"/>
        <rect x="4" y="4" width="56" height="82" rx="3" fill="none" stroke="${kind ? '#ac955a' : '#79533a'}"/>`,
    };
  }
  return {
    ink, accent: '#9b7c46', finish: '',
    frame: `<rect x=".5" y=".5" width="63" height="89" rx="5" fill="${paper}" stroke="#393434"/>`,
  };
}

/** Two aligned flame poses keep the suit silhouette readable while the flames move. */
export function devilsAceEmblem(shape) {
  const sword = shape === 'sword';
  const sprite = sword ? 'card.devilsAceSword' : 'card.devilsAceSpade';
  const bounds = sword ? 'x="18" y="11" width="28" height="68"' : 'x="7" y="13" width="50" height="64"';
  return `<g class="ace-fire">
    <image class="ace-flame" ${bounds} href="${asset(sprite + '1')}"/>
    <image class="ace-flame ace-flame-alt" ${bounds} opacity="0" href="${asset(sprite + '2')}"/>
    <g class="ace-embers" fill="#ffc070"><circle cx="21" cy="37" r=".6"/><circle cx="40" cy="24" r=".65"/><circle cx="46" cy="48" r=".52"/></g>
  </g>`;
}

/** The illustrated panel leaves the left index visible when the cards overlap. */
export function courtPortrait(rank, finish, { y = 19, height = 52 } = {}) {
  const subject = COURT[rank];
  if (!subject) return '';
  const inverted = finish === 'legend';
  return `<rect x="14" y="${y}" width="36" height="${height}" rx="2" fill="${inverted ? '#09090b' : '#faf0dc'}" stroke="${inverted ? '#9b8054' : '#8e7548'}" stroke-width=".65"/>
    <image class="court-portrait ${finish}" x="15" y="${y + 1}" width="34" height="${height - 2}"
      preserveAspectRatio="xMidYMid slice" href="${asset('card.' + subject)}"/>`;
}
