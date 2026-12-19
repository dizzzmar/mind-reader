import { useComputed } from '@preact/signals';
import { useState } from 'preact/hooks';
import { CardGrid } from '../components/CardGrid';
import { MiniCard } from '../components/DetailPanel';
import { Icon } from '../components/Icon';
import { href, navigate } from '../lib/router';
import { allTags, cards, createSpace, deleteSpace, spaceCards, spaces, updateSpace } from '../lib/store';
import type { Space } from '../lib/types';
import './views.css';

/** Spaces are optional (brief §5.5): the page explains them and never insists. */
export function SpacesView() {
  const [creating, setCreating] = useState(false);
  const list = spaces.value;

  return (
    <main id="main" tabIndex={-1} class="view view--spaces">
      <div class="view__head">
        <h1 class="view__title">Spaces</h1>
        <p class="view__lede">
          Optional collections. A space gathers cards you pick or everything with a tag; a smart space keeps a search and fills itself.
        </p>
        {!creating && (
          <button type="button" class="btn" onClick={() => setCreating(true)}>
            <Icon name="plus" size="sm" /> New space
          </button>
        )}
      </div>

      {creating && <SpaceForm onDone={() => setCreating(false)} />}

      {list.length ? (
        <ul class="spaces" role="list">
          {list.map((s) => (
            <li key={s.id}>
              <SpaceTile space={s} />
            </li>
          ))}
        </ul>
      ) : (
        !creating && (
          <section class="empty">
            <p class="empty__text">No spaces yet, and that is fine. Everything is always one search away.</p>
          </section>
        )
      )}
    </main>
  );
}

function SpaceTile({ space }: { space: Space }) {
  const items = useComputed(() => spaceCards(space, cards.value));
  const cover = items.value.slice(0, 4);
  return (
    <a class="space-tile" href={href({ name: 'space', id: space.id })}>
      <span class={`space-tile__cover space-tile__cover--${Math.max(1, cover.length)}`} aria-hidden="true">
        {cover.length ? cover.map((c) => <MiniCard key={c.id} card={c} />) : <span class="mini" />}
      </span>
      <span class="space-tile__name">{space.name}</span>
      <span class="space-tile__kind">{describe(space)}</span>
    </a>
  );
}

function describe(space: Space): string {
  if (space.kind === 'smart') return `Smart · “${space.query}”`;
  if (space.tag) return `Everything tagged “${space.tag}”${space.cardIds.length ? ', plus picks' : ''}`;
  return 'Hand-picked';
}

function SpaceForm({ onDone, space }: { onDone: () => void; space?: Space }) {
  const [name, setName] = useState(space?.name ?? '');
  const [kind, setKind] = useState<Space['kind']>(space?.kind ?? 'manual');
  const [rule, setRule] = useState(space ? (space.kind === 'smart' ? (space.query ?? '') : (space.tag ?? '')) : '');

  return (
    <form
      class="space-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        const fields = kind === 'smart' ? { query: rule.trim(), tag: undefined } : { tag: rule.trim() || undefined, query: undefined };
        if (space) updateSpace(space.id, { name: name.trim(), kind, ...fields });
        else {
          const created = createSpace({ name: name.trim(), kind, ...fields });
          navigate({ name: 'space', id: created.id });
        }
        onDone();
      }}
    >
      <label class="field">
        <span class="field__label">Name</span>
        <input class="input" value={name} onInput={(e) => setName(e.currentTarget.value)} placeholder="Kitchen, Lisbon, Calm blues…" autoFocus required />
      </label>
      <fieldset class="field">
        <legend class="field__label">Fills with</legend>
        <div class="segmented segmented--wide">
          <label class="segmented__option">
            <input type="radio" name="kind" checked={kind === 'manual'} onChange={() => setKind('manual')} />
            <span>Cards I add, or a tag</span>
          </label>
          <label class="segmented__option">
            <input type="radio" name="kind" checked={kind === 'smart'} onChange={() => setKind('smart')} />
            <span>A saved search</span>
          </label>
        </div>
      </fieldset>
      <label class="field">
        <span class="field__label">{kind === 'smart' ? 'Search' : 'Tag (optional)'}</span>
        <input
          class="input"
          list={kind === 'manual' ? 'space-tags' : undefined}
          value={rule}
          onInput={(e) => setRule(e.currentTarget.value)}
          placeholder={kind === 'smart' ? 'e.g. blue images this year' : 'e.g. travel'}
          required={kind === 'smart'}
        />
        <datalist id="space-tags">
          {allTags.value.slice(0, 40).map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <span class="field__help">
          {kind === 'smart'
            ? 'Anything you save later that matches this search appears here on its own.'
            : 'Add cards from their detail panel or by selecting several. A tag brings in every card that has it.'}
        </span>
      </label>
      <div class="space-form__actions">
        <button type="button" class="btn btn--quiet" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" class="btn btn--solid">
          {space ? 'Save changes' : 'Create space'}
        </button>
      </div>
    </form>
  );
}

export function SpaceView({ id }: { id: string }) {
  const space = spaces.value.find((s) => s.id === id);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const items = useComputed(() => (space ? spaceCards(space, cards.value) : []));

  if (!space)
    return (
      <main id="main" tabIndex={-1} class="view">
        <section class="empty">
          <h1 class="empty__title">This space no longer exists.</h1>
          <p class="empty__text">
            Its cards are still in <a href="#/">Everything</a>.
          </p>
        </section>
      </main>
    );

  return (
    <main id="main" tabIndex={-1} class="view">
      <div class="view__head">
        <a class="view__back" href={href({ name: 'spaces' })}>
          <Icon name="arrowLeft" size="sm" /> Spaces
        </a>
        <h1 class="view__title">{space.name}</h1>
        <p class="view__lede">{describe(space)}</p>
        <div class="view__tools">
          <button type="button" class="btn btn--quiet" onClick={() => setEditing(!editing)} aria-expanded={editing}>
            <Icon name="pen" size="sm" /> Edit
          </button>
          {confirm ? (
            <span class="view__confirm" role="alert">
              Remove this space? Its cards stay in your archive.
              <button type="button" class="btn btn--quiet" onClick={() => setConfirm(false)}>
                Keep
              </button>
              <button
                type="button"
                class="btn btn--danger"
                onClick={() => {
                  deleteSpace(space.id);
                  navigate({ name: 'spaces' });
                }}
              >
                Remove space
              </button>
            </span>
          ) : (
            <button type="button" class="btn btn--quiet" onClick={() => setConfirm(true)}>
              <Icon name="trash" size="sm" /> Remove
            </button>
          )}
        </div>
      </div>
      {editing && <SpaceForm space={space} onDone={() => setEditing(false)} />}
      {items.value.length ? (
        <CardGrid cards={items.value} label={`Cards in ${space.name}`} />
      ) : (
        <section class="empty">
          <p class="empty__text">
            {space.kind === 'smart'
              ? 'Nothing matches this search yet. It will fill as you save.'
              : 'Empty for now. Open any card and choose “Add to a space”, or select several cards with Shift-click.'}
          </p>
        </section>
      )}
    </main>
  );
}
