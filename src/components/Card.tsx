import { memo } from '../lib/memo';
import { srcSetFor, useAssetUrl } from '../lib/assets';
import { renderMarkdown } from '../lib/markdown';
import type { Card as CardModel, ImageCard, LinkCard, NoteCard, PdfCard, QuoteCard } from '../lib/types';
import { TYPE_LABEL } from '../lib/types';
import { relativeDate } from '../lib/util';
import { Icon } from './Icon';
import './card.css';

interface Props {
  card: CardModel;
  selected: boolean;
  selecting: boolean;
  /** Stagger index for the entrance, or null when the card should just appear. */
  enter: number | null;
  onOpen: (id: string) => void;
  onToggleSelect: (id: string) => void;
}

/**
 * The shell shared by every card: one stretched button opens it (a single tab
 * stop per card), a separate checkbox selects it. Content is per type.
 */
export const Card = memo(function Card({ card, selected, selecting, enter, onOpen, onToggleSelect }: Props) {
  const processing = card.status === 'processing';
  const label = card.title || (card.type === 'quote' ? card.text : TYPE_LABEL[card.type]);

  return (
    <article
      class={`card card--${card.type}${processing ? ' is-processing' : ''}${selected ? ' is-selected' : ''}${selecting ? ' is-selecting' : ''}${enter !== null ? ' is-entering' : ''}`}
      style={enter !== null ? { '--stagger': enter } : undefined}
      aria-busy={processing}
    >
      <Body card={card} />
      <button
        type="button"
        class="card__hit"
        onClick={(e) => (selecting || e.shiftKey || e.metaKey || e.ctrlKey ? onToggleSelect(card.id) : onOpen(card.id))}
        onKeyDown={(e) => {
          if (e.key === 'x') {
            e.preventDefault();
            onToggleSelect(card.id);
          }
        }}
        aria-label={`${TYPE_LABEL[card.type]}: ${label}${processing ? ' (still being read)' : ''}`}
        aria-describedby={`meta-${card.id}`}
      />
      <label class="card__select" title="Select (X)">
        <input type="checkbox" checked={selected} onChange={() => onToggleSelect(card.id)} aria-label={`Select ${label}`} />
        <span aria-hidden="true">
          <Icon name="check" size="sm" />
        </span>
      </label>
      <span id={`meta-${card.id}`} class="visually-hidden">
        Saved {relativeDate(card.createdAt)}. {card.tags.map((t) => t.label).join(', ')}
      </span>
      {processing && <span class="card__progress" aria-hidden="true" />}
    </article>
  );
});

function Body({ card }: { card: CardModel }) {
  switch (card.type) {
    case 'image':
      return <ImageBody card={card} />;
    case 'link':
      return <LinkBody card={card} />;
    case 'note':
      return <NoteBody card={card} />;
    case 'quote':
      return <QuoteBody card={card} />;
    case 'pdf':
      return <PdfBody card={card} />;
  }
}

export function Picture({ src, ratio, alt, sizes, eager }: { src?: string; ratio: number; alt: string; sizes?: string; eager?: boolean }) {
  const url = useAssetUrl(src);
  return (
    <div class="picture" style={{ aspectRatio: String(ratio) }}>
      {url && (
        <img
          src={url}
          srcset={src ? srcSetFor(src) : undefined}
          sizes={sizes ?? '(max-width: 560px) 50vw, 320px'}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={(e) => (e.currentTarget as HTMLImageElement).classList.add('is-loaded')}
        />
      )}
    </div>
  );
}

function ImageBody({ card }: { card: ImageCard }) {
  return (
    <div class="card__image" style={{ '--tint': card.dominantColors[0] ?? 'var(--wash)' }}>
      <Picture src={card.src} ratio={card.ratio} alt={card.alt} />
      <div class="card__veil" aria-hidden="true">
        <TagLine card={card} />
      </div>
    </div>
  );
}

function LinkBody({ card }: { card: LinkCard }) {
  const hasThumb = Boolean(card.thumbnail);
  const ratio = Math.min(1.9, Math.max(0.8, card.thumbnailRatio ?? 1.5));
  const facts = [card.kind === 'product' || card.kind === 'page' || card.kind === 'article' ? null : capitalise(card.kind), ...(card.facts ?? [])].filter(Boolean);
  return (
    <div class={`card__link${hasThumb ? '' : ' card__link--bare'}`}>
      {hasThumb && (
        <div class="card__thumb" style={{ '--tint': card.dominantColors?.[0] ?? 'var(--wash)' }}>
          <Picture src={card.thumbnail} ratio={ratio} alt="" />
          {card.kind === 'video' && (
            <span class="card__play" aria-hidden="true">
              <Icon name="play" />
            </span>
          )}
        </div>
      )}
      <div class="card__text">
        <h3 class="card__title">{card.title || card.url}</h3>
        <p class="card__domain">
          {card.domain}
          {facts.length > 0 && <span class="card__facts"> · {facts.join(' · ')}</span>}
        </p>
        {card.price && <p class="card__price tabular">{card.price}</p>}
        <TagLine card={card} />
      </div>
    </div>
  );
}

function NoteBody({ card }: { card: NoteCard }) {
  // The first line is shown as the title; the rest as a gently clipped page.
  const [first, ...rest] = card.body.split('\n');
  const body = first.startsWith('#') ? rest.join('\n') : card.body;
  return (
    <div class="card__note">
      {first.startsWith('#') && <h3 class="card__title">{first.replace(/^#+\s*/, '')}</h3>}
      <div class="card__prose prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
      <TagLine card={card} />
    </div>
  );
}

function QuoteBody({ card }: { card: QuoteCard }) {
  const long = card.text.length > 110;
  return (
    <figure class={`card__quote${long ? ' card__quote--long' : ''}`}>
      <blockquote>
        <p>{card.text}</p>
      </blockquote>
      {card.source && <figcaption>{card.source}</figcaption>}
    </figure>
  );
}

function PdfBody({ card }: { card: PdfCard }) {
  return (
    <div class="card__pdf">
      <div class="card__sheet">
        {card.thumbnail ? (
          <Picture src={card.thumbnail} ratio={card.thumbnailRatio ?? 0.77} alt="" />
        ) : (
          <div class="card__sheet-blank" style={{ aspectRatio: '0.77' }}>
            <Icon name="file" />
          </div>
        )}
      </div>
      <div class="card__text">
        <h3 class="card__title">{card.title || card.fileName}</h3>
        <p class="card__domain">
          PDF{card.pages ? <span class="tabular"> · {card.pages} {card.pages === 1 ? 'page' : 'pages'}</span> : null}
        </p>
        <TagLine card={card} />
      </div>
    </div>
  );
}

/** Quiet tag line. While processing it holds the space the tags will take. */
function TagLine({ card }: { card: CardModel }) {
  if (card.status === 'processing') return <p class="card__tags card__tags--pending">Reading…</p>;
  if (!card.tags.length) return null;
  return (
    <p class="card__tags">
      {card.tags.slice(0, 3).map((t, i) => (
        <span key={t.label} class={`card__tag card__tag--${t.source}`}>
          {i > 0 && <span aria-hidden="true"> · </span>}
          {t.label}
        </span>
      ))}
    </p>
  );
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Height guesses used before a card is measured; close guesses mean less movement. */
export function estimateCardHeight(card: CardModel, w: number): number {
  switch (card.type) {
    case 'image':
      return w / card.ratio;
    case 'link':
      return (card.thumbnail ? w / Math.min(1.9, Math.max(0.8, card.thumbnailRatio ?? 1.5)) : 0) + 96 + (card.title.length > 32 ? 24 : 0);
    case 'note':
      return Math.min(380, 120 + card.body.length * 0.5);
    case 'quote':
      return 80 + card.text.length * (w < 220 ? 1.3 : 0.75);
    case 'pdf':
      return w * 1.15 + 80;
  }
}
