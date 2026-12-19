import type { Card } from '../types';

/**
 * What an enricher adds to a card: generated tags plus optional title and
 * summary. It never removes or edits manual tags.
 */
export interface Enrichment {
  tags: string[];
  title?: string;
  summary?: string;
}

/**
 * The swappable “understanding” step. The app ships a rule-based simulation;
 * a real model sits behind the same interface (see remote.ts).
 * Pixel work (colours, PDF thumbnails) is not part of it: that always runs
 * locally in media.ts, because the interface needs it even offline.
 */
export interface Enricher {
  readonly name: string;
  enrich(card: Card): Promise<Enrichment>;
}
