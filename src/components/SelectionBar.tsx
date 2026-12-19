import { useState } from 'preact/hooks';
import { addTag, addToSpace, allTags, createSpace, deleteCards, notify, selection, spaces } from '../lib/store';
import { Icon } from './Icon';
import './selection.css';

/** Bulk actions (bonus): tag, add to a space or remove several cards at once. */
export function SelectionBar() {
  const ids = selection.value;
  const [tag, setTag] = useState('');
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  if (!ids.size) return null;
  const clear = () => (selection.value = new Set());

  return (
    <div class="selection" role="region" aria-label="Selected cards">
      <p class="selection__count tabular" aria-live="polite">
        {ids.size} selected
      </p>
      <form
        class="selection__tag"
        onSubmit={(e) => {
          e.preventDefault();
          if (!tag.trim()) return;
          addTag(ids, tag);
          notify(`Tagged ${ids.size === 1 ? '1 card' : `${ids.size} cards`} “${tag.trim().toLowerCase()}”`);
          setTag('');
        }}
      >
        <Icon name="tag" size="sm" />
        <label for="bulk-tag" class="visually-hidden">
          Tag the selected cards
        </label>
        <input id="bulk-tag" list="bulk-tags" placeholder="Add a tag" value={tag} onInput={(e) => setTag(e.currentTarget.value)} />
        <datalist id="bulk-tags">
          {allTags.value.slice(0, 40).map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </form>
      {naming ? (
        <form
          class="selection__tag"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            createSpace({ name: name.trim(), kind: 'manual', cardIds: [...ids] });
            notify(`Created “${name.trim()}”`);
            setName('');
            setNaming(false);
          }}
        >
          <Icon name="layers" size="sm" />
          <label for="bulk-space" class="visually-hidden">
            Name of the new space
          </label>
          <input id="bulk-space" placeholder="Name the space" value={name} onInput={(e) => setName(e.currentTarget.value)} autoFocus onBlur={() => !name && setNaming(false)} />
        </form>
      ) : (
        <label class="selection__space">
          <span class="visually-hidden">Add the selected cards to a space</span>
          <select
            value=""
            onChange={(e) => {
              const v = e.currentTarget.value;
              e.currentTarget.value = '';
              if (v === '__new') setNaming(true);
              else if (v) {
                addToSpace(v, ids);
                notify(`Added to ${spaces.value.find((s) => s.id === v)?.name ?? 'space'}`);
              }
            }}
          >
            <option value="">Add to space…</option>
            {spaces.value
              .filter((s) => s.kind === 'manual')
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            <option value="__new">New space…</option>
          </select>
        </label>
      )}
      <button type="button" class="btn btn--quiet selection__delete" onClick={() => deleteCards(ids)}>
        <Icon name="trash" size="sm" /> Remove
      </button>
      <button type="button" class="icon-btn" onClick={clear} title="Clear selection (Esc)">
        <Icon name="close" />
        <span class="visually-hidden">Clear selection</span>
      </button>
    </div>
  );
}
