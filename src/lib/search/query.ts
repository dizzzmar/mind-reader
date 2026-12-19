import { COLOR_NAMES, type ColorFamily } from '../color/palette';
import type { CardType, LinkKind } from '../types';
import { normalize } from '../util';
import { extractDate, type DateRange } from './dates';

/** Explicit filters chosen in the UI (chips and swatches), combined with the typed query. */
export interface Filters {
  types: CardType[];
  colors: ColorFamily[];
}

export interface ParsedQuery {
  /** Free words; every one must match somewhere (text, tags, domain, colour, type). */
  terms: string[];
  /** Hard filters from `type:` / `color:` syntax plus UI chips. */
  types: CardType[];
  colors: ColorFamily[];
  date: DateRange | null;
  /** True when nothing is being searched or filtered. */
  empty: boolean;
}

/** Words that name a type or kind. Typed in a query they match it softly (see index.ts). */
export const TYPE_WORDS: Record<string, { type: CardType; kind?: LinkKind }> = {
  link: { type: 'link' }, links: { type: 'link' }, bookmark: { type: 'link' }, bookmarks: { type: 'link' },
  article: { type: 'link', kind: 'article' }, articles: { type: 'link', kind: 'article' },
  product: { type: 'link', kind: 'product' }, products: { type: 'link', kind: 'product' },
  recipe: { type: 'link', kind: 'recipe' }, recipes: { type: 'link', kind: 'recipe' },
  video: { type: 'link', kind: 'video' }, videos: { type: 'link', kind: 'video' },
  image: { type: 'image' }, images: { type: 'image' }, photo: { type: 'image' }, photos: { type: 'image' },
  picture: { type: 'image' }, pictures: { type: 'image' },
  note: { type: 'note' }, notes: { type: 'note' },
  quote: { type: 'quote' }, quotes: { type: 'quote' },
  pdf: { type: 'pdf' }, pdfs: { type: 'pdf' }, document: { type: 'pdf' }, documents: { type: 'pdf' },
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'of', 'and', 'or', 'with', 'about', 'that', 'some', 'my', 'i', 'me', 'for', 'to',
  'saved', 'show', 'find', 'all', 'any', 'stuff', 'things',
]);

const COLOR_ALIASES: Record<string, ColorFamily> = {
  grey: 'gray', violet: 'purple', navy: 'blue', beige: 'brown', golden: 'yellow', gold: 'yellow',
};

const TYPES: CardType[] = ['link', 'image', 'note', 'quote', 'pdf'];

export function parseQuery(input: string, filters: Filters = { types: [], colors: [] }, now = Date.now()): ParsedQuery {
  const types = new Set<CardType>(filters.types);
  const colors = new Set<ColorFamily>(filters.colors);

  let text = normalize(input);
  // Explicit syntax: type:image, color:blue (also "is:" and "colour:")
  text = text.replace(/\b(type|is|colou?r):(\w+)/g, (_, key: string, value: string) => {
    if (key.startsWith('col')) {
      const c = COLOR_ALIASES[value] ?? value;
      if ((COLOR_NAMES as readonly string[]).includes(c)) colors.add(c as ColorFamily);
    } else {
      const t = TYPE_WORDS[value]?.type ?? (TYPES.includes(value as CardType) ? (value as CardType) : null);
      if (t) types.add(t);
    }
    return ' ';
  });

  const { range, rest } = extractDate(text, now);

  // Keep quoted phrases together: "slow looking" matches as one term.
  const terms: string[] = [];
  const phraseRe = /"([^"]+)"|(\S+)/g;
  for (const m of rest.matchAll(phraseRe)) {
    const raw = (m[1] ?? m[2]).replace(/[^\p{L}\p{N}\s.\-#&+'@]/gu, '').trim();
    if (!raw) continue;
    if (!m[1] && STOP_WORDS.has(raw)) continue;
    terms.push(COLOR_ALIASES[raw] ?? raw);
  }

  return {
    terms,
    types: [...types],
    colors: [...colors],
    date: range,
    empty: !terms.length && !types.size && !colors.size && !range,
  };
}
