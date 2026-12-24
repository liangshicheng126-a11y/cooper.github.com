import { readdir, stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "out");
const limit = 1_000_000_000;
const files = [];

async function scan(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Pages output contains a symbolic link: ${target}`);
    if (entry.isDirectory()) await scan(target);
    else if (entry.isFile()) files.push({ path: path.relative(root, target), bytes: (await stat(target)).size });
  }
}

// niuniu/ is the backup address of the demo for visitors in mainland China; aurora/ has no other address.
for (const name of ["index.html", "niuniu/index.html", "aurora/index.html"]) {
  const file = await stat(path.join(root, name));
  if (!file.isFile() || file.size === 0) throw new Error(`Missing or empty required Pages file: ${name}`);
}
for (const name of ["xinggui"]) {
  try {
    await stat(path.join(root, name));
    throw new Error(`Root-domain output must not contain ${name}/`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
await scan(root);
const total = files.reduce((sum, file) => sum + file.bytes, 0);
console.log(`Pages output: ${files.length} files, ${total} bytes (${(total / 1_000_000).toFixed(1)} MB).`);
console.log("Largest files:");
for (const file of files.sort((a, b) => b.bytes - a.bytes).slice(0, 10)) {
  console.log(`  ${file.bytes} bytes  ${file.path}`);
}
if (total > limit) throw new Error(`Pages output exceeds the 1 GB published-site limit: ${total} bytes.`);
if (total > limit * 0.9) console.warn("Pages output is above 90% of the 1 GB limit; monitor growth.");
