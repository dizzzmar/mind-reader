/**
 * Writes two small, valid text PDFs used by the sample archive.
 * No dependencies: builds the objects and the xref table by hand.
 *   node scripts/make-sample-pdfs.mjs
 */
import { writeFileSync } from 'node:fs';

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

function wrap(text, max) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > max) { lines.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function pageStream({ title, paragraphs }) {
  const ops = ['BT', '/F2 22 Tf', '72 740 Td', `(${esc(title)}) Tj`, '/F1 11.5 Tf', '0 -38 Td', '16 TL'];
  for (const p of paragraphs) {
    for (const l of wrap(p, 86)) ops.push(`(${esc(l)}) Tj`, 'T*');
    ops.push('T*');
  }
  ops.push('ET');
  return ops.join('\n');
}

function makePdf(meta, pages) {
  const objs = [];
  const add = (body) => { objs.push(body); return objs.length; };
  const catalog = add(null);
  const pagesId = add(null);
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>');
  const info = add(`<< /Title (${esc(meta.title)}) /Author (${esc(meta.author)}) >>`);
  const kids = [];
  for (const pg of pages) {
    const s = pageStream(pg);
    const content = add(`<< /Length ${Buffer.byteLength(s)} >>\nstream\n${s}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;

  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((body, i) => { offsets.push(Buffer.byteLength(out)); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}

writeFileSync('public/samples/docs/slow-looking.pdf', makePdf(
  { title: 'Notes on Slow Looking', author: 'Mind Reader sample' },
  [
    { title: 'Notes on Slow Looking', paragraphs: [
      'Most images are seen for less than a second. Slow looking is the opposite habit: choosing one picture and staying with it for ten minutes, long enough for the obvious to wear off.',
      'Start with what is literally there. Name the colours, the edges, the light source. Only then move to what the picture suggests, and notice where those two lists disagree.',
      'Museums have used this exercise for decades because it works with any image, from a fresco to a screenshot. It trains attention more than taste.',
      'A useful rule: write three observations before writing a single opinion.',
    ] },
    { title: 'Exercises', paragraphs: [
      '1. Pick a photograph you saved months ago. Describe its palette without naming any object.',
      '2. Find two images that share a mood but nothing else. What carries the mood: colour, framing, or texture?',
      '3. Look at a familiar street for five minutes. List what you had never noticed.',
      'None of these need a result. The point is the looking.',
    ] },
  ],
));

writeFileSync('public/samples/docs/sourdough-schedule.pdf', makePdf(
  { title: 'A Weekend Sourdough Schedule', author: 'Mind Reader sample' },
  [
    { title: 'A Weekend Sourdough Schedule', paragraphs: [
      'Friday, 9 pm: feed the starter 1:5:5 and leave it on the counter overnight.',
      'Saturday, 9 am: mix 500 g bread flour, 350 g water and 100 g ripe starter. Rest for 45 minutes, then add 10 g salt.',
      'Saturday, 10 am to 2 pm: four sets of stretch and folds, thirty minutes apart, then let the dough rise until it has grown by about half.',
      'Saturday, 4 pm: shape, place in a floured banneton and refrigerate overnight.',
      'Sunday, 8 am: bake in a preheated Dutch oven at 250 C, 20 minutes covered and 25 uncovered. Let it cool for an hour before cutting.',
    ] },
  ],
));
console.log('PDFs written');
