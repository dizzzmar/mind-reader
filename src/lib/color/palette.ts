/**
 * Colour utilities shared by the app and the seed script.
 * Pure functions only: no DOM, no imports, so Node can run this file directly.
 */

export interface Oklab {
  L: number;
  a: number;
  b: number;
}

export interface Oklch {
  L: number;
  C: number;
  h: number;
}

const toLinear = (c: number): number => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export function rgbToOklab(r: number, g: number, b: number): Oklab {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

export function oklabToOklch({ L, a, b }: Oklab): Oklch {
  const C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C, h };
}

export function hexToRgb(hex: string): [number, number, number] {
  const v = hex.replace('#', '');
  const n = parseInt(v.length === 3 ? v.replace(/./g, (c) => c + c) : v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}

export function hexToOklab(hex: string): Oklab {
  const [r, g, b] = hexToRgb(hex);
  return rgbToOklab(r, g, b);
}

export function deltaE(x: Oklab, y: Oklab): number {
  return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b);
}

/**
 * Dominant colours from raw RGBA pixels.
 * Bins pixels into a coarse 5-bit-per-channel histogram, averages each bin,
 * then merges bins that are perceptually close (OKLab) and returns the
 * biggest groups first. Fast enough for a 64×64 sample on the main thread.
 */
export function extractPalette(data: ArrayLike<number>, max = 5): string[] {
  const bins = new Map<number, { r: number; g: number; b: number; n: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const bin = bins.get(key);
    if (bin) {
      bin.r += r;
      bin.g += g;
      bin.b += b;
      bin.n++;
    } else bins.set(key, { r, g, b, n: 1 });
  }

  const groups: { lab: Oklab; r: number; g: number; b: number; n: number }[] = [];
  const sorted = [...bins.values()].sort((p, q) => q.n - p.n);
  for (const bin of sorted) {
    const r = bin.r / bin.n;
    const g = bin.g / bin.n;
    const b = bin.b / bin.n;
    const lab = rgbToOklab(r, g, b);
    const near = groups.find((grp) => deltaE(grp.lab, lab) < 0.09);
    if (near) {
      const total = near.n + bin.n;
      near.r = (near.r * near.n + r * bin.n) / total;
      near.g = (near.g * near.n + g * bin.n) / total;
      near.b = (near.b * near.n + b * bin.n) / total;
      near.n = total;
      near.lab = rgbToOklab(near.r, near.g, near.b);
    } else groups.push({ lab, r, g, b, n: bin.n });
  }

  const total = groups.reduce((s, grp) => s + grp.n, 0) || 1;
  return groups
    .filter((grp) => grp.n / total > 0.02)
    .sort((p, q) => q.n - p.n)
    .slice(0, max)
    .map((grp) => rgbToHex(grp.r, grp.g, grp.b));
}

/** Named colour families used for search and the colour filter. */
export const COLOR_FAMILIES = [
  { name: 'red', swatch: '#c2412d' },
  { name: 'orange', swatch: '#d9822b' },
  { name: 'yellow', swatch: '#dcb83a' },
  { name: 'green', swatch: '#5b8a4a' },
  { name: 'teal', swatch: '#2f8a86' },
  { name: 'blue', swatch: '#3a6cb0' },
  { name: 'purple', swatch: '#7b5aa6' },
  { name: 'pink', swatch: '#d27a9a' },
  { name: 'brown', swatch: '#8a5a3a' },
  { name: 'black', swatch: '#1f1d1b' },
  { name: 'gray', swatch: '#8e8a85' },
  { name: 'white', swatch: '#f1eee8' },
] as const;

export type ColorFamily = (typeof COLOR_FAMILIES)[number]['name'];

export const COLOR_NAMES: readonly ColorFamily[] = COLOR_FAMILIES.map((c) => c.name);

/** Map any hex colour to the closest human colour family. */
export function colorFamily(hex: string): ColorFamily {
  const { L, C, h } = oklabToOklch(hexToOklab(hex));
  if (L < 0.27) return 'black';
  if (C < 0.035) return L > 0.88 ? 'white' : 'gray';
  if (h >= 20 && h < 75 && L < 0.6 && C < 0.16) return 'brown';
  if (h < 15 || h >= 345) return L > 0.72 && C < 0.16 ? 'pink' : 'red';
  if (h < 40) return L > 0.75 ? 'pink' : 'red';
  if (h < 75) return 'orange';
  if (h < 110) return 'yellow';
  if (h < 165) return 'green';
  if (h < 215) return 'teal';
  if (h < 275) return 'blue';
  if (h < 320) return 'purple';
  return 'pink';
}

/** Families present in the leading colours of a palette (most dominant first, de-duplicated). */
export function paletteFamilies(colors: readonly string[], take = 3): ColorFamily[] {
  const out: ColorFamily[] = [];
  for (const hex of colors.slice(0, take)) {
    const f = colorFamily(hex);
    if (!out.includes(f)) out.push(f);
  }
  return out;
}

/**
 * Perceptual distance between two palettes. Each colour of `a` is matched with
 * its nearest colour in `b`, weighted so dominant colours count more. 0 = identical.
 */
export function paletteDistance(a: readonly string[], b: readonly string[]): number {
  if (!a.length || !b.length) return Infinity;
  const la = a.slice(0, 4).map(hexToOklab);
  const lb = b.slice(0, 4).map(hexToOklab);
  const half = (x: Oklab[], y: Oklab[]) => {
    let sum = 0;
    let wsum = 0;
    x.forEach((c, i) => {
      const w = 1 / (i + 1);
      sum += w * Math.min(...y.map((d) => deltaE(c, d)));
      wsum += w;
    });
    return sum / wsum;
  };
  return (half(la, lb) + half(lb, la)) / 2;
}
