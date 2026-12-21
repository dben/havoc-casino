// Illustrated venue badges and small enamel-style inventory illustrations.
// All geometry and lettering below comes from this catalog, never save data.
import { h } from './dom.js';
import { asset } from '../assets/assets.js';

const gold = '#ffcb54', cream = '#fff5cf', red = '#ee364b', ink = '#211831';
const mint = '#5cedac', sky = '#78dfff', silver = '#ccd9ed', violet = '#cb94ff';
const path = (d, fill = 'none', stroke = ink, width = 1.4) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const disc = (x, y, r, fill, stroke = ink, width = 1.3) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const box = (x, y, w, height, fill, r = 2) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${height}" rx="${r}" fill="${fill}" stroke="${ink}" stroke-width="1.5"/>`;
const text = (label, color = ink, size = 16, x = 16, y = 22) =>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-family="Georgia,serif" font-size="${size}" font-weight="bold">${label}</text>`;
const tilt = (svg, angle) => `<g transform="rotate(${angle} 16 16)">${svg}</g>`;
const gem = (x, y, color) => `<g transform="translate(${x} ${y})">` +
  path('M-9 0L-5 -5H5L9 0 0 10Z', color) + path('M-7 0H7M-3 -4L-4 0 0 8 4 0 2 -4', 'none', cream, 1) + '</g>';
const card = (rank, color = cream, suit = red) => tilt(box(6, 3, 20, 26, color) + text(rank, suit), -12);
const wheel = disc(16,16,14,gold) + disc(16,16,11,ink) +
  Array.from({length: 8}, (_,i) => tilt(path('M16 5V11','none',i ? red : mint,4), i*45)).join('') +
  disc(16,16,4,gold) + disc(24,12,2.5,cream);
const martini = path('M3 7H29L16 20Z', sky) + path('M16 20V28M9 28H23','none',cream,2.5) +
  path('M22 11L28 3','none',gold,2) + disc(21,12,3,mint);
const stars = path('M16 2L20 11 30 12 22 19 25 29 16 24 7 29 10 19 2 12 12 11Z',gold);
const slot = box(2,7,26,21,red,4) + box(4,10,22,13,cream) + text('777',red,11,15,20) +
  path('M28 19V6','none',silver,2) + disc(28,5,3,gold);
const bills = tilt(box(2,7,28,18,mint) + box(5,10,22,12,'#289757') + disc(16,16,7,cream) + text('$',ink,14,16,21), -14);

export function venueArt(n) {
  const name = ['table', 'highroller'].includes(n.type) ? n.game : n.type === 'offer' ? 'booth' : n.type;
  const image = (id, x, y, size) => `<image href="${asset('venue.' + id)}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
  return image(name, 1, 1, 30) + (n.type === 'highroller' ? image('star', 19, 19, 13) : '');
}

export function venueBadge(n) {
  return h('span', { class: 'venue-badge', 'aria-hidden': 'true',
    html: `<svg viewBox="0 0 32 32">${venueArt(n)}</svg>` });
}

const copper = '#f59a56';
const coin = (color, mark) => disc(16,16,13,color) + disc(16,16,10,'none','#fff9') + text(mark);
const ring = (color, stone) => disc(16,19,9,'none',color,4) + gem(16,8,stone);
const watch = (color) => box(10,1,12,30,color) + disc(16,16,11,color) + disc(16,16,8,cream) + path('M16 10V16L21 19','none',ink,2);
const fire = path('M16 2Q28 12 25 14L29 12Q32 29 16 30Q1 29 5 12L10 16Q8 10 16 2',red) +
  path('M16 13Q29 27 16 29Q5 26 16 13',gold,'none');
const eye = path('M2 16Q16 -3 30 16Q16 35 2 16',cream) + disc(16,16,7,sky) + disc(16,16,3,ink) + disc(18,14,1.5,cream,'none');
const glove = (color) => path('M10 29L3 17Q2 12 6 13L10 17V6Q12 2 14 6V14 4Q16 0 18 4V13 5Q22 2 22 7V14 9Q26 6 26 11V20L22 29Z',color);
const fan = tilt(box(5,5,17,23,sky),-18) + tilt(box(11,4,16,24,cream)+text('♦',red,16,19,21),15);
const token = (color, label) => disc(16,16,14,color) +
  '<circle cx="16" cy="16" r="12" fill="none" stroke="white" stroke-width="3" stroke-dasharray="4 5.42"/>' +
  disc(16,16,9,color) + text(label,ink,13,16,21);
const grid = (line) => box(2,4,28,24,ink) + path('M11 5V27M21 5V27M3 12H29M3 20H29','none','#90809a') + path(line,'none',red,4) + path(line,'none',cream,1.5);
const cup = (color) => path('M6 6H26L23 29H9Z',color) + path('M9 11H23M11 14L12 24','none',cream,2);
const glass = (color, garnish) => cup(color) + path('M16 18L24 2','none',cream,2) + disc(9,8,5,garnish);
const bell = path('M4 24Q9 19 8 13Q8 6 16 5Q24 6 24 13Q23 19 28 24Z',gold) + disc(16,27,3,gold) + path('M12 11L11 18','none',cream,3);
const lever = path('M10 26L24 8','none',silver,5) + disc(24,8,6,red) + disc(9,25,6,gold);
const badge = (mark, color) => box(2,6,28,20,color) + path('M3 11H29','none',ink,4) + text(mark,ink,11,16,24);
const clover = path('M14 16Q15 26 23 29','none',mint,3) +
  [[10,10],[21,10],[10,21],[21,21]].map(([x,y]) => disc(x,y,6,mint)).join('') + disc(16,16,3,gold);
const starPin = '<g transform="translate(15 15) scale(.53)">' + stars + '</g>';
const arrow = path('M3 16H26M18 6L28 16 18 26','none',gold,5);
// Craps: a die face, by pips (x, y within a 20-unit face at x0, y0).
const PIPS = { 1: [[10,10]], 2: [[5,5],[15,15]], 3: [[5,5],[10,10],[15,15]], 4: [[5,5],[15,5],[5,15],[15,15]],
  5: [[5,5],[15,5],[10,10],[5,15],[15,15]], 6: [[5,4],[15,4],[5,10],[15,10],[5,16],[15,16]] };
const die = (n, x0 = 6, y0 = 6, fill = cream, pip = ink, size = 20) => box(x0, y0, size, size, fill, 4) +
  PIPS[n].map(([x, y]) => disc(x0 + x * size / 20, y0 + y * size / 20, size / 11, pip, 'none')).join('');
const smallDie = (n, x0, y0, fill = cream, pip = ink) => die(n, x0, y0, fill, pip, 13);

export const itemArt = {
  rabbits_foot: tilt(disc(16,6,4,'none',gold,2)+path('M10 10H22L25 22Q24 30 16 29Q6 29 7 20Z',cream)+box(9,8,14,5,gold)+path('M13 24V29M18 23V29'),24),
  lucky_penny: coin(copper,'1'),
  pinky_ring: ring(gold,red),
  troll_doll: path('M8 18L2 5 11 9 15 1 19 10 29 3 23 20Z',mint)+disc(16,21,9,copper)+path('M12 19v3M20 19v3M13 25h6','none',ink,2),
  cufflinks: path('M8 23L24 9','none',gold,5)+disc(9,22,7,silver)+disc(23,9,7,gold),
  comp_card: tilt(badge('VIP',sky),-12),
  four_leaf: clover,
  whale_watch: watch(gold),
  cool_head: path('M16 2V30M4 9L28 23M4 23L28 9M10 5L16 10 22 5M10 27L16 22 22 27','none',sky,3),
  loaded_dice: tilt(box(5,5,22,22,red)+[[10,10],[22,10],[16,16],[10,22],[22,22]].map(([x,y])=>disc(x,y,2,cream,'none')).join(''),18),
  silver_dollar: coin(silver,'$'),
  velvet_glove: glove(violet),
  cheap_cigar: tilt(box(2,14,28,9,copper)+box(4,14,7,9,gold)+box(25,14,5,9,red)+path('M27 13Q18 8 26 3','none',silver,2),-23),
  rosary: path('M5 3Q6 22 16 18Q26 22 27 3','none',cream,3)+path('M16 16V30M10 22H22','none',gold,4),
  matchbook: box(6,3,20,26,cream)+path('M11 7V21M16 7V21M21 7V21','none',red,3)+box(5,16,22,13,red),
  two_dollar_watch: watch(silver)+text('2',ink,12,14,21),
  hot_hand: fire+tilt('<g transform="translate(6 8) scale(.74)">'+glove(gold)+'</g>',-20),
  comeback_kid: disc(16,16,12,'none',mint,3)+tilt(arrow,-45),
  // Icarus's charm: two feathered wings, one dripping wax.
  wax_wings: path('M15 12Q8 2 2 6Q3 15 10 18Q12 19 15 16Z',cream)+path('M17 12Q24 2 30 6Q29 15 22 18Q20 19 17 16Z',cream)+
    path('M5 8L11 15M8 6L13 14M27 8L21 15M24 6L19 14','none',gold,1.2)+disc(16,15,2.4,gold)+path('M23 18V24','none',gold,2)+disc(23,26,2,gold,'none'),
  mirror_shades: path('M2 11H30L28 20Q22 28 17 17H15Q10 28 4 20Z',sky)+path('M7 18L11 13M20 18L24 13','none',cream,2),
  big_score: bills+starPin,
  sals_pen: tilt(path('M13 3H20V24L16 30 13 24Z',gold)+box(12,4,9,12,sky),35),
  pit_pass: path('M8 2L16 14 24 2','none',red,3)+box(6,11,20,18,cream)+text('P',ink,15,16,25),
  comp_king: badge('VIP',gold)+starPin,
  diamond_cufflinks: gem(10,19,sky)+gem(22,9,cream),
  black_pearl: disc(16,16,12,'#473363',silver,2)+disc(12,11,4,cream,'none'),
  countess_ring: ring(silver,mint),
  // Carmine's desk: the ledger, a set of knuckles, a cigar he never lights.
  carmines_ledger: box(5,4,22,25,'#5b2a2a',2)+box(8,7,16,19,cream,1)+path('M11 12H21M11 16H21M11 20H18','none',ink,1.2)+path('M5 8H3M5 14H3M5 20H3','none',gold,2),
  brass_knuckles: box(3,10,26,9,gold,4)+[7,13,19,25].map((x) => disc(x,14,2.6,ink,'none')).join('')+path('M6 19Q16 30 26 19','none',gold,3),
  carmines_cigar: tilt(box(3,13,26,7,'#6b3d22',3)+box(20,13,4,7,red,0)+text('C',gold,6,22,18.5)+path('M3 16H1','none',silver,2),-12),
  stans_medal: path('M5 2H27L20 19H12Z',red)+disc(16,20,10,gold)+text('S',ink,14,16,25),
  house_key: tilt(path('M16 11V30M16 27H24M16 22H21','none',gold,4)+disc(16,9,6,'none',gold,4),-43),

  lazy_dealer: card('Z',sky,ink),
  dealers_friend: fan+starPin,
  natural_talent: card('21',cream,ink),
  splitsville: card('8')+tilt(card('8',silver,ink),40),
  five_card_charlie: card('5')+starPin,
  gilded_ace: card('A',gold),
  silver_ten: card('10',silver,ink),
  lucky_seven: card('7')+starPin,
  peek: eye,
  burn: card('♦')+fire,
  strategy_card: box(4,3,24,26,cream)+path('M6 10H26M6 16H26M6 22H26M12 5V28M20 5V28','none','#27866c',2),
  count_book: box(6,3,21,26,violet)+path('M9 4V28','none',ink,2)+text('+3',cream,11,18,15)+path('M12 20V26M15 20V26M18 20V26M21 20V26M11 25L23 21','none',cream,1.5),
  card_mechanic: fan,
  // Three Card Poker: a pair, a flush pin, a thin deck, a low bar, a crown.
  fat_pairs: card('9')+tilt(card('9',gold,ink),24),
  flush_pin: disc(16,16,12,gold)+text('♥',red,16,16,22),
  stripped_deck: box(7,5,18,24,cream)+box(10,3,18,24,cream)+text('2',ink,11,19,15)+path('M11 24L27 6','none',red,2.5),
  low_bar: path('M3 22H29','none',gold,4)+card('J',cream,ink),
  triple_crown: path('M4 10L10 16 16 6 22 16 28 10 25 24H7Z',gold)+text('3',ink,9,16,22),
  surrender_flag: path('M6 3V30','none',gold,3)+path('M7 5Q12 1 19 5T30 5L28 19Q23 23 16 19T7 19Z',cream),
  soft_touch: glove(cream),
  iron_queen: card('Q',silver,ink),
  golden_king: card('K',gold,ink),
  devils_ace: card('A',ink,red)+fire,
  stans_seven: card('7',mint,ink)+starPin,
  marked_queen: card('Q',cream,red)+eye,
  black_queen: card('Q',ink,cream),
  la_matta_nera: card('★',ink,gold),

  magnet: tilt(path('M7 4V17a9 9 0 0 0 18 0V4','none',red,7)+path('M7 3V10M25 3V10','none',cream,7),27),
  gold_leaf: path('M6 26Q0 6 28 3Q30 28 6 26',gold)+path('M3 30L24 8M13 19V10M13 19H22'),
  lucky_charm_pocket: wheel+starPin,
  hot_sector: wheel+'<g transform="translate(12 11) scale(.65)">'+fire+'</g>',
  red_dress: path('M10 3L16 9 22 3 20 14 29 27Q16 32 3 27L12 14Z',red)+path('M12 14H20','none',gold,2),
  neighbors: wheel+path('M4 8L13 4 21 5 28 11','none',mint,4),
  zero_tolerance: token(mint,'00'),
  the_physicist: [0,60,120].map(a=>tilt('<ellipse cx="16" cy="16" rx="14" ry="6" stroke="#94eaff" stroke-width="1.6" fill="none"/>',a)).join('')+disc(16,16,4,gold),
  rubber_chip: token(violet,'R'),
  golden_chip: token(gold,'$'),
  lucky_17: token(red,'17'),
  single_zero: token(mint,'0'),
  deja_vu: wheel+path('M3 11L12 10 7 2Z',cream),
  copper_pocket: token(copper,'¢'),
  silver_chip: token(silver,'S'),

  nudge: tilt(arrow,-90),
  hold: path('M9 14V10a7 7 0 1 1 14 0V14','none',silver,4)+box(5,12,22,17,gold)+disc(16,20,3,ink),
  v_line: grid('M4 7L16 24 28 7'),
  wild_card: card('W',violet,ink),
  cherry_picker: path('M8 22L18 5 24 23','none',mint,3)+disc(9,22,7,red)+disc(23,22,7,red)+path('M18 5Q26 1 30 9Z',mint),
  top_shelf: grid('M4 8H28'),
  hot_streak: fire+text('7',ink,14,16,26),
  tenth_pull: lever+disc(12,13,10,cream)+text('10',ink,13,12,18),
  full_house: path('M2 15L16 3 30 15H26V29H6V15Z',red)+box(13,17,7,12,cream),
  coin_cup: cup(sky)+disc(10,9,6,gold)+disc(20,7,6,gold),
  lever_arm: lever,
  loose_machine: slot+disc(22,23,7,gold)+text('$',ink,11,22,27),
  zigzag_line: grid('M4 23L12 7 20 23 28 7'),
  bell_ringer: bell,
  one_armed_bandit: slot+path('M3 11L28 13 26 21 4 19Z',ink)+path('M7 14L13 16M19 16H24','none',cream,2),

  espresso: disc(24,17,6,'none',cream,3)+box(3,10,19,15,cream,5)+path('M3 27H27M11 8Q6 5 12 2M17 8Q12 5 18 2','none',silver,2),
  club_soda: cup(sky)+disc(15,14,3,cream)+disc(19,4,2,cream),
  martini,
  whiskey_sour: glass(copper,gold),
  champagne: path('M9 3H23L21 17Q16 23 11 17Z',gold)+path('M16 19V29M10 29H22','none',cream,2)+disc(15,8,2,cream),
  long_island: glass(gold,mint),
  bloody_mary: glass(red,mint),
  // Flameout's drink: a tumbler of grey ash with one ember still going.
  ashes: path('M7 9H25L23 28H9Z','#8a8496',cream)+path('M8 15Q16 12 24 15','none',ink,1.2)+disc(13,22,1.8,'#5b5566','none')+
    disc(19,20,2.6,red,'none')+disc(19,20,1.2,gold,'none')+path('M15 7Q13 4 16 2M20 7Q18 4 21 2','none',silver,1.4),

  // Gaetano's builds: one starter and one partner per direction.
  // Losses charge a win: brass knuckles sparking, and the comedy mask that laughs last.
  grudge: path('M3 14H29L26 24Q16 30 6 24Z',gold)+path('M9 20H23','none',red,2)+
    [7,13,19,25].map((x)=>disc(x,11,4.5,gold)+disc(x,11,1.8,ink,'none')).join('')+
    path('M27 1L24 5H28L25 9','none',red,2),
  last_laugh: path('M2 7L6 9M30 7L26 9','none',violet,2.5)+path('M5 5Q16 0 27 5Q29 20 16 30Q3 20 5 5Z',cream)+
    path('M8 12Q11 8 14 12M18 12Q21 8 24 12','none',ink,2)+path('M8 17Q16 27 24 17Z',red)+path('M11 18H21','none',cream,1.5),
  // Card sharp: a nicked deck with a gold tell, and a crystal ball that sees the hole card.
  marked_deck: tilt(box(4,6,18,24,violet),-14)+box(10,3,18,24,red)+
    path('M13 7L25 23M25 7L13 23M19 6V25','none',cream,1)+path('M23 1L28 6','none',ink,2.5)+disc(24,7,2.6,gold,ink,1),
  cold_read: box(5,26,22,4,copper)+path('M9 26L11 22H21L23 26Z',gold)+disc(16,13,11,sky)+
    tilt(box(14,8,7,10,cream,1),12)+disc(11,8,2.5,cream,'none')+path('M4 3L6 5M28 3L26 5','none',gold,1.5),
  // Mechanic: a crate of spare parts, and a spinning flywheel.
  parts_bin: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="#ccd9ed" stroke-width="3" stroke-dasharray="2.4 1.8"/>'+
    disc(11,11,4,silver)+disc(11,11,1.6,ink,'none')+path('M20 3L24 13','none',silver,3)+path('M18 2H23','none',gold,3)+
    box(3,14,26,15,copper)+path('M3 21H29M11 14V29M21 14V29','none',ink,1.2),
  flywheel: disc(16,16,12,silver)+disc(16,16,8,ink)+
    [0,60,120].map((a)=>tilt(path('M16 8V24','none',silver,2.5),a)).join('')+disc(16,16,3.5,gold)+
    path('M2 11Q3 3 11 2','none',mint,2.5)+path('M8 1L11 2 9 5','none',mint,2)+
    path('M30 21Q29 29 21 30','none',mint,2.5)+path('M24 31L21 30 23 27','none',mint,2),
  // Heat: a walkie-talkie to someone on the inside, and a stained money sack.
  inside_man: path('M12 9V1','none',ink,3)+box(8,8,15,22,'#47304f',3)+box(11,11,9,5,mint,1)+
    box(11,19,9,8,silver,1)+path('M11 21.5H20M11 24.5H20','none',ink,1)+path('M25 4Q28 7 25 10M27 1Q32 7 27 13','none',gold,1.6),
  dirty_money: path('M10 10L7 3 12 5 16 1 20 5 25 3 22 10Z','#8a6a3c')+
    path('M10 10Q2 17 5 25Q8 30 16 30Q24 30 27 25Q30 17 22 10Z','#8a6a3c')+box(9,8,14,3,gold,1)+
    text('$',cream,13,16,25)+disc(8,21,2.4,'#3e2c1c','none')+disc(23,16,1.8,'#3e2c1c','none')+disc(21,27,1.5,'#3e2c1c','none')+
    path('M28 4Q30 6 28 8Q26 10 28 12','none',mint,1.4),
  // Debt: a shark circling a coin, and a credit card with a climbing line.
  loan_shark: disc(26,11,3.6,gold)+path('M5 22Q13 18 14 3Q21 12 26 22Z',silver)+path('M14 4Q17 13 12 21','none','#8aa0bd',1.5)+
    path('M1 23Q5 19 9 23T17 23T25 23T33 23','none',sky,3)+path('M1 29Q5 25 9 29T17 29T25 29T33 29','none',sky,2),
  credit_line: tilt(box(2,7,28,19,sky,3)+box(2,10,28,4,ink,0)+box(5,17,6,5,gold,1)+
    path('M13 23L17 19 20 21 26 15','none',red,2.2)+path('M23 15H26V18','none',red,2),-10),
  // High roller: an overstuffed wallet, and a chip stack shoved forward.
  big_spender: tilt(box(6,3,20,11,'#289757')+text('$',cream,9,16,11),-14)+tilt(box(8,2,20,11,mint)+text('$',ink,9,19,10),8)+
    box(3,11,26,18,violet,3)+path('M3 16H29','none',ink,1.5)+box(21,17,8,6,'#8d5cc4',2)+disc(25,20,2,gold),
  all_in: [[24,red],[19,gold],[14,violet],[9,mint],[4,red]].map(([y,c])=>box(2,y,20,5,c,2.5)+
    path(`M5 ${y+2.5}H7M11 ${y+2.5}H13M17 ${y+2.5}H19`,'none',cream,1.6)).join('')+
    path('M23 16H30M26 12L30 16 26 20','none',gold,3),
  // Over the night: a folded map with a pin, a growing snowball, a stuffed suitcase, a mask, an ice swan.
  souvenir_map: path('M3 7L12 4 21 8 29 5V25L21 28 12 24 3 27Z',cream)+path('M12 4V24M21 8V28','none',ink,1.2)+
    path('M6 20Q11 12 17 18','none',red,2)+path('M24 21Q18 14 20 11A4.5 4.5 0 0 1 28 11Q30 14 24 21Z',red)+disc(24,12.5,1.6,cream,'none'),
  snowball: disc(7,8,3.5,cream)+disc(19,19,11,cream)+path('M12 12Q17 9 23 12M11 22Q13 27 18 27','none',sky,2.2)+
    path('M1 14Q5 17 7 23','none',silver,2)+path('M9 11L11 13','none',silver,2),
  carry_on: path('M12 8V3H20V8','none',ink,2.5)+box(3,8,26,20,copper,3)+box(8,8,3,20,gold,0)+box(21,8,3,20,gold,0)+
    smallDie(3,10,13,cream,red),
  understudy: path('M3 6Q10 9 17 6Q18 20 10 23Q2 20 3 6Z',cream)+path('M6 12H8M12 12H14M7 17Q10 19 13 17','none',ink,1.5)+
    path('M15 11Q22 14 29 11Q30 25 22 28Q14 25 15 11Z',violet)+path('M18 17H20M24 17H26M19 23Q22 20 25 23','none',ink,1.5),
  ice_swan: path('M7 24Q3 14 11 15Q15 16 13 10Q11 4 17 4Q23 5 20 12Q18 17 27 13Q30 24 20 25Z',sky)+path('M11 6L7 8 12 9Z',gold)+
    path('M17 20Q22 21 25 17','none',cream,2)+path('M2 29Q9 26 16 29T30 29','none',silver,2.5)+disc(16,7,1,ink,'none'),
  // Craps: dice with a twist each.
  shaved_die: tilt(die(6, 6, 6, cream, red), -10) + path('M24 4L29 9','none',silver,3) + path('M22 6L27 11','none',silver,1.2),
  matched_pair: smallDie(3, 2, 10, cream, red) + smallDie(3, 17, 5, cream, red) + path('M9 26Q16 31 23 20','none',gold,2),
  dice_control: smallDie(4, 9, 3) + path('M6 22Q10 15 16 18L26 19Q29 22 25 24L14 27Q7 28 6 22','#e8b48a') + path('M16 18V14','none',ink,1.5),
  sticky_die: tilt(die(5, 7, 5, sky), 8) + path('M8 26Q10 31 13 26Q16 31 19 26Q22 31 25 26','none',mint,2.5),
  golden_pip: die(6, 6, 6, ink, gold) + disc(26,6,4,gold) + path('M26 1V11M21 6H31','none',cream,1),
  boxcars: smallDie(6, 2, 9, red, cream) + smallDie(6, 17, 9, red, cream) + path('M2 26H30','none',silver,2.5) + disc(8,28,2.5,ink) + disc(24,28,2.5,ink),
  snake_charmer: smallDie(1, 3, 3, cream, red) + smallDie(1, 16, 3, cream, red) + path('M3 25Q8 19 13 25T23 25T29 21','none',mint,3.5) + disc(29,21,2,mint,ink,1),
  yo_eleven: smallDie(5, 2, 8) + smallDie(6, 17, 8) + text('11',gold,10,16,30),
  big_six_eight: box(2,5,13,22,mint) + text('6',ink,15,8.5,22) + box(17,5,13,22,mint) + text('8',ink,15,23.5,22),
  hard_times: smallDie(3, 2, 4, cream, red) + smallDie(3, 17, 4, cream, red) + path('M4 24H28','none',copper,5) + path('M7 29L25 19','none',ink,1.5),
  full_odds: [[24,gold],[19,gold],[14,gold],[9,gold],[4,gold]].map(([y,c])=>box(4,y,15,5,c,2.5)).join('') + text('×5',cream,10,25,20),
  hot_shooter: fire + smallDie(4, 10, 14, cream, red),
  shooters_cut: smallDie(2, 3, 3) + tilt(box(12,13,18,11,mint)+text('$',ink,9,21,22),-12),
  wrong_way: smallDie(1, 3, 13, ink, cream) + path('M28 10H12M18 4L11 10 18 16','none',red,3.5),
  cold_dice: die(1, 6, 6, sky, ink) + path('M5 4L9 8M27 4L23 8M5 28L9 24M27 28L23 24','none',cream,2),
  // Infernal items (stage 3): each has a flame on it.
  sulfur_match: path('M8 28L22 10','none','#d9b26a',3) + disc(23,9,4,red) + path('M23 1Q29 6 25 9Q21 6 23 1',gold),
  number_of_the_beast: wheel + disc(16,16,6,red) + text('6',cream,9,16,19.5),
  brimstone_reel: slot + path('M4 30Q8 24 12 30Q16 24 20 30Q24 24 28 30',red),
  devils_third: card('3') + path('M7 4L10 9M25 4L22 9','none',red,3),
  hellfire_dice: smallDie(2, 3, 14, red, cream) + smallDie(2, 16, 14, red, cream) + path('M8 12Q10 2 16 8Q22 2 24 12',gold),
  // Made items (stage 2): Gaetano's own collection, black and red.
  family_ring: ring(gold, red) + path('M9 29H23','none',red,2),
  blood_marker: box(5,4,22,24,cream) + path('M8 10H24M8 15H24M8 20H18','none',ink,1.3) + disc(22,23,4,red) + path('M22 27Q22 31 20 31','none',red,2),
  handshake: path('M2 18L9 12L16 15L23 12L30 18L23 24H9Z','#e8b48a') + path('M16 15V22M9 12V20M23 12V20','none',ink,1.2) + gem(16,6,red),
  signed_contract: box(6,2,20,28,cream) + path('M9 8H23M9 12H23M9 16H20','none',ink,1.2) + path('M9 25Q13 19 16 25T23 23','none',red,2),
};

export function itemIcon(id, color, size = 20) {
  const art = itemArt[id] ?? stars;
  return h('span', { class: 'item-icon', 'aria-hidden': 'true',
    style: { width: size + 'px', height: size + 'px', borderColor: color ?? sky },
    html: `<svg viewBox="0 0 32 32">${art}</svg>` });
}
