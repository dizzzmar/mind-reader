import { COLOR_FAMILIES } from '../lib/color/palette';
import { cards, clearSearch, createSpace, filters, notify, parsedQuery, query, results } from '../lib/store';
import { navigate } from '../lib/router';
import { saveOpen } from '../lib/ui';
import { formatRange } from '../lib/util';
import { CardGrid } from '../components/CardGrid';
import { Icon } from '../components/Icon';
import { TYPE_FILTERS } from '../components/Search';
import { loadSampleArchive } from '../lib/store';
import './views.css';

export function Everything() {
  const q = parsedQuery.value;
  const list = results.value;

  if (!cards.value.length) return <EmptyArchive />;

  return (
    <main id="main" tabIndex={-1} class="view">
      <h1 class="visually-hidden">Everything</h1>
      {!q.empty && <Understood count={list.length} />}
      {list.length ? <CardGrid cards={list} label={q.empty ? 'All saved cards' : 'Search results'} /> : <NoResults />}
    </main>
  );
}

/**
 * Says back what the search understood (“blue · images · last week”), so the
 * associative search never feels like a black box. Each part can be dropped.
 */
function Understood({ count }: { count: number }) {
  const q = parsedQuery.value;
  const f = filters.value;
  const removeTerm = (term: string) => {
    query.value = query.value
      .split(/\s+/)
      .filter((w) => w.toLowerCase() !== term)
      .join(' ');
  };
  const removeDate = () => {
    if (!q.date) return;
    query.value = query.value.replace(new RegExp(q.date.phrase, 'i'), '').replace(/\s+/g, ' ').trim();
  };
  const saveSmart = () => {
    const name = query.value.trim() || [...f.colors, ...f.types].join(' ');
    const space = createSpace({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      kind: 'smart',
      query: [query.value.trim(), ...f.types.map((t) => `type:${t}`), ...f.colors.map((c) => `color:${c}`)].filter(Boolean).join(' '),
    });
    notify(`“${space.name}” will keep itself up to date`, { label: 'Open', run: () => navigate({ name: 'space', id: space.id }) });
  };

  return (
    <div class="understood" aria-live="polite">
      <p class="understood__count tabular">
        {count === 0 ? 'Nothing' : count === 1 ? '1 card' : `${count} cards`}
      </p>
      <ul class="understood__parts" role="list" aria-label="Searching for">
        {q.terms.map((t) => (
          <li key={t}>
            <button type="button" class="part" onClick={() => removeTerm(t)} title="Remove from search">
              “{t}” <Icon name="close" size="sm" />
            </button>
          </li>
        ))}
        {q.types.map((t) => (
          <li key={t}>
            <button type="button" class="part" onClick={() => (filters.value = { ...f, types: f.types.filter((x) => x !== t) })} title="Remove filter">
              {TYPE_FILTERS.find((x) => x.type === t)?.label ?? t} <Icon name="close" size="sm" />
            </button>
          </li>
        ))}
        {q.colors.map((c) => (
          <li key={c}>
            <button type="button" class="part" onClick={() => (filters.value = { ...f, colors: f.colors.filter((x) => x !== c) })} title="Remove filter">
              <span class="part__dot" style={{ background: COLOR_FAMILIES.find((x) => x.name === c)?.swatch }} />
              {c} <Icon name="close" size="sm" />
            </button>
          </li>
        ))}
        {q.date && (
          <li>
            <button type="button" class="part" onClick={removeDate} title="Remove date">
              {q.date.phrase} <span class="part__aside">{formatRange(q.date.from, q.date.to)}</span> <Icon name="close" size="sm" />
            </button>
          </li>
        )}
      </ul>
      {count > 0 && (
        <button type="button" class="btn btn--quiet understood__save" onClick={saveSmart} title="Save this search as a Smart Space">
          <Icon name="layers" size="sm" /> Keep as a smart space
        </button>
      )}
    </div>
  );
}

function NoResults() {
  const q = parsedQuery.value;
  return (
    <section class="empty" aria-labelledby="empty-title">
      <h2 id="empty-title" class="empty__title">
        Nothing here matches, yet.
      </h2>
      <p class="empty__text">
        {q.date && !q.terms.length
          ? 'Nothing was saved in that period. '
          : q.terms.length > 1
            ? 'Every word has to match. Fewer words usually find more. '
            : 'Search looks through titles, tags, websites, text and colours. '}
        You can drop any part of the search above.
      </p>
      <div class="empty__actions">
        <button type="button" class="btn" onClick={clearSearch}>
          Show everything
        </button>
        {query.value.trim() && (
          <button type="button" class="btn btn--quiet" onClick={() => (saveOpen.value = true)}>
            <Icon name="plus" size="sm" /> Save something new
          </button>
        )}
      </div>
    </section>
  );
}

function EmptyArchive() {
  return (
    <main id="main" tabIndex={-1} class="view">
      <section class="empty empty--start" aria-labelledby="start-title">
        <h1 id="start-title" class="empty__title">
          A quiet place for things you want to keep.
        </h1>
        <p class="empty__text">
          Paste a link anywhere on this page, press <kbd>N</kbd> to write a note, or drop an image or a PDF. Mind Reader tags it for you, so
          you never have to file anything.
        </p>
        <div class="empty__actions">
          <button type="button" class="btn btn--solid" onClick={() => (saveOpen.value = true)}>
            <Icon name="plus" size="sm" /> Save your first thing
          </button>
          <button type="button" class="btn btn--quiet" onClick={() => void loadSampleArchive()}>
            Bring back the sample cards
          </button>
        </div>
      </section>
    </main>
  );
}
