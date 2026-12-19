import { paletteFamilies } from '../color/palette';
import { cardColors, type Card } from '../types';
import { normalize } from '../util';
import { TYPE_WORDS, type ParsedQuery } from './query';

/**
 * Every card is indexed by title, tags, domain/source and its full text, so it
 * can be found even when it has no visible tags (brief §5.3).
 */
interface Doc {
  fields: { text: string; weight: number }[];
  families: string[];
}

const FIELD_WEIGHT = { title: 6, tags: 4, origin: 3, body: 1 } as const;

// Cards are replaced, never mutated, so a WeakMap keyed by the object is a safe cache.
const cache = new WeakMap<Card, Doc>();

function bodyOf(card: Card): string {
  switch (card.type) {
    case 'link':
      return [card.url, card.readableText, card.price, card.facts?.join(' ')].filter(Boolean).join(' ');
    case 'image':
      return [card.alt, card.textInImage].filter(Boolean).join(' ');
    case 'note':
      return card.body;
    case 'quote':
      return card.text;
    case 'pdf':
      return [card.fileName, card.text].filter(Boolean).join(' ');
  }
}

function originOf(card: Card): string {
  if (card.type === 'link') return card.domain;
  if (card.type === 'quote') return card.source;
  if (card.type === 'image') return card.credit?.author ?? '';
  return '';
}

export function docFor(card: Card): Doc {
  let doc = cache.get(card);
  if (!doc) {
    doc = {
      fields: [
        { text: normalize(card.title), weight: FIELD_WEIGHT.title },
        { text: normalize(card.tags.map((t) => t.label).join(' · ')), weight: FIELD_WEIGHT.tags },
        { text: normalize(originOf(card)), weight: FIELD_WEIGHT.origin },
        { text: normalize(card.summary + ' ' + bodyOf(card)), weight: FIELD_WEIGHT.body },
      ],
      families: paletteFamilies(cardColors(card)),
    };
    cache.set(card, doc);
  }
  return doc;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Term {
  text: string;
  wordStart: RegExp;
}

const compile = (text: string): Term => ({ text, wordStart: new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(text)}`, 'u') });

/** Score of one term against one card, 0 when it does not match. */
function termScore({ text: term, wordStart }: Term, card: Card, doc: Doc): number {
  let best = 0;
  for (const f of doc.fields) {
    if (!f.text) continue;
    if (wordStart.test(f.text)) best = Math.max(best, f.weight);
    else if (term.length > 2 && f.text.includes(term)) best = Math.max(best, f.weight * 0.4);
  }
  // Associative matches: colour words find images of that colour,
  // type words find cards of that type, even without the word in the text.
  if (doc.families.includes(term)) best = Math.max(best, 5);
  const typeWord = TYPE_WORDS[term];
  if (typeWord && card.type === typeWord.type && (!typeWord.kind || (card.type === 'link' && card.kind === typeWord.kind))) {
    best = Math.max(best, 5);
  }
  return best;
}

export interface Hit {
  card: Card;
  score: number;
}

export function search(cards: readonly Card[], q: ParsedQuery): Card[] {
  if (q.empty) return [...cards].sort((a, b) => b.createdAt - a.createdAt);

  const terms = q.terms.map(compile);
  const hits: Hit[] = [];
  outer: for (const card of cards) {
    if (q.types.length && !q.types.includes(card.type)) continue;
    if (q.date && (card.createdAt < q.date.from || card.createdAt >= q.date.to)) continue;
    const doc = docFor(card);
    if (q.colors.length && !q.colors.some((c) => doc.families.includes(c))) continue;
    let score = 0;
    for (const term of terms) {
      const s = termScore(term, card, doc);
      if (!s) continue outer;
      score += s;
    }
    hits.push({ card, score });
  }
  return hits.sort((a, b) => b.score - a.score || b.card.createdAt - a.card.createdAt).map((h) => h.card);
}

