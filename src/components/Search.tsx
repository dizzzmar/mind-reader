import { useComputed } from '@preact/signals';
import { useRef, useState } from 'preact/hooks';
import { COLOR_FAMILIES } from '../lib/color/palette';
import { useDismiss } from '../lib/hooks';
import { allTags, clearSearch, filters, query, toggleColor, toggleType } from '../lib/store';
import type { CardType } from '../lib/types';
import { Icon, type IconName } from './Icon';
import './search.css';

export const TYPE_FILTERS: { type: CardType; label: string; icon: IconName }[] = [
  { type: 'image', label: 'Images', icon: 'image' },
  { type: 'link', label: 'Links', icon: 'link' },
  { type: 'note', label: 'Notes', icon: 'note' },
  { type: 'quote', label: 'Quotes', icon: 'quote' },
  { type: 'pdf', label: 'PDFs', icon: 'file' },
];

const TRY = ['last week', 'recipes', 'blue', 'this year', 'quotes about time'];

/** The single search field (brief §5.4), with filters that appear on focus. */
export function Search({ inputRef }: { inputRef: { current: HTMLInputElement | null } }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), wrap);
  const active = useComputed(() => query.value.trim() !== '' || filters.value.types.length > 0 || filters.value.colors.length > 0);
  const tags = useComputed(() => allTags.value.slice(0, 8));

  const suggest = (text: string) => {
    query.value = text;
    inputRef.current?.focus();
  };

  return (
    <div
      class={`search${open ? ' is-open' : ''}`}
      ref={wrap}
      onFocusOut={(e) => {
        // Close once keyboard focus leaves the field and its panel.
        if (!wrap.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <div class="search__field">
        <Icon name="search" />
        <label for="search-input" class="visually-hidden">
          Search your archive
        </label>
        <input
          id="search-input"
          ref={inputRef}
          type="search"
          autocomplete="off"
          spellcheck={false}
          placeholder="Search by word, colour, type or date…"
          value={query.value}
          onInput={(e) => (query.value = e.currentTarget.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              if (query.value) query.value = '';
              else e.currentTarget.blur();
              setOpen(false);
            }
            if (e.key === 'Enter') setOpen(false);
            if (e.key === 'ArrowDown') setOpen(true);
          }}
          aria-expanded={open}
          aria-controls="search-panel"
        />
        {active.value && (
          <button type="button" class="search__clear" onClick={() => (clearSearch(), inputRef.current?.focus())}>
            <Icon name="close" size="sm" />
            <span class="visually-hidden">Clear search and filters</span>
          </button>
        )}
        <kbd class="search__key" aria-hidden="true">
          /
        </kbd>
      </div>

      <div id="search-panel" class="search__panel" role="group" aria-label="Search filters" hidden={!open}>
        <div class="search__row">
          <p class="search__label">Type</p>
          <div class="search__chips">
            {TYPE_FILTERS.map((t) => (
              <button
                key={t.type}
                type="button"
                class="chip"
                aria-pressed={filters.value.types.includes(t.type)}
                onClick={() => toggleType(t.type)}
              >
                <Icon name={t.icon} size="sm" />
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div class="search__row">
          <p class="search__label" id="colour-label">
            Colour
          </p>
          <div class="search__swatches" role="group" aria-labelledby="colour-label">
            {COLOR_FAMILIES.map((c) => (
              <button
                key={c.name}
                type="button"
                class="swatch"
                style={{ '--swatch': c.swatch }}
                aria-pressed={filters.value.colors.includes(c.name)}
                onClick={() => toggleColor(c.name)}
                title={c.name}
              >
                <span class="visually-hidden">{c.name}</span>
              </button>
            ))}
          </div>
        </div>
        <div class="search__row">
          <p class="search__label">Try</p>
          <div class="search__suggest">
            {[...TRY, ...tags.value.filter((t) => !TRY.includes(t)).slice(0, 5)].map((s) => (
              <button key={s} type="button" class="search__suggestion" onClick={() => suggest(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
