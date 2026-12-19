import { useEffect, useRef, useState } from 'preact/hooks';
import { href, route } from '../lib/router';
import { Icon } from './Icon';
import { Search } from './Search';
import { Settings } from './Settings';
import './header.css';

/** Minimal header (brief §6): the search leads, save and settings follow, views sit quietly below. */
export function Header({ searchRef, onSave }: { searchRef: { current: HTMLInputElement | null }; onSave: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting));
    if (sentinel.current) io.observe(sentinel.current);
    return () => io.disconnect();
  }, []);

  const current = route.value.name === 'space' ? 'spaces' : route.value.name;

  return (
    <>
      <div ref={sentinel} class="header-sentinel" aria-hidden="true" />
      <header class={`header${scrolled ? ' is-scrolled' : ''}`}>
        <div class="header__bar">
          <a class="brand" href="#/" aria-label="Mind Reader, everything">
            <svg class="brand__mark" viewBox="0 0 20 22" aria-hidden="true">
              <rect x="6" y="5" width="11" height="14" rx="1.5" transform="rotate(8 11.5 12)" class="brand__slip" />
              <rect x="3" y="2" width="11" height="14" rx="1.5" transform="rotate(-6 8.5 9)" class="brand__sheet" />
            </svg>
            <span class="brand__name">Mind Reader</span>
          </a>
          <Search inputRef={searchRef} />
          <div class="header__actions">
            <button type="button" class="btn btn--solid header__save" onClick={onSave} aria-keyshortcuts="N Control+K Meta+K">
              <Icon name="plus" />
              <span class="header__save-label">Save</span>
              <kbd aria-hidden="true">N</kbd>
            </button>
            <Settings />
          </div>
        </div>
        <nav class="views" aria-label="Views">
          <a href={href({ name: 'everything' })} aria-current={current === 'everything' ? 'page' : undefined}>
            Everything
          </a>
          <a href={href({ name: 'spaces' })} aria-current={current === 'spaces' ? 'page' : undefined}>
            Spaces
          </a>
          <a href={href({ name: 'serendipity' })} aria-current={current === 'serendipity' ? 'page' : undefined}>
            Serendipity
          </a>
        </nav>
      </header>
    </>
  );
}
