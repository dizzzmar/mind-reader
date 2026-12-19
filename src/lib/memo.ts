import { h, type Component, type FunctionComponent } from 'preact';

/**
 * Shallow-props memo for function components (the one thing we would
 * otherwise pull preact/compat in for). Cards are immutable objects, so a
 * shallow comparison is exact.
 */
export function memo<P extends object>(Inner: FunctionComponent<P>): FunctionComponent<P> {
  function Memoed(this: Component<P>, props: P) {
    this.shouldComponentUpdate = (next: P) => {
      const prev = this.props as P;
      for (const k in next) if (next[k] !== prev[k]) return true;
      for (const k in prev) if (!(k in next)) return true;
      return false;
    };
    return h(Inner, props);
  }
  Memoed.displayName = `Memo(${Inner.displayName || Inner.name})`;
  return Memoed as FunctionComponent<P>;
}
