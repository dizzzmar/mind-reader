import { useEffect, useRef, useState } from 'preact/hooks';
import { Picture } from '../components/Card';
import { Icon } from '../components/Icon';
import { isTyping } from '../lib/hooks';
import { renderMarkdown } from '../lib/markdown';
import { navigate } from '../lib/router';
import { cards, deleteCards, markSurfaced, openCardId } from '../lib/store';
import type { Card } from '../lib/types';
import { DAY } from '../lib/util';
import './serendipity.css';

/**
 * Weighted random pick (brief §5.6): the older a card, the likelier it is to
 * come back. Cards kept in the last two weeks rest, and nothing repeats
 * within a session until everything has been seen.
 */
export function pickCard(all: readonly Card[], seen: ReadonlySet<string>, now = Date.now(), rand = Math.random): Card | null {
  let pool = all.filter((c) => !seen.has(c.id) && !(c.surfacedAt && now - c.surfacedAt < 14 * DAY));
  if (!pool.length) pool = all.filter((c) => !seen.has(c.id));
  if (!pool.length) pool = [...all];
  if (!pool.length) return null;
  const weights = pool.map((c) => Math.pow(1 + (now - c.createdAt) / DAY, 0.85));
  let r = rand() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function whenSaved(ts: number): string {
  const days = Math.floor((Date.now() - ts) / DAY);
  if (days < 1) return 'You saved this today.';
  if (days < 14) return `You saved this ${days === 1 ? 'yesterday' : `${days} days ago`}.`;
  if (days < 60) return `You saved this ${Math.round(days / 7)} weeks ago.`;
  const month = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(ts);
  return `You saved this in ${month}.`;
}

export function Serendipity() {
  const seen = useRef(new Set<string>());
  const [current, setCurrent] = useState<Card | null>(() => pickCard(cards.value, seen.current));
  const keepBtn = useRef<HTMLButtonElement>(null);
  const exit = () => navigate({ name: 'everything' });

  const next = () => {
    if (current) seen.current.add(current.id);
    setCurrent(pickCard(cards.value.filter((c) => c.id !== current?.id), seen.current));
  };
  const keep = () => {
    if (current) markSurfaced(current.id);
    next();
  };
  const letGo = () => {
    if (current) deleteCards([current.id]);
    next();
  };

  useEffect(() => {
    // Keyboard users land on Keep; the ring only shows if they arrived by keyboard.
    keepBtn.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || openCardId.value) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') exit();
      else if (k === 'k' || k === 'arrowright') keep();
      else if (k === 'd' || k === 'backspace') letGo();
      else if (k === 'o' && current) openCardId.value = current.id;
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <main id="main" tabIndex={-1} class="serendipity" aria-labelledby="serendipity-title">
      <div class="serendipity__top">
        <h1 id="serendipity-title" class="serendipity__name">
          Serendipity
        </h1>
        <button type="button" class="icon-btn" onClick={exit} title="Back to everything (Esc)">
          <Icon name="close" />
          <span class="visually-hidden">Back to everything</span>
        </button>
      </div>

      {current ? (
        <>
          <div class="serendipity__stage" key={current.id} aria-live="polite">
            <Stage card={current} />
          </div>
          <div class="serendipity__foot">
            <p class="serendipity__when">{whenSaved(current.createdAt)}</p>
            <div class="serendipity__actions">
              <button type="button" class="btn btn--quiet" onClick={letGo} aria-keyshortcuts="D">
                Let it go <kbd aria-hidden="true">D</kbd>
              </button>
              <button type="button" class="btn btn--quiet" onClick={() => (openCardId.value = current.id)} aria-keyshortcuts="O">
                Look closer
              </button>
              <button ref={keepBtn} type="button" class="btn btn--solid" onClick={keep} aria-keyshortcuts="K">
                Keep <kbd aria-hidden="true">K</kbd>
              </button>
            </div>
          </div>
        </>
      ) : (
        <div class="serendipity__stage">
          <p class="serendipity__quiet">Nothing to rediscover yet. Save a few things and come back another day.</p>
        </div>
      )}
    </main>
  );
}

function Stage({ card }: { card: Card }) {
  switch (card.type) {
    case 'image':
      return (
        <figure class="stage-image" style={{ '--ratio': card.ratio }}>
          <Picture src={card.src} ratio={card.ratio} alt={card.alt} sizes="90vw" eager />
        </figure>
      );
    case 'quote':
      return (
        <figure class="stage-quote">
          <blockquote>
            <p>{card.text}</p>
          </blockquote>
          {card.source && <figcaption>{card.source}</figcaption>}
        </figure>
      );
    case 'note':
      return <article class="stage-note prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(card.body) }} />;
    case 'link':
      return (
        <article class="stage-link">
          {card.thumbnail && (
            <div class="stage-link__media">
              <Picture src={card.thumbnail} ratio={card.thumbnailRatio ?? 1.5} alt="" sizes="(max-width: 700px) 90vw, 36rem" eager />
            </div>
          )}
          <h2 class="stage-link__title">{card.title}</h2>
          <p class="stage-link__domain">
            <a href={card.url} target="_blank" rel="noopener noreferrer">
              {card.domain}
            </a>
          </p>
        </article>
      );
    case 'pdf':
      return (
        <article class="stage-link">
          {card.thumbnail && (
            <div class="stage-pdf">
              <Picture src={card.thumbnail} ratio={card.thumbnailRatio ?? 0.77} alt="" sizes="22rem" eager />
            </div>
          )}
          <h2 class="stage-link__title">{card.title || card.fileName}</h2>
        </article>
      );
  }
}
