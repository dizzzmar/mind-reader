import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './masonry.css';

/**
 * Shortest-column masonry with absolutely positioned items.
 *
 * Why not CSS columns: they flow top-to-bottom, so reading and tab order
 * would run down each column. Here the DOM stays chronological and each item
 * is placed with a transform. Heights are estimated first, then measured with
 * one ResizeObserver; when a card grows (tags arrive) or the filter changes,
 * items glide to their new place instead of jumping.
 *
 * Items render progressively (PAGE at a time) so hundreds of cards stay fluid.
 */

interface Props<T> {
  items: readonly T[];
  keyOf: (item: T) => string;
  estimate: (item: T, columnWidth: number) => number;
  render: (item: T, index: number) => ComponentChildren;
  /** Smallest column width in px; the grid picks how many columns fit. */
  minColumn?: number;
  label?: string;
}

const PAGE = 24;

export function Masonry<T>({ items, keyOf, estimate, render, minColumn = 290, label }: Props<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const heights = useRef(new Map<string, number>());
  const [width, setWidth] = useState(0);
  const [gap, setGap] = useState(20);
  const [, setVersion] = useState(0);
  const [limit, setLimit] = useState(PAGE);
  const [settled, setSettled] = useState(false);
  const observer = useRef<ResizeObserver | null>(null);
  const frame = useRef(0);

  // Container width and the gap token (it is fluid, so read it from CSS).
  useLayoutEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width);
      setGap(parseFloat(getComputedStyle(el).columnGap) || 20);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // One observer measures every item.
  useLayoutEffect(() => {
    observer.current = new ResizeObserver((entries) => {
      let changed = false;
      for (const e of entries) {
        const key = (e.target as HTMLElement).dataset.key!;
        const h = Math.round(e.borderBoxSize?.[0]?.blockSize ?? (e.target as HTMLElement).offsetHeight);
        if (heights.current.get(key) !== h) {
          heights.current.set(key, h);
          changed = true;
        }
      }
      if (changed) {
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => setVersion((v) => v + 1));
      }
    });
    return () => observer.current?.disconnect();
  }, []);

  // Let the first measured layout land before transitions are switched on.
  useEffect(() => {
    if (!width || settled) return;
    const id = setTimeout(() => setSettled(true), 400);
    return () => clearTimeout(id);
  }, [width, settled]);

  const narrow = width < 560;
  const min = narrow ? Math.min(150, minColumn) : minColumn;
  const columns = Math.max(1, Math.min(6, Math.floor((width + gap) / (min + gap))));
  const colWidth = width ? (width - gap * (columns - 1)) / columns : 0;

  // Heights depend on width: forget them when the column width changes.
  const lastColWidth = useRef(colWidth);
  if (Math.abs(lastColWidth.current - colWidth) > 1) {
    heights.current.clear();
    lastColWidth.current = colWidth;
  }

  const visible = items.slice(0, Math.max(limit, PAGE));

  const layout = (() => {
    const cols = new Array(columns).fill(0);
    const pos = visible.map((item) => {
      const key = keyOf(item);
      const h = heights.current.get(key) ?? estimate(item, colWidth);
      let c = 0;
      for (let i = 1; i < columns; i++) if (cols[i] < cols[c] - 1) c = i;
      const p = { key, x: c * (colWidth + gap), y: cols[c], h };
      cols[c] += h + gap;
      return p;
    });
    return { pos, height: Math.max(0, ...cols) - gap };
  })();

  // Grow the rendered window as the reader nears the end.
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || visible.length >= items.length) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setLimit((l) => l + PAGE), { rootMargin: '1600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [visible.length, items.length]);

  return (
    <div
      ref={ref}
      class={`masonry${settled ? ' is-settled' : ''}`}
      style={{ height: width ? `${layout.height}px` : undefined }}
      role="list"
      aria-label={label}
    >
      {width > 0 &&
        visible.map((item, i) => {
          const p = layout.pos[i];
          return (
            <div
              key={p.key}
              data-key={p.key}
              role="listitem"
              class="masonry__item"
              style={{ width: `${colWidth}px`, transform: `translate3d(${p.x}px, ${p.y}px, 0)`, '--i': Math.min(i, 12) }}
              ref={(el) => {
                if (el && !el.dataset.observed) {
                  el.dataset.observed = '1';
                  observer.current?.observe(el);
                }
              }}
            >
              {render(item, i)}
            </div>
          );
        })}
      {visible.length < items.length && (
        <div ref={sentinel} class="masonry__sentinel" style={{ top: `${Math.max(0, layout.height - 10)}px` }} aria-hidden="true" />
      )}
    </div>
  );
}
