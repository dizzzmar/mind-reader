import { paletteDistance } from '../color/palette';
import { cardColors, type Card } from '../types';

/**
 * “Same vibe”: cards that look alike. Palette distance in OKLab when both
 * cards carry colour; shared tags (Jaccard) as a gentler fallback.
 */
export function sameVibe(card: Card, all: readonly Card[], limit = 8): Card[] {
  const colors = cardColors(card);
  const tags = new Set(card.tags.map((t) => t.label));
  const scored: { card: Card; score: number }[] = [];

  for (const other of all) {
    if (other.id === card.id) continue;
    let score = 0;
    const otherColors = cardColors(other);
    if (colors.length && otherColors.length) {
      const d = paletteDistance(colors, otherColors);
      if (d < 0.16) score = 1 - d / 0.16;
    }
    const otherTags = other.tags.map((t) => t.label);
    const shared = otherTags.filter((t) => tags.has(t)).length;
    if (shared) {
      const jaccard = shared / new Set([...tags, ...otherTags]).size;
      score = Math.max(score, jaccard * 0.8);
    }
    if (score > 0.15) scored.push({ card: other, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.card);
}
