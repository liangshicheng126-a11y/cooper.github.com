import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";

// Re-encode only exported copies. Keep source assets, URLs, dimensions and pixels.
const root = path.resolve(process.argv[2] ?? "out");
const photos = path.join(root, "photos");
const candidates = [];
async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(file);
    else if (entry.isFile() && /\.png$/i.test(entry.name)) {
      const bytes = (await stat(file)).size;
      if (bytes >= 5_000_000) candidates.push({ file, bytes });
    }
  }
}
async function pixelHash(input) {
  const hash = createHash("sha256");
  for await (const chunk of sharp(input).raw()) hash.update(chunk);
  return hash.digest("hex");
}
await collect(photos);
let saved = 0;
for (const { file, bytes } of candidates) {
  const source = await readFile(file);
  const metadata = await sharp(source).metadata();
  if (metadata.depth !== "uchar" || (metadata.pages ?? 1) > 1) continue;
  const encoded = await sharp(source).keepMetadata()
    .png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toBuffer();
  if (encoded.length >= bytes) continue;
  const result = await sharp(encoded).metadata();
  if (metadata.width !== result.width || metadata.height !== result.height ||
      metadata.channels !== result.channels ||
      await pixelHash(source) !== await pixelHash(encoded)) {
    console.warn(`Keeping original export because pixel verification failed: ${path.relative(root, file)}`);
    continue;
  }
  await writeFile(file, encoded);
  saved += bytes - encoded.length;
  console.log(`${path.relative(root, file)}: ${bytes} -> ${encoded.length} bytes; identical pixels.`);
}
console.log(`Lossless PNG optimization saved ${saved} bytes (${(saved / 1_000_000).toFixed(1)} MB).`);
