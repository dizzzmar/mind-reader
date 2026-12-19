import { describe, expect, it } from 'vitest';
import { colorFamily, extractPalette, paletteDistance } from '../color/palette';
import { renderMarkdown } from '../markdown';
import { enrichSync } from '../enrich/simulated';
import type { Card } from '../types';

describe('colour', () => {
  it('names colour families', () => {
    expect(colorFamily('#3a6cb0')).toBe('blue');
    expect(colorFamily('#c2412d')).toBe('red');
    expect(colorFamily('#151515')).toBe('black');
    expect(colorFamily('#f4f2ee')).toBe('white');
    expect(colorFamily('#5b8a4a')).toBe('green');
    expect(colorFamily('#d9822b')).toBe('orange');
  });
  it('extracts the dominant colour of a flat image first', () => {
    const px = new Uint8ClampedArray(64 * 4);
    for (let i = 0; i < 64; i++) px.set(i < 48 ? [20, 60, 200, 255] : [240, 200, 20, 255], i * 4);
    const palette = extractPalette(px);
    expect(colorFamily(palette[0])).toBe('blue');
    expect(palette.length).toBe(2);
  });
  it('measures palette similarity', () => {
    expect(paletteDistance(['#3a6cb0'], ['#3a6cb0'])).toBe(0);
    expect(paletteDistance(['#3a6cb0'], ['#c2412d'])).toBeGreaterThan(0.2);
  });
});

describe('markdown', () => {
  it('escapes HTML before formatting', () => {
    expect(renderMarkdown('<img src=x onerror=alert(1)> **bold**')).toBe('<p>&lt;img src=x onerror=alert(1)&gt; <strong>bold</strong></p>');
  });
  it('renders lists, headings and safe links', () => {
    const html = renderMarkdown('# Title\n- a\n- b\n[x](javascript:alert(1)) [y](https://a.example)');
    expect(html).toContain('<h2>Title</h2>');
    expect(html).toContain('<ul><li>a</li><li>b</li></ul>');
    expect(html).not.toContain('href="javascript');
    expect(html).toContain('href="https://a.example"');
  });
});

describe('simulated enricher', () => {
  const base = { id: 'x', createdAt: 0, updatedAt: 0, tags: [], title: '', summary: '', status: 'processing' as const };
  it('tags links by domain and topic', () => {
    const card: Card = { ...base, type: 'link', url: 'https://kitchen.example/recipes/sourdough-bread', domain: 'kitchen.example', kind: 'recipe' };
    const e = enrichSync(card);
    expect(e.tags).toContain('recipe');
    expect(e.tags).toContain('food');
    expect(e.title).toBe('Sourdough Bread');
  });
  it('tags quotes with their author', () => {
    const e = enrichSync({ ...base, type: 'quote', text: 'Time is short.', source: 'Seneca' });
    expect(e.tags).toEqual(expect.arrayContaining(['quote', 'seneca', 'time']));
  });
});
