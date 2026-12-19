import type { CardType } from './types';

/** What the save field will turn the input into, decided before saving. */
export type Detected =
  | { type: 'link'; url: string }
  | { type: 'image'; url: string }
  | { type: 'quote'; text: string; source: string }
  | { type: 'note'; body: string };

const URL_RE = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|svg)(\?.*)?$/i;

/** A quote is short text wrapped in quotation marks, optionally with a "— Source" line. */
const QUOTE_RE = /^["“”«']\s*([\s\S]+?)\s*["“”»']\s*(?:(?:\n|\s)+[-—–~]\s*(.+))?$/;
const ATTRIBUTION_RE = /^([\s\S]+?)\n\s*[-—–~]\s*(.+)$/;

export function detectText(raw: string): Detected | null {
  const input = raw.trim();
  if (!input) return null;

  if (!/\s/.test(input) && URL_RE.test(input)) {
    const url = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    return IMAGE_EXT.test(url) ? { type: 'image', url } : { type: 'link', url };
  }

  const quoted = input.match(QUOTE_RE);
  if (quoted && quoted[1].length < 600) {
    return { type: 'quote', text: quoted[1].trim(), source: (quoted[2] ?? '').trim() };
  }

  // Unquoted text followed by an attribution line ("— Seneca") also reads as a quote.
  const attributed = input.match(ATTRIBUTION_RE);
  // Only for a single line of text: a Markdown list or heading stays a note.
  if (attributed && attributed[1].length < 400 && attributed[2].length < 80 && !attributed[1].includes('\n') && !/^#/.test(input)) {
    return { type: 'quote', text: attributed[1].trim(), source: attributed[2].trim() };
  }

  return { type: 'note', body: input };
}

export function detectFile(file: File): CardType | null {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'pdf';
  if (file.type.startsWith('text/') || /\.(md|txt)$/i.test(file.name)) return 'note';
  return null;
}
