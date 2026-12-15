// בונה את התיקייה www לאפליקציות (iOS/Android) מתוך קבצי האתר.
// מעתיק רק את מה שהאפליקציה צריכה, בלי קבצי Vercel ובלי תיקיות פיתוח.
import { cpSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');
const skipFiles = new Set(['package.json', 'package-lock.json', 'capacitor.config.json', 'vercel.json', 'codemagic.yaml']);
const keepDirs = new Set(['icons', 'vendor', 'fonts']);

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
let n = 0;
for (const f of readdirSync(root)) {
  const p = join(root, f);
  if (statSync(p).isDirectory()) {
    if (keepDirs.has(f)) { cpSync(p, join(out, f), { recursive: true }); n++; }
    continue;
  }
  if (skipFiles.has(f) || !/\.(html|js|css|ico|webmanifest|png|svg)$/.test(f)) continue;
  cpSync(p, join(out, f)); n++;
}
console.log(`www: ${n} קבצים ותיקיות הועתקו`);
