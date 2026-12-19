import { enrichSync } from '../lib/enrich/simulated';
import type { Card, LinkCard, Space, Tag } from '../lib/types';
import { DAY } from '../lib/util';
import photoMeta from './photo-meta.json';

/**
 * The sample archive. Dates are relative to the first launch so searches like
 * “last week” always have something to find. Links use reserved `.example`
 * domains except for real Wikipedia and Project Gutenberg pages.
 */

type Meta = { w: number; h: number; colors: string[]; author: string; source: string };
const photos = photoMeta as Record<string, Meta>;
const photo = (id: string) => `samples/photos/p${id}-640.webp`;

type Draft = { [K in Card['type']]: Omit<Extract<Card, { type: K }>, 'id' | 'createdAt' | 'updatedAt' | 'tags' | 'status' | 'summary' | 'title'> & {
  title?: string;
  manual?: string[];
  age: number;
} }[Card['type']];

const IMAGES: [string, string, number, string[]?][] = [
  ['1062', 'A pug wrapped in a pink blanket', 0.3],
  ['1033', 'Escalators descending into a dark station', 2],
  ['1069', 'An orange jellyfish drifting in deep blue water', 3, ['wallpaper']],
  ['1068', 'A small plant on a white table against a blue wall', 6],
  ['63', 'A cup of coffee on a red table, seen from above', 9],
  ['1080', 'Fresh strawberries piled close together', 12],
  ['1076', 'A brick building corner rising into a pale sky', 18],
  ['152', 'A violet petunia in full bloom', 40, ['balcony']],
  ['133', 'Two vintage cars parked in front of yellow garage doors', 60],
  ['82', 'Pink blossoms on a dark branch', 75],
  ['1022', 'Green aurora over a single pine tree at night', 95, ['iceland trip']],
  ['1058', 'A football pitch seen from directly above', 110],
  ['1053', 'Green ocean waves seen from above', 150],
  ['1015', 'A fjord between mountains, seen from a cliff edge in Norway', 200, ['iceland trip']],
  ['247', 'A red sand dune under a clear blue sky', 250],
  ['1071', 'Front of a mint green vintage car', 280],
  ['1016', 'A red rock canyon at golden hour', 330],
  ['1081', 'A white stepped building against the sky, brutalist architecture', 365],
  ['210', 'A worn red brick wall', 420],
  ['1048', 'Looking straight up between glass towers', 500],
];

const LINKS: Draft[] = [
  {
    type: 'link', age: 1, kind: 'recipe', url: 'https://kitchen.example/recipes/everyday-pour-over', domain: 'kitchen.example',
    title: 'The Everyday Pour-Over', thumbnail: photo('1060'), facts: ['6 min', '1 cup'],
    readableText: 'A good pour-over needs three things: freshly ground coffee, water just off the boil, and patience. Use 15 g of medium-fine coffee for 250 g of water.\n\nBloom the grounds with 40 g of water and wait thirty seconds. Then pour slowly in small circles, keeping the level steady, until you reach 250 g. The whole brew should take about three minutes.\n\nIf it tastes sour, grind finer. If it tastes bitter, grind coarser. Change one thing at a time.',
  },
  {
    type: 'link', age: 4, kind: 'product', url: 'https://field-supply.example/products/rangefinder-35', domain: 'field-supply.example',
    title: 'Rangefinder 35, refurbished', thumbnail: photo('250'), price: '€145', manual: ['birthday'],
    readableText: 'A compact 35 mm rangefinder camera from the seventies, cleaned, tested and resealed. Fixed 40 mm f/1.7 lens, fully mechanical shutter. Ships with a six-month warranty.',
  },
  {
    type: 'link', age: 8, kind: 'article', url: 'https://en.wikipedia.org/wiki/Light_painting', domain: 'en.wikipedia.org',
    title: 'Light painting', thumbnail: photo('1079'),
    readableText: 'Light painting is a photographic technique in which a moving light source is recorded during a long exposure. The camera stays still while someone draws with a torch, a sparkler or burning steel wool.\n\nThe technique is almost as old as photography itself: early studies of human movement attached small lights to workers and recorded their paths.\n\nToday it is a playful way to learn exposure. A tripod, a dark place and a shutter open for twenty seconds are enough to start.',
  },
  {
    type: 'link', age: 15, kind: 'recipe', url: 'https://kitchen.example/recipes/olive-oil-chocolate-cake', domain: 'kitchen.example',
    title: 'Dark Chocolate Olive Oil Cake', thumbnail: photo('999'), facts: ['1 h 10 min', 'Serves 8'],
    readableText: 'A dense, not-too-sweet chocolate cake made with olive oil instead of butter. It keeps for days and gets better on the second one.\n\nWhisk 3 eggs with 180 g sugar until pale. Add 150 ml olive oil, 120 g melted dark chocolate, 80 g flour and a pinch of salt. Bake at 170 C for 40 minutes.',
  },
  {
    type: 'link', age: 26, kind: 'article', url: 'https://longform.example/essays/whole-albums', domain: 'longform.example',
    title: 'The Case for Listening to Whole Albums', thumbnail: photo('39'),
    readableText: 'An album is an argument in a particular order. Shuffle breaks the argument into slogans.\n\nListening to a record from the first track to the last asks for forty minutes of attention, which is exactly why it feels so good. The quiet songs make sense next to the loud ones; the sequence is part of the music.\n\nTry it once a week: one album, no skipping, nothing else on the screen. Vinyl helps, because getting up to turn the record is a small ritual, but any format works.\n\nWhat you notice first is the pacing. What you notice later is that you remember the music differently.',
  },
  {
    type: 'link', age: 33, kind: 'product', url: 'https://field-supply.example/products/station-wall-clock', domain: 'field-supply.example',
    title: 'Station Wall Clock', thumbnail: photo('175'), price: '€68',
    readableText: 'A quiet, sweep-second wall clock with a railway-style face. 30 cm diameter, steel case, silent movement.',
  },
  {
    type: 'link', age: 52, kind: 'video', url: 'https://films.example/watch/valley-morning', domain: 'films.example',
    title: 'A Morning in the Valley, Field Recording', thumbnail: photo('1043'), facts: ['12:40'],
    readableText: 'Twelve minutes of a granite valley waking up: river, birds, wind in the pines. No music, no narration.',
  },
  {
    type: 'link', age: 90, kind: 'article', url: 'https://en.wikipedia.org/wiki/Wabi-sabi', domain: 'en.wikipedia.org',
    title: 'Wabi-sabi', thumbnail: photo('24'),
    readableText: 'Wabi-sabi is a Japanese way of seeing beauty in things that are imperfect, impermanent and incomplete.\n\nIt values the worn edge of a bowl, the asymmetry of a hand-made object and the patina that comes with use. It is less a style than an attitude: attention to what is modest and quietly changing.\n\nIn design it often shows up as natural materials, muted colour and visible traces of making.',
  },
  {
    type: 'link', age: 130, kind: 'product', url: 'https://field-supply.example/products/glass-tea-infuser', domain: 'field-supply.example',
    title: 'Glass Tea Infuser Pot', thumbnail: photo('225'), price: '€34',
    readableText: 'Borosilicate teapot with a removable steel infuser. Holds 800 ml, enough for three cups of loose-leaf tea.',
  },
  {
    type: 'link', age: 210, kind: 'page', url: 'https://www.gutenberg.org/ebooks/205', domain: 'gutenberg.org',
    title: 'Walden, by Henry David Thoreau', manual: ['to read'],
  },
  {
    type: 'link', age: 400, kind: 'article', url: 'https://en.wikipedia.org/wiki/Kintsugi', domain: 'en.wikipedia.org',
    title: 'Kintsugi',
    readableText: 'Kintsugi is the Japanese art of repairing broken pottery with lacquer mixed with powdered gold. Instead of hiding the break, the repair makes it part of the object’s history.',
  },
];

const NOTES: Draft[] = [
  {
    type: 'note', age: 0.6, manual: ['balcony'],
    body: '# Balcony, spring\n\n- Petunias in the long planter, violet if possible\n- Basil and mint by the door\n- A second folding chair\n- Ask about the *drip irrigation* kit\n\nKeep it simple this year.',
  },
  {
    type: 'note', age: 5,
    body: '# Things to look up\n\n- Why do old photographs fade to magenta?\n- Who designed the station clock face?\n- The difference between a fjord and a sound\n- `steel wool` light painting: safety',
  },
  {
    type: 'note', age: 21,
    body: 'On attention\n\nMost of what I save, I never look at again. That used to bother me. Now I think saving is a way of saying **this mattered for a second**. The archive is less a library than a diary of attention.',
  },
  {
    type: 'note', age: 70, manual: ['travel'],
    body: '# Lisbon, three days\n\n1. Tram 28 early, before the crowds\n2. Lunch near the river, then the tile museum\n3. Sunset from a miradouro, any of them\n\nBring comfortable shoes. Everything is uphill.',
  },
  {
    type: 'note', age: 180,
    body: '# Walden, notes\n\nThoreau spent two years in a cabin he built himself, and most of the book is about *economy*: what a life actually costs. Not a manual for leaving the world, more an audit of it.\n\n> Our life is frittered away by detail.',
  },
  {
    type: 'note', age: 300,
    body: 'Idea: a coffee table book of only staircases. Shot from the top, always the same lens. Maybe someday.',
  },
];

const QUOTES: Draft[] = [
  { type: 'quote', age: 7, text: 'Attention is the rarest and purest form of generosity.', source: 'Simone Weil' },
  { type: 'quote', age: 28, text: 'It is not that we have a short time to live, but that we waste a lot of it.', source: 'Seneca, On the Shortness of Life' },
  { type: 'quote', age: 64, text: 'Less, but better.', source: 'Dieter Rams' },
  { type: 'quote', age: 120, text: 'Adopt the pace of nature: her secret is patience.', source: 'Ralph Waldo Emerson' },
  { type: 'quote', age: 240, text: 'Be patient toward all that is unsolved in your heart and try to love the questions themselves.', source: 'Rainer Maria Rilke, Letters to a Young Poet' },
  { type: 'quote', age: 380, text: 'To see a World in a Grain of Sand, and a Heaven in a Wild Flower.', source: 'William Blake, Auguries of Innocence' },
  { type: 'quote', age: 460, text: 'I went to the woods because I wished to live deliberately, to front only the essential facts of life.', source: 'Henry David Thoreau, Walden' },
];

const PDFS: Draft[] = [
  { type: 'pdf', age: 10, src: 'samples/docs/slow-looking.pdf', fileName: 'slow-looking.pdf' },
  { type: 'pdf', age: 45, src: 'samples/docs/sourdough-schedule.pdf', fileName: 'sourdough-schedule.pdf', manual: ['to try'] },
];

function finish(draft: Draft, index: number, now: number): Card {
  const { age, manual, title, ...rest } = draft;
  const createdAt = Math.round(now - age * DAY - index * 37_000);
  const base = {
    ...rest,
    id: `seed-${index}`,
    createdAt,
    updatedAt: createdAt,
    title: title ?? '',
    summary: '',
    tags: [] as Tag[],
    status: draft.type === 'pdf' ? 'processing' : 'ready',
  } as Card;
  // PDFs are processed for real on first launch (thumbnail and text via pdf.js).
  if (draft.type === 'pdf') return { ...base, title: title ?? '', tags: (manual ?? []).map((label) => ({ label, source: 'manual' })) };
  const e = enrichSync(base);
  const tags: Tag[] = [
    ...e.tags.map((label) => ({ label, source: 'auto' as const })),
    ...(manual ?? []).map((label) => ({ label, source: 'manual' as const })),
  ];
  return { ...base, title: e.title ?? base.title, summary: e.summary ?? '', tags };
}

export function buildSeed(now = Date.now()): { cards: Card[]; spaces: Space[] } {
  const drafts: Draft[] = [
    ...IMAGES.map(([id, alt, age, manual]): Draft => {
      const m = photos[id];
      return {
        type: 'image', age, manual, alt, src: photo(id), ratio: m.w / m.h, dominantColors: m.colors,
        credit: { author: m.author, source: m.source },
      };
    }),
    ...LINKS.map((l) => {
      const link = l as LinkCard & { age: number };
      const id = link.thumbnail?.match(/p(\d+)-/)?.[1];
      return id ? ({ ...l, thumbnailRatio: photos[id].w / photos[id].h, dominantColors: photos[id].colors } as Draft) : l;
    }),
    ...NOTES,
    ...QUOTES,
    ...PDFS,
  ];
  const cards = drafts.map((d, i) => finish(d, i, now));
  const spaces: Space[] = [
    { id: 'seed-space-balcony', name: 'Balcony', kind: 'manual', cardIds: [], tag: 'balcony', createdAt: now - 30 * DAY },
    { id: 'seed-space-blue', name: 'Blue things', kind: 'smart', cardIds: [], query: 'blue', createdAt: now - 20 * DAY },
    { id: 'seed-space-kitchen', name: 'Kitchen', kind: 'smart', cardIds: [], query: 'food', createdAt: now - 10 * DAY },
  ];
  return { cards, spaces };
}
