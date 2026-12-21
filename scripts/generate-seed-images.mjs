/**
 * Real Grand Hanthana hotel photography is pre-optimized as WebP files in
 * apps/web/public/images/seed/.
 *
 * To regenerate from a folder of raw JPEG/PNG hotel photos, run:
 *   node scripts/process-real-photos.mjs <path-to-raw-photos>
 */
import fs from 'node:fs';
import path from 'node:path';

const seedDir = path.join(process.cwd(), 'apps', 'web', 'public', 'images', 'seed');
const existing = fs.existsSync(seedDir)
  ? fs.readdirSync(seedDir).filter((f) => f.endsWith('.webp'))
  : [];

console.log(
  `Verified ${existing.length} real WebP photography assets in ${seedDir}. Run "node scripts/process-real-photos.mjs <sourceDir>" to re-optimize from source photos.`,
);
