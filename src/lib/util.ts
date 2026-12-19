export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export const DAY = 86_400_000;

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[,;:.\-–—]$/, '') + '…';
}

/** The first one or two sentences of a text, kept short. */
export function firstSentences(text: string, max = 160): string {
  const clean = text
    .replace(/^#+\s*/gm, '')
    .replace(/[*_`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences = clean.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [clean];
  let out = '';
  for (const s of sentences) {
    if ((out + s).length > max && out) break;
    out += s;
  }
  return truncate(out.trim() || clean, max);
}

const dateFmt = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });

export function formatDate(ts: number): string {
  return dateFmt.format(ts);
}

/** Calm relative dates: "Today", "Yesterday", "3 days ago", then the date. */
export function relativeDate(ts: number, now = Date.now()): string {
  const startToday = new Date(now).setHours(0, 0, 0, 0);
  if (ts >= startToday) return 'Today';
  if (ts >= startToday - DAY) return 'Yesterday';
  const days = Math.floor((startToday - ts) / DAY) + 1;
  if (days < 7) return `${days} days ago`;
  const sameYear = new Date(ts).getFullYear() === new Date(now).getFullYear();
  return sameYear ? shortFmt.format(ts) : dateFmt.format(ts);
}

export function formatRange(from: number, to: number): string {
  const a = new Date(from);
  const b = new Date(to - 1);
  if (a.toDateString() === b.toDateString()) return shortFmt.format(a);
  return `${shortFmt.format(a)} – ${shortFmt.format(b)}`;
}

const MINOR_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);

/** Title Case that leaves short words alone: “The Case for Listening to Whole Albums”. */
export function titleCase(text: string): string {
  return text
    .split(' ')
    .map((w, i) => (i > 0 && MINOR_WORDS.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

export function readingMinutes(text: string): number {
  return Math.max(1, Math.round(text.split(/\s+/).length / 220));
}
