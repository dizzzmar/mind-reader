// Generates the app icons in public/icons from the brand mark. Run: node scripts/make-icons.mjs
import sharp from 'sharp';

const mark = (bg, ink, accent, scale) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${bg}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-10 -11)">
    <rect fill="${accent}" x="6" y="5" width="11" height="14" rx="1.5" transform="rotate(8 11.5 12)"/>
    <rect fill="${ink}" x="3" y="2" width="11" height="14" rx="1.5" transform="rotate(-6 8.5 9)"/>
  </g>
</svg>`;

const paper = '#f4f1ec', ink = '#2b2723', accent = '#c4502f';
const out = [
  ['icon-192.png', 192, 15],
  ['icon-512.png', 512, 15],
  ['maskable-512.png', 512, 11], // stays inside the 80 % safe zone
  ['apple-touch-icon.png', 180, 13],
];
for (const [name, size, scale] of out) {
  await sharp(Buffer.from(mark(paper, ink, accent, scale))).resize(size, size).png().toFile(`public/icons/${name}`);
}
console.log('icons written');
