import { useEffect, useRef } from 'preact/hooks';
import { openCardId, selection, toggleSelected } from '../lib/store';
import type { Card as CardModel } from '../lib/types';
import { Card, estimateCardHeight } from './Card';
import { Masonry } from './Masonry';

const open = (id: string) => (openCardId.value = id);
const keyOf = (c: CardModel) => c.id;

/**
 * Masonry of cards. Entrances say what changed: a staggered arrival on first
 * load, a soft fade for cards a filter brings back, a landing for new saves.
 */
export function CardGrid({ cards, label }: { cards: readonly CardModel[]; label: string }) {
  const shown = useRef<Set<string> | null>(null);
  const first = shown.current === null;
  const previous = shown.current ?? new Set<string>();
  const selected = selection.value;
  const selecting = selected.size > 0;

  useEffect(() => {
    shown.current = new Set(cards.map((c) => c.id));
  });

  return (
    <Masonry
      items={cards}
      keyOf={keyOf}
      estimate={estimateCardHeight}
      label={label}
      render={(card, i) => (
        <Card
          card={card}
          selected={selected.has(card.id)}
          selecting={selecting}
          enter={first ? Math.min(i, 14) : previous.has(card.id) ? null : 0}
          onOpen={open}
          onToggleSelect={toggleSelected}
        />
      )}
    />
  );
}
