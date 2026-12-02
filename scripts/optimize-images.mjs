// Converts PNG/JPG files in public/projects (and your photo in public/) to WebP,
// then moves the originals to /originals so they are not deployed.
// Run:  node scripts/optimize-images.mjs
import { mkdir, readdir, rename, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const ORIGINALS = path.join(ROOT, "originals");
const MAX_WIDTH = 1600;
const EXT = new Set([".png", ".jpg", ".jpeg"]);

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

async function findTargets() {
  const found = [];
  try {
    for await (const f of walk(path.join(PUBLIC, "projects"))) found.push(f);
  } catch {
    /* no projects folder yet */
  }
  for (const entry of await readdir(PUBLIC, { withFileTypes: true })) {
    if (entry.isFile()) found.push(path.join(PUBLIC, entry.name));
  }
  return found.filter((f) => {
    const name = path.basename(f).toLowerCase();
    // og.* must stay PNG/JPG: link-preview crawlers do not reliably read WebP.
    return EXT.has(path.extname(f).toLowerCase()) && !name.startsWith("og.");
  });
}

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} kB`;

const files = await findTargets();
if (files.length === 0) {
  console.log("Nothing to convert.");
}

for (const file of files) {
  const rel = path.relative(PUBLIC, file);
  const out = file.replace(/\.(png|jpe?g)$/i, ".webp");

  await sharp(file)
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(out);

  const before = (await stat(file)).size;
  const after = (await stat(out)).size;

  const dest = path.join(ORIGINALS, rel);
  await mkdir(path.dirname(dest), { recursive: true });
  await rename(file, dest);

  console.log(`${rel}: ${kb(before)} -> ${kb(after)}`);
}       