/** The card model from the brief (§5.1): a shared base plus per-type fields. */

export type CardType = 'link' | 'image' | 'note' | 'quote' | 'pdf';

export type TagSource = 'auto' | 'manual';

export interface Tag {
  label: string;
  source: TagSource;
}

/**
 * Where binary content lives. Either a URL (sample files shipped with the app,
 * relative to the site root) or a key into the local IndexedDB blob store, written as `local:<id>`.
 */
export type AssetRef = string;

export interface CardBase {
  id: string;
  type: CardType;
  createdAt: number;
  updatedAt: number;
  tags: Tag[];
  title: string;
  summary: string;
  /** `processing` while the enricher runs; the card is already visible. */
  status: 'processing' | 'ready';
  /** Last time Serendipity showed this card and the user kept it. */
  surfacedAt?: number;
}

export type LinkKind = 'article' | 'product' | 'recipe' | 'video' | 'page';

export interface LinkCard extends CardBase {
  type: 'link';
  url: string;
  domain: string;
  thumbnail?: AssetRef;
  thumbnailRatio?: number;
  dominantColors?: string[];
  readableText?: string;
  kind: LinkKind;
  /** Product price as written on the page, e.g. "€145". */
  price?: string;
  /** Short facts for recipes or videos, e.g. "35 min" or "12:40". */
  facts?: string[];
}

export interface ImageCard extends CardBase {
  type: 'image';
  src: AssetRef;
  /** Width / height, known before the image loads so the grid never jumps. */
  ratio: number;
  dominantColors: string[];
  textInImage?: string;
  /** Short description used as alt text. */
  alt: string;
  credit?: { author: string; source: string };
}

export interface NoteCard extends CardBase {
  type: 'note';
  /** Markdown subset: headings, emphasis, links, lists, quotes, inline code. */
  body: string;
}

export interface QuoteCard extends CardBase {
  type: 'quote';
  text: string;
  source: string;
}

export interface PdfCard extends CardBase {
  type: 'pdf';
  src: AssetRef;
  fileName: string;
  pages?: number;
  thumbnail?: AssetRef;
  thumbnailRatio?: number;
  dominantColors?: string[];
  text?: string;
}

export type Card = LinkCard | ImageCard | NoteCard | QuoteCard | PdfCard;

export interface Space {
  id: string;
  name: string;
  createdAt: number;
  /** Manual spaces collect hand-picked cards and/or every card with a tag. */
  kind: 'manual' | 'smart';
  cardIds: string[];
  tag?: string;
  /** Smart spaces store a search and fill themselves. */
  query?: string;
}

export const TYPE_LABEL: Record<CardType, string> = {
  link: 'Link',
  image: 'Image',
  note: 'Note',
  quote: 'Quote',
  pdf: 'PDF',
};

export function cardColors(card: Card): string[] {
  if (card.type === 'image') return card.dominantColors;
  if (card.type === 'link' || card.type === 'pdf') return card.dominantColors ?? [];
  return [];
}
