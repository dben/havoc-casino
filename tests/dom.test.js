import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from '../src/ui/dom.js';

afterEach(() => vi.unstubAllGlobals());

describe('h()', () => {
  it('appends children from nested lists at any depth, skipping empty ones', () => {
    class Node { constructor(text) { this.text = text; this.children = []; } append(c) { this.children.push(c); } }
    vi.stubGlobal('Node', Node);
    vi.stubGlobal('document', { createElement: () => new Node(), createTextNode: (t) => new Node(t) });
    const row = new Node('row');
    // A section that returns [title, null, [rows]] inside another list (the Booth's Favors).
    const el = h('div', {}, [['title', null, [row, false]]]);
    expect(el.children.map((c) => c.text)).toEqual(['title', 'row']);
    expect(el.children[1]).toBe(row);
  });
});
