import { hexToOklab, paletteFamilies } from '../color/palette';
import type { Card, ImageCard } from '../types';
import { firstSentences, titleCase, truncate } from '../util';
import { DOMAIN_RULES, topicsIn } from './rules';
import type { Enricher, Enrichment } from './types';

/**
 * Rule-based stand-in for a real model: domain rules, a keyword dictionary
 * and the image palette. Deterministic, instant and offline.
 */
export const simulatedEnricher: Enricher = {
  name: 'simulated',
  async enrich(card) {
    return enrichSync(card);
  },
};

export function enrichSync(card: Card): Enrichment {
  switch (card.type) {
    case 'link':
      return link(card);
    case 'image':
      return image(card);
    case 'note':
      return note(card.body);
    case 'quote':
      return quote(card.text, card.source);
    case 'pdf':
      return {
        tags: unique(['document', ...topicsIn(`${card.fileName} ${card.text ?? ''}`)]).slice(0, 4),
        title: card.title || prettyFileName(card.fileName),
        summary: [card.pages ? `${card.pages}-page document.` : '', card.text ? firstSentences(card.text, 140) : '']
          .filter(Boolean)
          .join(' '),
      };
  }
}

function link(card: Extract<Card, { type: 'link' }>): Enrichment {
  const text = `${card.title} ${card.url} ${card.readableText ?? ''}`;
  const tags = DOMAIN_RULES.filter((r) => r.match.test(card.domain)).flatMap((r) => r.tags);
  if (card.kind !== 'page' && card.kind !== 'article') tags.unshift(card.kind);
  tags.push(...topicsIn(text));
  return {
    tags: unique(tags).slice(0, 4),
    title: card.title || titleFromUrl(card.url) || card.domain,
    summary: card.readableText
      ? firstSentences(card.readableText, 160)
      : `${article(card.kind)} ${card.kind === 'page' ? 'page' : card.kind} saved from ${card.domain}.`,
  };
}

function image(card: ImageCard): Enrichment {
  const families = paletteFamilies(card.dominantColors, 2);
  const orientation = card.ratio > 1.6 ? 'panorama' : card.ratio > 1.1 ? 'landscape' : card.ratio < 0.9 ? 'portrait' : 'square';
  const lightness = card.dominantColors.slice(0, 3).reduce((s, c) => s + hexToOklab(c).L, 0) / Math.max(1, Math.min(3, card.dominantColors.length));
  const tone = lightness < 0.42 ? 'dark' : lightness > 0.8 ? 'airy' : null;
  const topics = topicsIn(`${card.alt} ${card.textInImage ?? ''}`);
  const tags = unique([...topics.slice(0, 2), ...families, ...(tone ? [tone] : []), orientation]).slice(0, 5);
  const described = card.alt ? `${card.alt.replace(/\.$/, '')}.` : '';
  return {
    tags,
    title: card.title || (card.alt ? truncate(titleCase(card.alt.split(/[,.]/)[0]), 48) : 'Untitled image'),
    summary: `${described} ${titleCase(orientation)} image, mostly ${families.join(' and ') || 'neutral'}${tone ? `, ${tone}` : ''}.`.trim(),
  };
}

function note(body: string): Enrichment {
  const firstLine = body.split('\n').find((l) => l.trim()) ?? '';
  const topics = topicsIn(body);
  const tags = topics.length ? topics : ['thought'];
  if (/^\s*[-*]\s|\n\s*[-*]\s|\[ \]/.test(body)) tags.push('list');
  return {
    tags: unique(tags).slice(0, 4),
    title: truncate(firstLine.replace(/^#+\s*/, '').replace(/[*_`]/g, ''), 64),
    summary: firstSentences(body, 140),
  };
}

function quote(text: string, source: string): Enrichment {
  const topics = topicsIn(text);
  const author = source.split(/[,(]/)[0].trim();
  return {
    tags: unique(['quote', ...topics, ...(author && author.length < 28 ? [author.toLowerCase()] : [])]).slice(0, 4),
    title: author || truncate(text, 48),
    summary: author ? `${author}${topics.length ? `, on ${topics.slice(0, 2).join(' and ')}` : ''}.` : truncate(text, 120),
  };
}

export function titleFromUrl(url: string): string {
  try {
    const { pathname } = new URL(url);
    const slug = pathname.split('/').filter(Boolean).pop() ?? '';
    const words = decodeURIComponent(slug)
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[-_+]+/g, ' ')
      .replace(/\b\d{4,}\b/g, '')
      .trim();
    return words.length > 2 ? titleCase(words) : '';
  } catch {
    return '';
  }
}

export function prettyFileName(name: string): string {
  return titleCase(name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim()) || 'Untitled';
}

const article = (kind: string) => (/^[aeiou]/.test(kind) ? 'An' : 'A');
const unique = (xs: string[]) => [...new Set(xs.map((x) => x.toLowerCase()))];
