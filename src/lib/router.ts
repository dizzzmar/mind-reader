import { signal } from '@preact/signals';

/**
 * Hash routing: works on GitHub Pages and any static host without rewrites.
 *   #/                everything
 *   #/spaces          all spaces
 *   #/spaces/<id>     one space
 *   #/serendipity     one card at a time
 */
export type Route =
  | { name: 'everything' }
  | { name: 'spaces' }
  | { name: 'space'; id: string }
  | { name: 'serendipity' };

function parse(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '');
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'spaces' && parts[1]) return { name: 'space', id: decodeURIComponent(parts[1]) };
  if (parts[0] === 'spaces') return { name: 'spaces' };
  if (parts[0] === 'serendipity') return { name: 'serendipity' };
  return { name: 'everything' };
}

export const route = signal<Route>(parse(location.hash));

window.addEventListener('hashchange', () => {
  route.value = parse(location.hash);
});

export function href(r: Route): string {
  switch (r.name) {
    case 'everything':
      return '#/';
    case 'spaces':
      return '#/spaces';
    case 'space':
      return `#/spaces/${encodeURIComponent(r.id)}`;
    case 'serendipity':
      return '#/serendipity';
  }
}

export function navigate(r: Route): void {
  location.hash = href(r);
}
