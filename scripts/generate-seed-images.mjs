import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.join(process.cwd(), 'apps', 'web', 'public', 'images', 'seed');
fs.mkdirSync(outDir, { recursive: true });

const specs = [
  ['hero-hanthana.webp', 1600, 1100, '#1B2B22', '#355040', '#C7A274', 'Hanthana Mountain Ridge · 2,500 FT'],
  ['rooms-hero.webp', 1600, 1000, '#22352A', '#4A6254', '#C7A274', 'The Collection · Sanctuary Suites'],
  ['about-hero.webp', 1600, 1000, '#1D2E25', '#3D5547', '#D6BA92', 'Above the Mist · Kandy Heritage'],
  ['about-story.webp', 1200, 900, '#293D32', '#52685B', '#C7A274', 'Tea Estate Craftsmanship'],
  ['book-hero.webp', 1600, 900, '#1B2B22', '#2E4738', '#C7A274', 'Reserve Direct · The Grand Hanthana'],
  ['contact-hero.webp', 1600, 900, '#1F3127', '#3E5749', '#C7A274', 'Dunumadalawa Road · Hanthana'],
  ['dining-table.webp', 1400, 900, '#27382D', '#5B4D3E', '#D4B082', 'Colonial Private Dining'],
  ['dining-tea.webp', 1000, 1200, '#1E3126', '#465D4E', '#C7A274', 'Artisanal Ceylon Tea Table'],
  ['experiences-hero.webp', 1600, 1000, '#1A2A21', '#385443', '#C7A274', 'Mountain Trails & Kandy Culture'],
  ['gallery-hero.webp', 1600, 900, '#203328', '#4A6353', '#C7A274', 'Visual Poetry · Above the Clouds'],
  ['heritage-main.webp', 1200, 900, '#24382C', '#566C5E', '#D4B48C', 'Dunumadalawa Cloud Forest'],
  ['heritage-detail.webp', 900, 1100, '#2B3E33', '#665848', '#C7A274', 'Warm Timber & Mist'],
  ['outside-canopy.webp', 1200, 1400, '#192920', '#2F4C3B', '#B6956B', 'Forest Canopy Sanctuary'],
  ['outside-ridge.webp', 1200, 1000, '#20362A', '#446351', '#C7A274', 'Hanthana Seven Peaks'],
  ['outside-terrace.webp', 1400, 900, '#25392E', '#516B5B', '#D4B48C', 'Panoramic Sanctuary Deck'],
  ['room-1.webp', 1400, 950, '#24352B', '#54665A', '#C7A274', 'Grand Deluxe Family Suite'],
  ['room-2.webp', 1400, 950, '#1F3127', '#4B5E52', '#C7A274', 'Deluxe Double Room'],
  ['room-3.webp', 1400, 950, '#2A3B31', '#5D6E62', '#D4B48C', 'Superior Double Room'],
  ['room-4.webp', 1400, 950, '#223329', '#536255', '#C7A274', 'Standard Family Room'],
  ['room-5.webp', 1400, 950, '#2D3A30', '#63594C', '#C7A274', 'Twin Brown Room'],
  ['room-6.webp', 1400, 950, '#26382E', '#52655A', '#C7A274', 'Twin Non-View Room'],
];

for (const [name, w, h, c1, c2, acc, label] of specs) {
  const safeLabel = label.replace(/&/g, '&amp;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
      <linearGradient id="m" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FAF8F4" stop-opacity="0.1"/>
        <stop offset="100%" stop-color="#1B2B22" stop-opacity="0.58"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <path d="M0 ${h * 0.72} Q ${w * 0.25} ${h * 0.52} ${w * 0.52} ${h * 0.66} T ${w} ${h * 0.58} L ${w} ${h} L 0 ${h} Z" fill="#1B2B22" fill-opacity="0.38"/>
    <path d="M0 ${h * 0.82} Q ${w * 0.35} ${h * 0.68} ${w * 0.68} ${h * 0.78} T ${w} ${h * 0.72} L ${w} ${h} L 0 ${h} Z" fill="#111C16" fill-opacity="0.46"/>
    <rect width="${w}" height="${h}" fill="url(#m)"/>
    <circle cx="${w * 0.82}" cy="${h * 0.22}" r="${Math.min(w, h) * 0.11}" fill="${acc}" fill-opacity="0.2"/>
    <text x="${w * 0.06}" y="${h * 0.9}" fill="#FAF8F4" fill-opacity="0.78" font-family="Georgia, serif" font-size="${Math.round(w * 0.025)}" letter-spacing="2">${safeLabel}</text>
  </svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 82 }).toFile(path.join(outDir, name));
}
console.log(`Generated ${specs.length} editorial seed WebP images.`);
