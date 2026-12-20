import { describe as group, it, expect } from 'vitest';
import { splitTerms, TERMS } from '../src/ui/terms.js';
import { LINES, say, pickFrom } from '../src/content/lines.js';
import { offers } from '../src/content/offers.js';
import { ITEMS } from '../src/content/items/index.js';
import { drinks } from '../src/content/drinks.js';

const keys = (text) => splitTerms(text).filter((p) => p.key).map((p) => [p.key, p.text]);

group('game terms in descriptions', () => {
  it('finds each term with its amount', () => {
    expect(keys('Winning hands holding it get +0.5 Mult.')).toEqual([['mult', '+0.5 Mult']]);
    expect(keys('Straight-up wins get ×3 Mult.')).toEqual([['mult', '×3 Mult']]);
    expect(keys('Cheat: +1 Heat each time.')).toEqual([['cheat', 'Cheat'], ['heat', '+1 Heat']]);
    expect(keys('Nothing happens. Heat −5.')).toEqual([['heat', 'Heat −5']]);
    expect(keys('They\'re watching you. Heat 38. At 50 Heat or more.')).toEqual([['heat', 'Heat 38'], ['heat', '50 Heat']]);
    expect(keys('3 random Shoe Cards.')).toEqual([['shoe', 'Shoe Cards']]);
    expect(keys('Throw away the top card of the shoe.')).toEqual([['shoe', 'shoe']]);
    expect(keys('A Chip, 2 per session.')).toEqual([['chip', 'Chip']]);
    expect(keys('+2 Nudges per session.')).toEqual([['nudge', 'Nudges']]);
    expect(keys('Marker +$600. Repay your markers.')).toEqual([['marker', 'Marker'], ['marker', 'markers']]);
    expect(keys('Markers take 25% vig. Vig starts with Act 2.')).toEqual([['marker', 'Markers'], ['vig', '25% vig'], ['vig', 'Vig']]);
  });

  it('leaves ordinary words alone', () => {
    expect(keys('She tips you a chip. The heat is on. Hold the door.')).toEqual([['hold', 'Hold']]);
    expect(keys('Blackjacks pay 2:1.')).toEqual([]);
  });

  it('keeps every character of the text', () => {
    for (const it of [...ITEMS, ...drinks]) {
      expect(splitTerms(it.text).map((p) => p.text).join('')).toBe(it.text);
    }
  });

  it('has a title and detail for every term', () => {
    for (const t of Object.values(TERMS)) {
      expect(t.title).toBeTruthy();
      expect(t.lines.length).toBeGreaterThan(0);
    }
  });
});

group('dialogue pools', () => {
  it('gives every situation more than one line', () => {
    // Staged pools nest a speaker inside a stage (stage2.stan.greeting).
    const walk = (node, path) => {
      if (Array.isArray(node)) return expect(node.length, path).toBeGreaterThan(1);
      for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    };
    walk(LINES, '');
    for (const o of offers) expect(o.lines.length, o.id).toBeGreaterThan(1);
  });

  it('picks the same line for the same key', () => {
    expect(say('gaetano.booth' + 'Owed', 'a')).toBe(say('gaetano.boothOwed', 'a'));
    expect(say('nobody.here', 'a')).toBe('');
  });

  it('spreads picks across a pool', () => {
    const seen = new Set(Array.from({ length: 40 }, (_, i) => say('sal.win', `seed|${i}`)));
    expect(seen.size).toBe(LINES.sal.win.length);
  });

  it('fills in function lines', () => {
    for (let i = 0; i < 10; i++) expect(say('stan.needMore', String(i), '$1,000')).toContain('$1,000');
    expect(pickFrom([(x) => `got ${x}`], 'k', 5)).toBe('got 5');
  });
});
