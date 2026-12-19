import type { LinkKind } from '../types';

/** Hand-written knowledge for the simulated enricher. Small on purpose: easy to read and extend. */

export const TOPICS: Record<string, string[]> = {
  architecture: ['architecture', 'building', 'concrete', 'facade', 'brutalist', 'tower', 'skyscraper', 'castle', 'stairs', 'escalator'],
  design: ['design', 'typography', 'typeface', 'font', 'layout', 'poster', 'grid', 'colour', 'color', 'palette'],
  photography: ['photo', 'photograph', 'camera', 'lens', 'film', 'exposure', 'darkroom', 'shutter', 'light painting'],
  nature: ['forest', 'mountain', 'ocean', 'sea', 'lake', 'river', 'canyon', 'fjord', 'wildlife', 'flower', 'aurora', 'landscape', 'waves', 'valley', 'jellyfish', 'park', 'garden'],
  food: ['recipe', 'bread', 'sourdough', 'cook', 'bake', 'baking', 'kitchen', 'dessert', 'cake', 'strawberries', 'flour', 'dough', 'oven', 'dinner'],
  coffee: ['coffee', 'espresso', 'pour-over', 'pour over', 'brew', 'beans', 'roast', 'v60'],
  tea: ['tea', 'matcha', 'teapot', 'infuser'],
  travel: ['travel', 'trip', 'journey', 'road', 'train', 'flight', 'itinerary', 'norway', 'iceland', 'lisbon', 'japan'],
  reading: ['book', 'books', 'reading', 'novel', 'essay', 'library', 'read', 'chapter'],
  writing: ['writing', 'write', 'draft', 'notebook', 'journal', 'sentence'],
  music: ['music', 'vinyl', 'record', 'album', 'song', 'turntable', 'listening'],
  philosophy: ['stoic', 'philosophy', 'seneca', 'thoreau', 'meaning', 'attention', 'wisdom', 'life'],
  time: ['time', 'clock', 'hours', 'slow', 'patience', 'waiting'],
  home: ['home', 'furniture', 'lamp', 'chair', 'room', 'shelf', 'apartment'],
  art: ['art', 'museum', 'painting', 'gallery', 'artist', 'looking', 'exhibition'],
  ideas: ['idea', 'ideas', 'maybe', 'someday', 'what if', 'project'],
  animals: ['dog', 'pug', 'cat', 'bird', 'animal', 'jellyfish'],
  cars: ['car', 'cars', 'vintage car', 'engine', 'convertible'],
};

interface DomainRule {
  match: RegExp;
  tags: string[];
  kind?: LinkKind;
}

export const DOMAIN_RULES: DomainRule[] = [
  { match: /(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/, tags: ['video'], kind: 'video' },
  { match: /(^|\.)wikipedia\.org$/, tags: ['reference'], kind: 'article' },
  { match: /(^|\.)github\.com$/, tags: ['code'] },
  { match: /(^|\.)(etsy\.com|amazon\.[a-z.]+|ebay\.[a-z.]+)$/, tags: ['shopping'], kind: 'product' },
  { match: /(^|\.)(medium\.com|substack\.com|nytimes\.com|theguardian\.com|newyorker\.com|aeon\.co)$/, tags: ['reading'], kind: 'article' },
  { match: /(^|\.)gutenberg\.org$/, tags: ['books', 'public domain'], kind: 'page' },
  { match: /(kitchen|recipe|food|bake|cook)/, tags: ['cooking'], kind: 'recipe' },
  { match: /(^shop\.|store|supply|goods)/, tags: ['shopping'], kind: 'product' },
];

export const PRICE_RE = /(?:[$€£¥]\s?\d[\d.,]*|\d[\d.,]*\s?(?:€|eur|usd))/i;

export function topicsIn(text: string): string[] {
  const t = ' ' + text.toLowerCase() + ' ';
  const found: string[] = [];
  for (const [topic, words] of Object.entries(TOPICS)) {
    if (words.some((w) => new RegExp(`[^a-z]${w.replace(/[-]/g, '[- ]?')}s?[^a-z]`).test(t))) found.push(topic);
  }
  return found;
}

export function linkKind(domain: string, path: string, text: string): LinkKind {
  for (const rule of DOMAIN_RULES) if (rule.kind && rule.match.test(domain)) return rule.kind;
  if (/recipe|receta/.test(path)) return 'recipe';
  if (/\/(products?|item|p|shop)\//.test(path) || PRICE_RE.test(text)) return 'product';
  if (/\/(watch|video)/.test(path)) return 'video';
  return path.split('/').filter(Boolean).length ? 'article' : 'page';
}
