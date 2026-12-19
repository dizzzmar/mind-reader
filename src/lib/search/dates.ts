import { DAY } from '../util';

export interface DateRange {
  from: number;
  to: number;
  /** The words that produced the range, as typed. */
  phrase: string;
}

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const MONTH_ALIASES: Record<string, number> = {};
MONTHS.forEach((m, i) => {
  MONTH_ALIASES[m] = i;
  MONTH_ALIASES[m.slice(0, 3)] = i;
});
MONTH_ALIASES.sept = 8;

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12,
};

const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const startOfWeek = (t: number) => {
  const d = new Date(startOfDay(t));
  const offset = (d.getDay() + 6) % 7; // weeks start on Monday
  return d.setDate(d.getDate() - offset);
};
const startOfMonth = (y: number, m: number) => new Date(y, m, 1).getTime();

type Rule = { re: RegExp; range: (m: RegExpMatchArray, now: number) => [number, number] | null };

const UNIT_DAYS: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };
const num = (s: string) => NUMBER_WORDS[s] ?? parseInt(s, 10);

/**
 * Ordered from most to least specific. Spanish phrases are accepted too, since
 * people often think in their own language even in an English interface.
 */
const RULES: Rule[] = [
  { re: /\b(today|hoy)\b/, range: (_, n) => [startOfDay(n), startOfDay(n) + DAY] },
  { re: /\b(yesterday|ayer)\b/, range: (_, n) => [startOfDay(n) - DAY, startOfDay(n)] },
  {
    re: /\b(?:last|past|previous)\s+(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(day|week|month|year)s?\b/,
    range: (m, n) => [startOfDay(n) - num(m[1]) * UNIT_DAYS[m[2]] * DAY + DAY, startOfDay(n) + DAY],
  },
  {
    re: /\b(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(day|week|month|year)s?\s+ago\b/,
    range: (m, n) => {
      const span = UNIT_DAYS[m[2]] * DAY;
      const center = startOfDay(n) - num(m[1]) * span;
      return [center - span / 2, center + span / 2 + DAY];
    },
  },
  { re: /\b(this week|esta semana)\b/, range: (_, n) => [startOfWeek(n), startOfDay(n) + DAY] },
  { re: /\b(last week|(?:la )?semana pasada)\b/, range: (_, n) => [startOfWeek(n) - 7 * DAY, startOfWeek(n)] },
  {
    re: /\b(this month|este mes)\b/,
    range: (_, n) => {
      const d = new Date(n);
      return [startOfMonth(d.getFullYear(), d.getMonth()), startOfDay(n) + DAY];
    },
  },
  {
    re: /\b(last month|(?:el )?mes pasado)\b/,
    range: (_, n) => {
      const d = new Date(n);
      return [startOfMonth(d.getFullYear(), d.getMonth() - 1), startOfMonth(d.getFullYear(), d.getMonth())];
    },
  },
  {
    re: /\b(this year|este año|este ano)\b/,
    range: (_, n) => [startOfMonth(new Date(n).getFullYear(), 0), startOfDay(n) + DAY],
  },
  {
    re: /\b(last year|(?:el )?año pasado|(?:el )?ano pasado)\b/,
    range: (_, n) => {
      const y = new Date(n).getFullYear() - 1;
      return [startOfMonth(y, 0), startOfMonth(y + 1, 0)];
    },
  },
  { re: /\b(recently|recent|lately)\b/, range: (_, n) => [startOfDay(n) - 13 * DAY, startOfDay(n) + DAY] },
  {
    re: new RegExp(`\\b(${Object.keys(MONTH_ALIASES).join('|')})(?:\\s+(\\d{4}))?\\b`),
    range: (m, n) => {
      const month = MONTH_ALIASES[m[1]];
      const now = new Date(n);
      let year = m[2] ? parseInt(m[2], 10) : now.getFullYear();
      // "march" in January means the most recent March, not a future one.
      if (!m[2] && startOfMonth(year, month) > n) year -= 1;
      return [startOfMonth(year, month), startOfMonth(year, month + 1)];
    },
  },
  {
    re: /\b(19\d{2}|20\d{2})\b/,
    range: (m) => {
      const y = parseInt(m[1], 10);
      return [startOfMonth(y, 0), startOfMonth(y + 1, 0)];
    },
  },
];

/** Words that only glue a date phrase to the rest of the query. */
const GLUE = /\b(?:saved|from|in|on|during|since|de|del|en)\s*$/;

/**
 * Finds the first date expression in an already-normalised query and returns
 * the range plus the query with the phrase removed.
 */
export function extractDate(query: string, now = Date.now()): { range: DateRange | null; rest: string } {
  for (const rule of RULES) {
    const m = query.match(rule.re);
    if (!m || m.index === undefined) continue;
    const r = rule.range(m, now);
    if (!r) continue;
    const before = query.slice(0, m.index).replace(GLUE, '');
    const rest = (before + ' ' + query.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
    return { range: { from: r[0], to: r[1], phrase: m[0] }, rest };
  }
  return { range: null, rest: query };
}
