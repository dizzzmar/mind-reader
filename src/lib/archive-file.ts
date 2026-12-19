import { loadBlob } from './assets';
import { trackMany } from './changes';
import * as db from './db';
import { cards, spaces } from './store';
import type { Card, Space } from './types';
import { stripMarkdown } from './markdown';

/**
 * Export: one .zip with archive.csv (for spreadsheets), archive.json (for
 * re-importing) and files/ with every image, thumbnail and PDF.
 * Import reads the same zip back. fflate loads only when needed.
 */

const FILE_FIELDS = ['src', 'thumbnail'] as const;

function extFor(blob: Blob, ref: string): string {
  const fromRef = ref.match(/\.([a-z0-9]+)$/i)?.[1];
  if (fromRef) return fromRef;
  const sub = blob.type.split('/')[1] ?? 'bin';
  return sub.replace('jpeg', 'jpg').replace('svg+xml', 'svg');
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function textOf(card: Card): string {
  switch (card.type) {
    case 'note':
      return stripMarkdown(card.body);
    case 'quote':
      return card.text;
    case 'link':
      return card.readableText ?? '';
    case 'image':
      return card.textInImage ?? card.alt;
    case 'pdf':
      return card.text ?? '';
  }
}

export async function exportArchive(): Promise<void> {
  const { zipSync, strToU8 } = await import('fflate');
  const files: Record<string, Uint8Array> = {};
  const fileNames = new Map<string, string>();
  const exported: Card[] = [];

  for (const card of cards.value) {
    const copy = { ...card } as Record<string, unknown>;
    for (const field of FILE_FIELDS) {
      const ref = copy[field];
      if (typeof ref !== 'string') continue;
      const blob = await loadBlob(ref).catch(() => null);
      if (!blob) continue;
      const name = `files/${card.id}-${field}.${extFor(blob, ref)}`;
      files[name] = new Uint8Array(await blob.arrayBuffer());
      fileNames.set(`${card.id}:${field}`, name);
      copy[field] = name;
    }
    exported.push(copy as unknown as Card);
  }

  const header = ['id', 'type', 'title', 'created_at', 'auto_tags', 'manual_tags', 'summary', 'url', 'source', 'colors', 'file', 'text'];
  const rows = cards.value.map((c) =>
    [
      c.id,
      c.type,
      c.title,
      new Date(c.createdAt).toISOString(),
      c.tags.filter((t) => t.source === 'auto').map((t) => t.label).join('; '),
      c.tags.filter((t) => t.source === 'manual').map((t) => t.label).join('; '),
      c.summary,
      c.type === 'link' ? c.url : '',
      c.type === 'quote' ? c.source : c.type === 'image' ? (c.credit?.source ?? '') : '',
      'dominantColors' in c ? (c.dominantColors ?? []).join(' ') : '',
      fileNames.get(`${c.id}:src`) ?? '',
      textOf(c),
    ].map(csvCell).join(','),
  );

  files['archive.csv'] = strToU8([header.join(','), ...rows].join('\n'));
  files['archive.json'] = strToU8(JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), cards: exported, spaces: spaces.value }, null, 1));

  const zip = zipSync(files, { level: 0 }); // images are already compressed
  const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `mind-reader-${new Date().toISOString().slice(0, 10)}.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Restores an exported zip. Cards with the same id are replaced; nothing else is touched. */
export async function importArchive(file: File): Promise<number> {
  const { unzipSync, strFromU8 } = await import('fflate');
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const manifest = entries['archive.json'];
  if (!manifest) throw new Error('This file is not a Mind Reader export (archive.json is missing).');
  const data = JSON.parse(strFromU8(manifest)) as { cards: Card[]; spaces: Space[] };

  const blobEntries: [string, unknown][] = [];
  const restored = data.cards.map((card) => {
    const copy = { ...card } as Record<string, unknown>;
    for (const field of FILE_FIELDS) {
      const name = copy[field];
      if (typeof name !== 'string' || !name.startsWith('files/')) continue;
      const bytes = entries[name];
      if (!bytes) {
        delete copy[field];
        continue;
      }
      const ref = `local:${card.id}-${field}`;
      const type = name.endsWith('.pdf') ? 'application/pdf' : `image/${name.split('.').pop()!.replace('jpg', 'jpeg')}`;
      blobEntries.push([ref, new Blob([bytes as BlobPart], { type })]);
      copy[field] = ref;
    }
    return copy as unknown as Card;
  });

  await db.putMany('blobs', blobEntries);
  await db.putMany('cards', restored.map((c) => [c.id, c]));
  await db.putMany('spaces', (data.spaces ?? []).map((s) => [s.id, s]));
  trackMany('cards', restored.map((c) => c.id));
  trackMany('spaces', (data.spaces ?? []).map((s) => s.id));

  const ids = new Set(restored.map((c) => c.id));
  const spaceIds = new Set((data.spaces ?? []).map((s) => s.id));
  cards.value = [...restored, ...cards.value.filter((c) => !ids.has(c.id))];
  spaces.value = [...spaces.value.filter((s) => !spaceIds.has(s.id)), ...(data.spaces ?? [])];
  return restored.length;
}

