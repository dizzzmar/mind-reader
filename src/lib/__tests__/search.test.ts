import { describe, expect, it } from 'vitest';
import { buildSeed } from '../../data/seed';
import { search } from '../search';
import { extractDate } from '../search/dates';
import { parseQuery } from '../search/query';
import { DAY } from '../util';

// Wednesday 17 December 2025, noon
const NOW = new Date(2025, 11, 17, 12).getTime();

describe('extractDate', () => {
  it('understands relative ranges', () => {
    const { range, rest } = extractDate('notes from last week', NOW);
    expect(new Date(range!.from)).toEqual(new Date(2025, 11, 8));
    expect(new Date(range!.to)).toEqual(new Date(2025, 11, 15));
    expect(rest).toBe('notes');
  });
  it('understands Spanish phrases too', () => {
    expect(extractDate('la semana pasada', NOW).range).not.toBeNull();
    expect(extractDate('ayer', NOW).range!.from).toBe(new Date(2025, 11, 16).getTime());
  });
  it('picks the most recent past month', () => {
    const r = extractDate('march', NOW).range!;
    expect(new Date(r.from)).toEqual(new Date(2025, 2, 1));
    const jan = extractDate('december', new Date(2026, 0, 5).getTime()).range!;
    expect(new Date(jan.from).getFullYear()).toBe(2025);
  });
  it('handles "last N days" and "N weeks ago"', () => {
    const r = extractDate('last 3 days', NOW).range!;
    expect(r.to - r.from).toBe(3 * DAY);
    expect(extractDate('two weeks ago', NOW).range).not.toBeNull();
  });
});

describe('parseQuery', () => {
  it('reads explicit filters and drops stop words', () => {
    const q = parseQuery('type:image color:grey the waves');
    expect(q.types).toEqual(['image']);
    expect(q.colors).toEqual(['gray']);
    expect(q.terms).toEqual(['waves']);
  });
  it('keeps quoted phrases together', () => {
    expect(parseQuery('"slow looking" pdf').terms).toEqual(['slow looking', 'pdf']);
  });
});

describe('search over the sample archive', () => {
  const { cards } = buildSeed(NOW);
  const run = (q: string) => search(cards, parseQuery(q, undefined, NOW));

  it('has at least 30 varied cards with images', () => {
    expect(cards.length).toBeGreaterThanOrEqual(30);
    expect(new Set(cards.map((c) => c.type)).size).toBe(5);
  });
  it('finds by word, ignoring accents and case', () => {
    expect(run('JELLYFISH').map((c) => c.title)).toContain('An orange jellyfish drifting in deep blue water');
  });
  it('finds images by colour without the word in the text', () => {
    const blues = run('blue images');
    expect(blues.length).toBeGreaterThan(0);
    expect(blues.every((c) => c.type === 'image')).toBe(true);
  });
  it('filters by type words associatively', () => {
    expect(run('quotes').every((c) => c.type === 'quote')).toBe(true);
    expect(run('recipes').every((c) => c.type === 'link' && c.kind === 'recipe')).toBe(true);
  });
  it('combines words and dates', () => {
    const recent = run('last week');
    expect(recent.length).toBeGreaterThan(0);
    expect(recent.every((c) => c.createdAt >= NOW - 16 * DAY)).toBe(true);
  });
  it('finds cards by domain even without visible tags', () => {
    expect(run('gutenberg')[0]?.type).toBe('link');
  });
  it('prefix-matches while typing', () => {
    expect(run('seneh').length).toBe(0);
    expect(run('sene').length).toBeGreaterThan(0);
  });
});
