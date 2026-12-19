import { useComputed } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { resolveUrl } from '../lib/assets';
import { colorFamily } from '../lib/color/palette';
import { isTyping, useModalDialog } from '../lib/hooks';
import { renderMarkdown } from '../lib/markdown';
import { sameVibe } from '../lib/search/vibe';
import {
  addTag,
  addToSpace,
  allTags,
  cards,
  createSpace,
  deleteCards,
  filters,
  openCard,
  openCardId,
  query,
  removeFromSpace,
  removeTag,
  results,
  spaceCards,
  spaces,
} from '../lib/store';
import { navigate } from '../lib/router';
import type { Card } from '../lib/types';
import { cardColors, TYPE_LABEL } from '../lib/types';
import { focusId, readerId } from '../lib/ui';
import { formatDate, readingMinutes, relativeDate } from '../lib/util';
import { Picture } from './Card';
import { Icon } from './Icon';
import './detail.css';

/** Brief §4: the opened card, with enlarged content, tags, date saved and the original link. */
export function DetailPanel() {
  const card = openCard.value;
  const close = () => (openCardId.value = null);
  const ref = useModalDialog(Boolean(card), close);
  const body = useRef<HTMLDivElement>(null);

  // ← → move through the current results without closing.
  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const list = results.value;
      const i = list.findIndex((c) => c.id === card.id);
      const next = list[i + (e.key === 'ArrowRight' ? 1 : -1)];
      if (next) {
        e.preventDefault();
        openCardId.value = next.id;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card?.id]);

  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [card?.id]);

  return (
    <dialog ref={ref} class="detail" aria-labelledby="detail-title">
      {card && (
        <div class="detail__inner" key={card.id}>
          <div class="detail__bar">
            <p class="detail__kind">
              {TYPE_LABEL[card.type]} <span aria-hidden="true">·</span>{' '}
              <time dateTime={new Date(card.createdAt).toISOString()} title={formatDate(card.createdAt)}>
                {relativeDate(card.createdAt)}
              </time>
            </p>
            <div class="detail__actions">
              <Actions card={card} />
              <button type="button" class="icon-btn" onClick={() => deleteCards([card.id])} title="Remove from archive">
                <Icon name="trash" />
                <span class="visually-hidden">Remove from archive</span>
              </button>
              <button type="button" class="icon-btn" onClick={close} title="Close (Esc)">
                <Icon name="close" />
                <span class="visually-hidden">Close</span>
              </button>
            </div>
          </div>

          <div class="detail__scroll" ref={body}>
            <Summary card={card} />
            <Content card={card} />
            <Tags card={card} />
            <Colours card={card} />
            <Spaces card={card} />
            <Facts card={card} />
            <SameVibe card={card} />
          </div>
        </div>
      )}
    </dialog>
  );
}

function Actions({ card }: { card: Card }) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  useEffect(() => {
    if (card.type === 'pdf') resolveUrl(card.src).then(setPdfUrl);
  }, [card]);

  if (card.type === 'note')
    return (
      <button type="button" class="btn btn--quiet" onClick={() => (focusId.value = card.id)}>
        <Icon name="pen" size="sm" /> Focus
      </button>
    );
  if (card.type === 'link')
    return (
      <>
        <button type="button" class="btn btn--quiet" onClick={() => (readerId.value = card.id)}>
          <Icon name="book" size="sm" /> Read
        </button>
        <a class="icon-btn" href={card.url} target="_blank" rel="noopener noreferrer" title="Open original">
          <Icon name="external" />
          <span class="visually-hidden">Open original (new tab)</span>
        </a>
      </>
    );
  if (card.type === 'pdf' && pdfUrl)
    return (
      <a class="btn btn--quiet" href={pdfUrl} target="_blank" rel="noopener noreferrer">
        <Icon name="external" size="sm" /> Open PDF
      </a>
    );
  return null;
}

function Summary({ card }: { card: Card }) {
  if (card.status === 'processing')
    return (
      <p class="detail__summary is-pending" aria-live="polite">
        <Icon name="spark" size="sm" /> Reading this…
      </p>
    );
  if (!card.summary) return null;
  return (
    <section class="detail__summary" aria-label="Summary">
      <Icon name="spark" size="sm" />
      <p>{card.summary}</p>
    </section>
  );
}

function Content({ card }: { card: Card }) {
  switch (card.type) {
    case 'image':
      return (
        <div class="detail__content">
          <div class="detail__media" style={{ '--tint': card.dominantColors[0] }}>
            <Picture src={card.src} ratio={card.ratio} alt={card.alt} sizes="(max-width: 700px) 100vw, 640px" eager />
          </div>
          <h2 id="detail-title" class="detail__title">
            {card.title || card.alt}
          </h2>
          {card.textInImage && (
            <p class="detail__ocr">
              <span>Text in image</span> {card.textInImage}
            </p>
          )}
        </div>
      );
    case 'link':
      return (
        <div class="detail__content">
          {card.thumbnail && (
            <div class="detail__media" style={{ '--tint': card.dominantColors?.[0] }}>
              <Picture src={card.thumbnail} ratio={Math.max(1.2, card.thumbnailRatio ?? 1.5)} alt="" sizes="(max-width: 700px) 100vw, 640px" eager />
            </div>
          )}
          <h2 id="detail-title" class="detail__title">
            {card.title || card.url}
          </h2>
          <p class="detail__facts tabular">
            {card.domain}
            {[card.price, ...(card.facts ?? [])].filter(Boolean).map((f) => (
              <span key={f}> · {f}</span>
            ))}
          </p>
          {card.readableText && (
            <div class="detail__excerpt prose">
              {card.readableText
                .split(/\n\n+/)
                // The summary already says the opening: show what comes after it.
                .filter((p) => !card.summary || !p.includes(card.summary.replace(/…$/, '').slice(0, 40)))
                .slice(0, 2)
                .map((p) => (
                  <p key={p}>{p}</p>
                ))}
              <button type="button" class="link-btn" onClick={() => (readerId.value = card.id)}>
                Continue in reader mode · {readingMinutes(card.readableText)} min
              </button>
            </div>
          )}
        </div>
      );
    case 'note':
      return (
        <div class="detail__content detail__paper">
          <h2 id="detail-title" class="visually-hidden">
            {card.title}
          </h2>
          <div class="prose detail__note" dangerouslySetInnerHTML={{ __html: renderMarkdown(card.body) }} />
        </div>
      );
    case 'quote':
      return (
        <figure class="detail__content detail__quote">
          <blockquote>
            <p id="detail-title">{card.text}</p>
          </blockquote>
          {card.source && <figcaption>{card.source}</figcaption>}
        </figure>
      );
    case 'pdf':
      return (
        <div class="detail__content">
          {card.thumbnail && (
            <div class="detail__sheet">
              <Picture src={card.thumbnail} ratio={card.thumbnailRatio ?? 0.77} alt={`First page of ${card.fileName}`} eager />
            </div>
          )}
          <h2 id="detail-title" class="detail__title">
            {card.title || card.fileName}
          </h2>
          {card.text && <p class="detail__excerpt-plain">{card.text.slice(0, 600)}{card.text.length > 600 ? '…' : ''}</p>}
        </div>
      );
  }
}

function Tags({ card }: { card: Card }) {
  const [draft, setDraft] = useState('');
  const auto = card.tags.filter((t) => t.source === 'auto');
  const manual = card.tags.filter((t) => t.source === 'manual');
  const findTag = (label: string) => {
    query.value = label;
    filters.value = { types: [], colors: [] };
    openCardId.value = null;
    navigate({ name: 'everything' });
  };

  return (
    <section class="detail__section" aria-labelledby="tags-title">
      <h3 id="tags-title" class="detail__label">
        Tags
      </h3>
      <ul class="tags" role="list">
        {auto.map((t) => (
          <li key={t.label} class="tag tag--auto">
            <button type="button" class="tag__find" onClick={() => findTag(t.label)} title={`Find everything tagged “${t.label}”`}>
              <Icon name="spark" size="sm" />
              {t.label}
              <span class="visually-hidden"> (added automatically)</span>
            </button>
            <button type="button" class="tag__remove" onClick={() => removeTag(card.id, t.label)}>
              <Icon name="close" size="sm" />
              <span class="visually-hidden">Remove tag {t.label}</span>
            </button>
          </li>
        ))}
        {manual.map((t) => (
          <li key={t.label} class="tag tag--manual">
            <button type="button" class="tag__find" onClick={() => findTag(t.label)} title={`Find everything tagged “${t.label}”`}>
              {t.label}
              <span class="visually-hidden"> (your tag)</span>
            </button>
            <button type="button" class="tag__remove" onClick={() => removeTag(card.id, t.label)}>
              <Icon name="close" size="sm" />
              <span class="visually-hidden">Remove tag {t.label}</span>
            </button>
          </li>
        ))}
        <li class="tag-add">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addTag([card.id], draft);
              setDraft('');
            }}
          >
            <label for="tag-input" class="visually-hidden">
              Add a tag
            </label>
            <input
              id="tag-input"
              list="tag-suggestions"
              placeholder="Add a tag"
              value={draft}
              onInput={(e) => setDraft(e.currentTarget.value)}
              enterKeyHint="done"
            />
          </form>
        </li>
      </ul>
      <datalist id="tag-suggestions">
        {allTags.value.slice(0, 40).map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      {auto.length > 0 && (
        <p class="detail__hint">
          <Icon name="spark" size="sm" /> Suggested automatically. Yours are outlined, and adding one never removes these.
        </p>
      )}
    </section>
  );
}

function Colours({ card }: { card: Card }) {
  const colors = cardColors(card).slice(0, 5);
  if (!colors.length) return null;
  return (
    <section class="detail__section" aria-labelledby="colours-title">
      <h3 id="colours-title" class="detail__label">
        Colours
      </h3>
      <div class="palette">
        {colors.map((hex) => {
          const family = colorFamily(hex);
          return (
            <button
              key={hex}
              type="button"
              class="palette__chip"
              style={{ background: hex }}
              title={`Find ${family} things`}
              onClick={() => {
                query.value = '';
                filters.value = { types: [], colors: [family] };
                openCardId.value = null;
                navigate({ name: 'everything' });
              }}
            >
              <span class="visually-hidden">Find {family} things</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Spaces({ card }: { card: Card }) {
  const manualSpaces = useComputed(() => spaces.value.filter((s) => s.kind === 'manual'));
  const memberOf = useComputed(() => spaces.value.filter((s) => spaceCards(s, [card]).length > 0));
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');

  return (
    <section class="detail__section" aria-labelledby="spaces-title">
      <h3 id="spaces-title" class="detail__label">
        Spaces
      </h3>
      <div class="detail__spaces">
        {memberOf.value.map((s) => (
          <span key={s.id} class="space-pill">
            <a href={`#/spaces/${s.id}`} onClick={() => (openCardId.value = null)}>
              {s.name}
            </a>
            {s.kind === 'manual' && s.cardIds.includes(card.id) && (
              <button type="button" onClick={() => removeFromSpace(s.id, card.id)}>
                <Icon name="close" size="sm" />
                <span class="visually-hidden">Remove from {s.name}</span>
              </button>
            )}
          </span>
        ))}
        {naming ? (
          <form
            class="space-new"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              createSpace({ name: name.trim(), kind: 'manual', cardIds: [card.id] });
              setName('');
              setNaming(false);
            }}
          >
            <label for="new-space" class="visually-hidden">
              Name of the new space
            </label>
            <input id="new-space" class="input" placeholder="Name the space" value={name} onInput={(e) => setName(e.currentTarget.value)} autoFocus />
            <button type="submit" class="btn">
              Create
            </button>
          </form>
        ) : (
          <label class="space-add">
            <span class="visually-hidden">Add to a space</span>
            <select
              value=""
              onChange={(e) => {
                const v = e.currentTarget.value;
                if (v === '__new') setNaming(true);
                else if (v) addToSpace(v, [card.id]);
                e.currentTarget.value = '';
              }}
            >
              <option value="">{memberOf.value.length ? 'Add to another space…' : 'Add to a space…'}</option>
              {manualSpaces.value
                .filter((s) => !s.cardIds.includes(card.id))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              <option value="__new">New space…</option>
            </select>
          </label>
        )}
      </div>
    </section>
  );
}

function Facts({ card }: { card: Card }) {
  return (
    <section class="detail__section" aria-labelledby="facts-title">
      <h3 id="facts-title" class="detail__label">
        Details
      </h3>
      <dl class="facts">
        <div>
          <dt>Saved</dt>
          <dd>{formatDate(card.createdAt)}</dd>
        </div>
        {card.type === 'link' && (
          <div>
            <dt>Original</dt>
            <dd>
              <a href={card.url} target="_blank" rel="noopener noreferrer">
                {card.url.replace(/^https?:\/\/(www\.)?/, '')}
              </a>
            </dd>
          </div>
        )}
        {card.type === 'image' && card.credit && (
          <div>
            <dt>Photo</dt>
            <dd>
              <a href={card.credit.source} target="_blank" rel="noopener noreferrer">
                {card.credit.author} on Unsplash
              </a>
            </dd>
          </div>
        )}
        {card.type === 'image' && /^https?:/.test(card.src) && (
          <div>
            <dt>Original</dt>
            <dd>
              <a href={card.src} target="_blank" rel="noopener noreferrer">
                {card.src.replace(/^https?:\/\//, '')}
              </a>
            </dd>
          </div>
        )}
        {card.type === 'pdf' && (
          <div>
            <dt>File</dt>
            <dd>
              {card.fileName}
              {card.pages ? ` · ${card.pages} ${card.pages === 1 ? 'page' : 'pages'}` : ''}
            </dd>
          </div>
        )}
        {card.type === 'quote' && card.source && (
          <div>
            <dt>Source</dt>
            <dd>{card.source}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

function SameVibe({ card }: { card: Card }) {
  const similar = useComputed(() => sameVibe(card, cards.value, 6));
  if (!similar.value.length) return null;
  return (
    <section class="detail__section" aria-labelledby="vibe-title">
      <h3 id="vibe-title" class="detail__label">
        Same vibe
      </h3>
      <ul class="vibe" role="list">
        {similar.value.map((c) => (
          <li key={c.id}>
            <button type="button" class="vibe__item" onClick={() => (openCardId.value = c.id)}>
              <MiniCard card={c} />
              <span class="visually-hidden">Open {c.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A tiny stand-in for a card, used in “Same vibe” and space covers. */
export function MiniCard({ card }: { card: Card }) {
  const thumb = card.type === 'image' ? card.src : card.type === 'link' || card.type === 'pdf' ? card.thumbnail : undefined;
  if (thumb) {
    const colors = cardColors(card);
    return (
      <span class="mini" style={{ '--tint': colors[0] ?? 'var(--wash)' }}>
        <Picture src={thumb} ratio={1} alt="" sizes="120px" />
      </span>
    );
  }
  return (
    <span class={`mini mini--text mini--${card.type}`} aria-hidden="true">
      {card.type === 'quote' ? `“${card.text}”` : card.title}
    </span>
  );
}
