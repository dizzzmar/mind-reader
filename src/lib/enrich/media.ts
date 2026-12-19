import { extractPalette } from '../color/palette';
import { storeBlob } from '../assets';

/**
 * Local pixel work: always on-device, whatever enricher is active.
 */

export interface ImageFacts {
  ratio: number;
  colors: string[];
}

async function decode(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(blob);
    } catch {
      /* SVG and some formats need an <img> */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function paletteOf(source: CanvasImageSource): string[] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(source, 0, 0, 64, 64);
  return extractPalette(ctx.getImageData(0, 0, 64, 64).data);
}

export async function analyseImage(blob: Blob): Promise<ImageFacts> {
  const img = await decode(blob);
  const w = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const h = 'naturalHeight' in img ? img.naturalHeight : img.height;
  return { ratio: w && h ? w / h : 1, colors: paletteOf(img) };
}

export interface PdfFacts {
  pages: number;
  text: string;
  title?: string;
  thumbnail?: string;
  thumbnailRatio?: number;
  colors: string[];
}

/** pdf.js is ~1 MB, so it only loads the first time a PDF needs processing. */
export async function analysePdf(blob: Blob): Promise<PdfFacts> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
  const doc = await task.promise;
  try {
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 640 / base.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, viewport }).promise;
    const thumbBlob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.82));

    const parts: string[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 5); i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      parts.push(content.items.map((it) => ('str' in it ? it.str : '')).join(' '));
    }
    const meta = await doc.getMetadata().catch(() => null);
    const info = meta?.info as { Title?: string } | undefined;

    return {
      pages: doc.numPages,
      text: parts.join('\n').replace(/\s+/g, ' ').trim(),
      title: info?.Title?.trim() || undefined,
      thumbnail: thumbBlob ? await storeBlob(thumbBlob) : undefined,
      thumbnailRatio: canvas.width / canvas.height,
      colors: paletteOf(canvas),
    };
  } finally {
    await task.destroy();
  }
}
