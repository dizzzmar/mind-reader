/**
 * Precomputes size and dominant colours of the sample photos so the seed
 * archive opens instantly. Runs the same palette code the app uses at runtime.
 *   npm run seed:colors
 */
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { extractPalette } from '../src/lib/color/palette.ts';

interface Credit { id: string; author: string; source: string; width: number; height: number }

const credits: Credit[] = JSON.parse(readFileSync('scripts/photo-credits.json', 'utf8'));
const out: Record<string, { w: number; h: number; colors: string[]; author: string; source: string }> = {};

for (const c of credits) {
  const file = `public/samples/photos/p${c.id}-640.webp`;
  const meta = await sharp(file).metadata();
  const { data } = await sharp(file).resize(64, 64, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  out[c.id] = { w: meta.width!, h: meta.height!, colors: extractPalette(data), author: c.author, source: c.source };
}

writeFileSync('src/data/photo-meta.json', JSON.stringify(out, null, 1) + '\n');
console.log(`Wrote ${Object.keys(out).length} photo entries`);
