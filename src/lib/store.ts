import { batch, computed, signal } from '@preact/signals';
import { buildSeed } from '../data/seed';
import { deleteBlob, loadBlob, storeBlob } from './assets';
import type { ColorFamily } from './color/palette';
import { isSample, refsIn, track, trackMany, trashFiles, type Kind } from './changes';
import * as db from './db';
import { detectFile, detectText } from './detect';
import { enricher } from './enrich';
import { analyseImage, analysePdf } from './enrich/media';
import { linkKind } from './enrich/rules';
import { prettyFileName, titleFromUrl } from './enrich/simulated';
import { search } from './search';
import { parseQuery, type Filters } from './search/query';
import type { Card, CardType, Space, Tag } from './types';
import { domainOf, uid } from './util';

/* ───────────────────────── state ───────────────────────── */

export const cards = signal<Card[]>([]);
export const spaces = signal<Space[]>([]);
export const loaded = signal(false);

export const query = signal('');
export const filters = signal<Filters>({ types: [], colors: [] });

export const openCardId = signal<string | null>(null);
export const selection = signal<ReadonlySet<string>>(new Set());

export interface Toast {
  id: string;
  message: string;
  action?: { label: string; run: () => void };
}
export const toast = signal<Toast | null>(null);

export const parsedQuery = computed(() => parseQuery(query.value, filters.value));
export const results = computed(() => search(cards.value, parsedQuery.value));
export const openCard = computed(() => cards.value.find((c) => c.id === openCardId.value) ?? null);

/** Every tag in the archive, most used first. */
export const allTags = computed(() => {
  const count = new Map<string, number>();
  for (const c of cards.value) for (const t of c.tags) count.set(t.label, (count.get(t.label) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label);
});

/* ───────────────────────── persistence ───────────────────────── */

const saveCard = (card: Card) => (track('cards', card.id), db.put('cards', card.id, card));
const saveSpace = (space: Space) => (track('spaces', space.id), db.put('spaces', space.id, space));

export async function init(): Promise<void> {
  const [storedCards, storedSpaces] = await Promise.all([db.getAll<Card>('cards'), db.getAll<Space>('spaces')]);
  // The archive starts empty; sample cards are only loaded on request.
  batch(() => {
    cards.value = storedCards;
    spaces.value = storedSpaces.sort((a, b) => a.createdAt - b.createdAt);
  });
  loaded.value = true;
  void requestPersistentStorage();
  // Anything interrupted mid-processing (tab closed, first launch PDFs) resumes quietly.
  for (const card of cards.value) if (card.status === 'processing') void process(card.id);
}

/** Ask the browser not to evict the archive under storage pressure. */
async function requestPersistentStorage(): Promise<void> {
  try {
    if (cards.value.length && navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* not supported: nothing to do */
  }
}

export async function loadSampleArchive(): Promise<void> {
  const seed = buildSeed();
  await db.putMany('cards', seed.cards.map((c) => [c.id, c]));
  await db.putMany('spaces', seed.spaces.map((s) => [s.id, s]));
  batch(() => {
    cards.value = [...seed.cards, ...cards.value.filter((c) => !c.id.startsWith('seed-'))];
    spaces.value = [...spaces.value.filter((s) => !seed.spaces.some((x) => x.id === s.id)), ...seed.spaces];
  });
  for (const card of seed.cards) if (card.status === 'processing') void process(card.id);
}

export async function eraseEverything(): Promise<void> {
  // With sync on, erasing reaches every synced device.
  trackMany('cards', cards.value.map((c) => c.id), true);
  trackMany('spaces', spaces.value.map((s) => s.id), true);
  trashFiles(cards.value.filter((c) => !isSample(c.id)).flatMap(refsIn));
  await Promise.all([db.clear('cards'), db.clear('spaces'), db.clear('blobs')]);
  batch(() => {
    cards.value = [];
    spaces.value = [];
    selection.value = new Set();
    openCardId.value = null;
  });
}

/**
 * Changes that arrived from another device: applied as they are, without
 * being queued to sync back.
 */
export async function applyRemote(kind: Kind, upserts: (Card | Space)[], deletes: string[]): Promise<void> {
  if (!upserts.length && !deletes.length) return;
  const gone = new Set(deletes);
  if (kind === 'cards') {
    const incoming = upserts as Card[];
    const ids = new Set(incoming.map((c) => c.id));
    const removed = cards.value.filter((c) => gone.has(c.id));
    batch(() => {
      cards.value = [...cards.value.filter((c) => !ids.has(c.id) && !gone.has(c.id)), ...incoming];
      if (openCardId.value && gone.has(openCardId.value)) openCardId.value = null;
    });
    await db.putMany('cards', incoming.map((c) => [c.id, c]));
    for (const c of removed) {
      await db.del('cards', c.id);
      for (const ref of refsIn(c)) await deleteBlob(ref);
    }
  } else {
    const incoming = upserts as Space[];
    const ids = new Set(incoming.map((s) => s.id));
    spaces.value = [...spaces.value.filter((s) => !ids.has(s.id) && !gone.has(s.id)), ...incoming].sort((a, b) => a.createdAt - b.createdAt);
    await db.putMany('spaces', incoming.map((s) => [s.id, s]));
    for (const id of deletes) await db.del('spaces', id);
  }
}

/* ───────────────────────── cards ───────────────────────── */

function insert(card: Card) {
  const first = !cards.value.length;
  cards.value = [card, ...cards.value];
  void saveCard(card);
  if (first) void requestPersistentStorage();
}

export function updateCard(id: string, patch: Partial<Card>): void {
  let updated: Card | null = null;
  cards.value = cards.value.map((c) => {
    if (c.id !== id) return c;
    updated = { ...c, ...patch, updatedAt: Date.now() } as Card;
    return updated;
  });
  if (updated) void saveCard(updated);
}

/** Simulated services answer in about half a second, like a real one would. */
const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Brief §5.2, steps 4–5: the card is already in the grid; this fills in the
 * thumbnail, colours, tags and summary when they are ready.
 */
export async function process(id: string): Promise<void> {
  const started = performance.now();
  let card = cards.value.find((c) => c.id === id);
  if (!card) return;
  try {
    if (card.type === 'pdf' && !card.thumbnail) {
      const blob = await loadBlob(card.src);
      if (blob) {
        const facts = await analysePdf(blob);
        updateCard(id, {
          pages: facts.pages,
          text: facts.text,
          thumbnail: facts.thumbnail,
          thumbnailRatio: facts.thumbnailRatio,
          dominantColors: facts.colors,
          title: card.title || facts.title || prettyFileName(card.fileName),
        });
      }
    }
    card = cards.value.find((c) => c.id === id);
    if (!card) return;
    const e = await enricher.enrich(card);
    if (enricher.name === 'simulated') await settle(Math.max(0, 650 - (performance.now() - started)));
    const current = cards.value.find((c) => c.id === id);
    if (!current) return;
    const manual = current.tags.filter((t) => t.source === 'manual');
    const auto: Tag[] = e.tags
      .filter((label) => !manual.some((m) => m.label === label))
      .map((label) => ({ label, source: 'auto' }));
    updateCard(id, {
      tags: [...auto, ...manual],
      title: current.title || e.title || '',
      summary: e.summary ?? current.summary,
      status: 'ready',
    });
  } catch (err) {
    console.warn('Processing failed', err);
    // A failed enrichment never loses the card: it stays searchable by its own text.
    updateCard(id, { status: 'ready' });
  }
}

function baseCard<T extends CardType>(type: T) {
  const now = Date.now();
  return { id: uid(), type, createdAt: now, updatedAt: now, tags: [] as Tag[], title: '', summary: '', status: 'processing' as const };
}

/** Save typed or pasted text: a URL, an image URL, a quote or a note. */
export async function saveText(text: string): Promise<string | null> {
  const d = detectText(text);
  if (!d) return null;
  let card: Card;
  switch (d.type) {
    case 'link': {
      const domain = domainOf(d.url);
      const path = new URL(d.url).pathname;
      card = { ...baseCard('link'), url: d.url, domain, kind: linkKind(domain, path, ''), title: titleFromUrl(d.url) };
      break;
    }
    case 'image':
      return saveRemoteImage(d.url);
    case 'quote':
      card = { ...baseCard('quote'), text: d.text, source: d.source };
      break;
    case 'note':
      card = { ...baseCard('note'), body: d.body };
      break;
  }
  insert(card);
  void process(card.id);
  return card.id;
}

/** Notes written in focus mode are always notes, whatever they start with. */
export function saveNote(body: string): string | null {
  if (!body.trim()) return null;
  const card: Card = { ...baseCard('note'), body };
  insert(card);
  void process(card.id);
  return card.id;
}

/** Re-read a card after its content changed (a note edited in focus mode). */
export function reprocess(id: string): void {
  updateCard(id, { status: 'processing', ...(cards.value.find((c) => c.id === id)?.type === 'note' ? { title: '', summary: '' } : {}) });
  void process(id);
}

async function saveRemoteImage(url: string): Promise<string> {
  const card = { ...baseCard('image'), src: url, ratio: 1, dominantColors: [], alt: titleFromUrl(url) || 'Saved image' };
  insert(card);
  try {
    // Keep a private copy when the host allows it, so the archive works offline.
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const facts = await analyseImage(blob);
    updateCard(card.id, { src: await storeBlob(blob), ratio: facts.ratio, dominantColors: facts.colors });
  } catch {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => undefined);
    if (img.naturalWidth) updateCard(card.id, { ratio: img.naturalWidth / img.naturalHeight });
  }
  void process(card.id);
  return card.id;
}

export async function saveFile(file: File): Promise<string | null> {
  const type = detectFile(file);
  if (!type) {
    notify(`“${file.name}” can’t be saved yet. Images, PDFs and text files work.`);
    return null;
  }
  if (type === 'note') return saveText(await file.text());
  const src = await storeBlob(file);
  let card: Card;
  if (type === 'image') {
    const facts = await analyseImage(file).catch(() => ({ ratio: 1, colors: [] as string[] }));
    const name = prettyFileName(file.name);
    card = { ...baseCard('image'), src, ratio: facts.ratio, dominantColors: facts.colors, alt: name, title: /^(img|dsc|image|photo|screenshot)\b/i.test(name) ? '' : name };
  } else {
    card = { ...baseCard('pdf'), src, fileName: file.name };
  }
  insert(card);
  void process(card.id);
  return card.id;
}

export async function saveFiles(files: Iterable<File>): Promise<void> {
  for (const f of files) await saveFile(f);
}

export function setTags(id: string, labels: string[], source: Tag['source']): void {
  const card = cards.value.find((c) => c.id === id);
  if (!card) return;
  const other = card.tags.filter((t) => t.source !== source && !labels.includes(t.label));
  const next = labels.map((label) => ({ label, source }));
  updateCard(id, { tags: source === 'auto' ? [...next, ...other] : [...other, ...next] });
}

/** Adding a manual tag never removes the automatic ones (brief §5.3). */
export function addTag(ids: Iterable<string>, raw: string): void {
  const label = raw.trim().toLowerCase().replace(/^#/, '');
  if (!label) return;
  for (const id of ids) {
    const card = cards.value.find((c) => c.id === id);
    if (!card || card.tags.some((t) => t.label === label && t.source === 'manual')) continue;
    updateCard(id, { tags: [...card.tags.filter((t) => t.label !== label), { label, source: 'manual' }] });
  }
}

export function removeTag(id: string, label: string): void {
  const card = cards.value.find((c) => c.id === id);
  if (card) updateCard(id, { tags: card.tags.filter((t) => t.label !== label) });
}

/** Deletes with a calm undo window; files are only removed once it closes. */
export function deleteCards(ids: Iterable<string>): void {
  const set = new Set(ids);
  const removed = cards.value.filter((c) => set.has(c.id));
  if (!removed.length) return;
  batch(() => {
    cards.value = cards.value.filter((c) => !set.has(c.id));
    if (openCardId.value && set.has(openCardId.value)) openCardId.value = null;
    selection.value = new Set([...selection.value].filter((id) => !set.has(id)));
  });
  for (const c of removed) void db.del('cards', c.id);
  trackMany('cards', removed.map((c) => c.id), true);
  let undone = false;
  const t = notify(removed.length === 1 ? 'Removed from your archive' : `${removed.length} cards removed`, {
    label: 'Undo',
    run: () => {
      undone = true;
      cards.value = [...cards.value, ...removed];
      for (const c of removed) void saveCard(c);
    },
  });
  setTimeout(() => {
    if (undone) return;
    for (const c of removed) {
      void deleteBlob('src' in c ? c.src : undefined);
      void deleteBlob('thumbnail' in c ? c.thumbnail : undefined);
      if (!isSample(c.id)) trashFiles(refsIn(c));
    }
    if (toast.value?.id === t) toast.value = null;
  }, 7000);
}

export function markSurfaced(id: string): void {
  updateCard(id, { surfacedAt: Date.now() });
}

/* ───────────────────────── spaces ───────────────────────── */

export function createSpace(input: Omit<Space, 'id' | 'createdAt' | 'cardIds'> & { cardIds?: string[] }): Space {
  const space: Space = { cardIds: [], ...input, id: uid(), createdAt: Date.now() };
  spaces.value = [...spaces.value, space];
  void saveSpace(space);
  return space;
}

export function updateSpace(id: string, patch: Partial<Space>): void {
  spaces.value = spaces.value.map((s) => {
    if (s.id !== id) return s;
    const next = { ...s, ...patch };
    void saveSpace(next);
    return next;
  });
}

export function deleteSpace(id: string): void {
  spaces.value = spaces.value.filter((s) => s.id !== id);
  void db.del('spaces', id);
  track('spaces', id, true);
}

export function addToSpace(spaceId: string, ids: Iterable<string>): void {
  const space = spaces.value.find((s) => s.id === spaceId);
  if (!space) return;
  updateSpace(spaceId, { cardIds: [...new Set([...space.cardIds, ...ids])] });
}

export function removeFromSpace(spaceId: string, cardId: string): void {
  const space = spaces.value.find((s) => s.id === spaceId);
  if (space) updateSpace(spaceId, { cardIds: space.cardIds.filter((id) => id !== cardId) });
}

export function spaceCards(space: Space, all: readonly Card[] = cards.value): Card[] {
  if (space.kind === 'smart') return search(all, parseQuery(space.query ?? ''));
  const ids = new Set(space.cardIds);
  return all
    .filter((c) => ids.has(c.id) || (space.tag && c.tags.some((t) => t.label === space.tag)))
    .sort((a, b) => b.createdAt - a.createdAt);
}

/* ───────────────────────── ui helpers ───────────────────────── */

export function notify(message: string, action?: Toast['action']): string {
  const id = uid();
  toast.value = { id, message, action };
  if (!action) setTimeout(() => toast.value?.id === id && (toast.value = null), 4000);
  return id;
}

export function toggleSelected(id: string): void {
  const next = new Set(selection.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selection.value = next;
}

export function clearSearch(): void {
  batch(() => {
    query.value = '';
    filters.value = { types: [], colors: [] };
  });
}

export function toggleType(type: CardType): void {
  const types = filters.value.types.includes(type) ? [] : [type];
  filters.value = { ...filters.value, types };
}

export function toggleColor(color: ColorFamily): void {
  const colors = filters.value.colors.includes(color) ? [] : [color];
  filters.value = { ...filters.value, colors };
}
