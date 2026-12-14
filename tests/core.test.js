import { describe, it, expect } from 'vitest';
import { createRng, restoreRng } from '../src/core/rng.js';
import { createHookBus } from '../src/core/hooks.js';
import { createPayout, addFlat, addMult, timesMult, capPayout, resolvePayout } from '../src/core/payout.js';
import { resolveAsset } from '../src/assets/assets.js';

describe('rng', () => {
  it('is deterministic per seed and stream', () => {
    const a = createRng('X').stream('shoe');
    const b = createRng('X').stream('shoe');
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });

  it('keeps streams independent', () => {
    const r1 = createRng('X');
    const r2 = createRng('X');
    r1.stream('map').next(); // drawing from map must not shift shoe
    expect(r1.stream('shoe').next()).toBe(r2.stream('shoe').next());
  });

  it('restores from a save mid-sequence', () => {
    const rng = createRng('SAVE');
    const s = rng.stream('wheel');
    s.next(); s.next();
    const restored = restoreRng(JSON.parse(JSON.stringify(rng.save())));
    expect(restored.stream('wheel').next()).toBe(s.next());
  });

  it('weighted picks follow weights roughly', () => {
    const s = createRng('W').stream('w');
    const counts = [0, 0];
    for (let i = 0; i < 20000; i++) counts[s.weighted([1, 3])]++;
    expect(counts[1] / counts[0]).toBeGreaterThan(2.7);
    expect(counts[1] / counts[0]).toBeLessThan(3.3);
  });
});

describe('payout pipeline', () => {
  it('applies flat, then +Mult, then ×Mult, then cap', () => {
    const p = createPayout(100);
    addFlat(p, 20, 'a');
    addMult(p, 0.5, 'b');
    addMult(p, 0.5, 'c');
    timesMult(p, 3, 'd');
    expect(resolvePayout(p).total).toBe(720); // (100+20) × 2 × 3
    capPayout(p, 500);
    expect(resolvePayout(p).total).toBe(500);
  });
});

describe('hook bus', () => {
  it('runs layers in order: archetype, quirk, charm, rig, consumable', () => {
    const bus = createHookBus();
    const order = [];
    const make = (name) => ({ name, hooks: { 'bet:won': ({ self }) => order.push(self.name) } });
    bus.register(make('rig'), 'rig');
    bus.register(make('charm'), 'charm');
    bus.register(make('archetype'), 'archetype');
    bus.fire('bet:won', {});
    expect(order).toEqual(['archetype', 'charm', 'rig']);
  });

  it('unregisters an owner (e.g. confiscated Cheat item)', () => {
    const bus = createHookBus();
    const item = { hooks: { 'bet:won': () => { throw new Error('should not run'); } } };
    bus.register(item, 'charm');
    bus.unregister(item);
    expect(() => bus.fire('bet:won', {})).not.toThrow();
  });
});

describe('asset lookup', () => {
  const table = { x: { default: 'a.jpg', 'stage-1': 'b.jpg', 'stage-5': 'c.jpg' } };
  it('falls back to the nearest earlier stage', () => {
    expect(resolveAsset('x', 0, table)).toBe('a.jpg');
    expect(resolveAsset('x', 3, table)).toBe('b.jpg');
    expect(resolveAsset('x', 5, table)).toBe('c.jpg');
  });
});
