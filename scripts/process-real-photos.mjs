import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const defaultSourceDir =
  process.argv[2] ||
  'C:\\Users\\Anuk Indeepa\\.gemini\\antigravity\\brain\\905a5e14-ced6-4159-b14e-757f766b6a6d\\scratch\\raw-photos';

const outDir = path.join(process.cwd(), 'apps', 'web', 'public', 'images', 'seed');
fs.mkdirSync(outDir, { recursive: true });

if (!fs.existsSync(defaultSourceDir)) {
  console.error(`Source directory not found: ${defaultSourceDir}`);
  process.exit(1);
}

/**
 * Maps every semantic website slot to an authentic photograph downloaded
 * from https://grandhanthana.com, optimized to crisp WebP without upscaling
 * past native detail.
 */
const PHOTO_SPECS = [
  // Primary Heroes & Editorial Chapters
  {
    out: 'hero-hanthana.webp',
    src: 'images_hero-mountain.jpg',
    width: 1024,
    height: 768,
    position: 'centre',
  },
  {
    out: 'about-hero.webp',
    src: 'images_about-hero.jpg',
    width: 1024,
    height: 720,
    position: 'centre',
  },
  {
    out: 'about-story.webp',
    src: 'images_hospitality.jpg',
    width: 1024,
    height: 768,
    position: 'centre',
  },
  {
    out: 'heritage-main.webp',
    src: 'images_hospitality.jpg',
    width: 1024,
    height: 768,
    position: 'centre',
  },
  {
    out: 'heritage-detail.webp',
    src: 'images_gallery-5.jpg',
    width: 900,
    height: 1024,
    position: 'centre',
  },
  {
    out: 'outside-canopy.webp',
    src: 'images_gallery-1.jpg',
    width: 900,
    height: 1024,
    position: 'centre',
  },
  {
    out: 'outside-terrace.webp',
    src: 'images_gallery-6.jpg',
    width: 1024,
    height: 680,
    position: 'centre',
  },
  {
    out: 'outside-ridge.webp',
    src: 'images_about-hero.jpg',
    width: 1024,
    height: 720,
    position: 'north',
  },
  {
    out: 'dining-table.webp',
    src: 'images_gallery-6.jpg',
    width: 1024,
    height: 720,
    position: 'centre',
  },
  {
    out: 'dining-tea.webp',
    src: 'images_gallery-5.jpg',
    width: 900,
    height: 1024,
    position: 'centre',
  },
  {
    out: 'rooms-hero.webp',
    src: 'images_room-grand.jpg',
    width: 1024,
    height: 720,
    position: 'centre',
  },
  {
    out: 'book-hero.webp',
    src: 'images_room-deluxe.jpg',
    width: 1024,
    height: 680,
    position: 'centre',
  },
  {
    out: 'contact-hero.webp',
    src: 'images_gallery-1.jpg',
    width: 1024,
    height: 680,
    position: 'centre',
  },
  {
    out: 'experiences-hero.webp',
    src: 'images_gallery-3.jpg',
    width: 1024,
    height: 680,
    position: 'centre',
  },
  {
    out: 'gallery-hero.webp',
    src: 'images_gallery-4.jpg',
    width: 1024,
    height: 680,
    position: 'centre',
  },

  // 6 Room Categories
  {
    out: 'room-1.webp',
    src: 'images_room-grand.jpg',
    width: 1024,
    height: 740,
    position: 'centre',
  },
  {
    out: 'room-2.webp',
    src: 'images_room-deluxe.jpg',
    width: 1024,
    height: 740,
    position: 'south',
  },
  {
    out: 'room-3.webp',
    src: 'images_room-deluxe.jpg',
    extract: { left: 220, top: 240, width: 804, height: 603 },
    width: 1024,
    height: 768,
  },
  {
    out: 'room-4.webp',
    src: 'images_room-family.jpg',
    width: 1024,
    height: 740,
    position: 'centre',
  },
  {
    out: 'room-5.webp',
    src: 'images_room-twin.jpg',
    width: 1024,
    height: 740,
    position: 'north',
  },
  {
    out: 'room-6.webp',
    src: 'images_room-twin.jpg',
    extract: { left: 240, top: 240, width: 784, height: 588 },
    width: 1024,
    height: 768,
  },

  // Dedicated Kandy Heritage & Hanthana Nature Gallery / Experience / Attraction Photos
  {
    out: 'kandy-temple.webp',
    src: 'images_gallery-4.jpg',
    width: 1024,
    height: 768,
    position: 'centre',
  },
  {
    out: 'kandy-dancer.webp',
    src: 'images_gallery-2.jpg',
    width: 1024,
    height: 768,
    position: 'north',
  },
  {
    out: 'kandy-tusker.webp',
    src: 'images_gallery-3.jpg',
    width: 1024,
    height: 768,
    position: 'centre',
  },
  {
    out: 'hanthana-tea-harvest.webp',
    src: 'images_gallery-5.jpg',
    width: 1024,
    height: 768,
    position: 'centre',
  },
  {
    out: 'hanthana-valley-sunrise.webp',
    src: 'images_gallery-1.jpg',
    width: 1024,
    height: 768,
    position: 'centre',
  },
];

const results = [];

for (const spec of PHOTO_SPECS) {
  const inputPath = path.join(defaultSourceDir, spec.src);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Missing source photo: ${inputPath}`);
  }

  let pipeline = sharp(inputPath).rotate();
  if (spec.extract) {
    pipeline = pipeline.extract(spec.extract);
  }
  pipeline = pipeline.resize({
    width: spec.width,
    height: spec.height,
    fit: 'cover',
    position: spec.position || 'centre',
  });

  const outPath = path.join(outDir, spec.out);
  const info = await pipeline.webp({ quality: 86, effort: 5 }).toFile(outPath);

  results.push({
    file: spec.out,
    width: info.width,
    height: info.height,
    sizeBytes: info.size,
  });
}

console.log(`Processed ${results.length} real Grand Hanthana WebP photos into ${outDir}`);
console.log(JSON.stringify(results, null, 2));
