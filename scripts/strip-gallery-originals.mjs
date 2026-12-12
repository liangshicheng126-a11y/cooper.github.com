import { access, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";

// Poster and photography originals (often 5–35 MB each) stay in the repository but are
// not published. The site serves the _thumb / _display / _large WebP versions that
// optimize-gallery-images.mjs makes at build time, which keeps the Pages site far
// below GitHub's 1 GB limit. A missing WebP version stops the deploy instead of
// publishing a gallery with broken images.
const root = path.resolve(process.argv[2] ?? "out");
const GALLERIES = ["posters", "photography"];
const VARIANT_DIRS = ["_thumb", "_display", "_large"];

let removed = 0;
let bytes = 0;
const missing = [];

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function strip(galleryRoot, directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (VARIANT_DIRS.includes(entry.name)) continue;
      await strip(galleryRoot, target);
      continue;
    }
    if (!entry.isFile()) continue;
    // iPhone HEIC files cannot be shown in browsers and are never listed in the galleries.
    const isHeic = /\.hei[cf]$/i.test(entry.name);
    if (!isHeic && !/\.(jpe?g|png|webp|avif|gif)$/i.test(entry.name)) continue;

    if (!isHeic) {
      const relative = path.relative(galleryRoot, target).replace(/\.[^.]+$/, ".webp");
      for (const variant of VARIANT_DIRS) {
        const variantFile = path.join(galleryRoot, variant, relative);
        if (!(await exists(variantFile))) missing.push(path.relative(root, variantFile));
      }
    }

    bytes += (await stat(target)).size;
    await rm(target);
    removed += 1;
  }
}

for (const gallery of GALLERIES) {
  const galleryRoot = path.join(root, "photos", gallery);
  if (!(await exists(galleryRoot))) continue;
  await strip(galleryRoot, galleryRoot);
}

if (missing.length > 0) {
  console.error(`Missing ${missing.length} WebP version(s), for example:`);
  for (const file of missing.slice(0, 10)) console.error(`  ${file}`);
  throw new Error("Gallery WebP versions are missing; run the image optimizer before deploying.");
}

console.log(
  `Left ${removed} poster/photography original(s) out of the published site (${(bytes / 1_000_000).toFixed(1)} MB).`,
);
