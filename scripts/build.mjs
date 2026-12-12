import { mkdir, readdir, copyFile, rm, cp } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const output = path.join(root, "public");
const allowed = /\.(html|css|js|json|webmanifest|png|svg|jpe?g|webp|ico)$/i;

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const entry of await readdir(root, { withFileTypes: true })) {
  if (!entry.isFile() || !allowed.test(entry.name)) continue;
  await copyFile(path.join(root, entry.name), path.join(output, entry.name));
}

const assetsSource = path.join(root, "assets");
try {
  await cp(assetsSource, path.join(output, "assets"), { recursive: true });
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

// Le catalogue du compagnon vit dans src/companion/ (partagé client + futur serveur IA)
// mais doit être servi au navigateur -> on le copie dans public/companion/.
try {
  await cp(path.join(root, "src", "companion"), path.join(output, "companion"), { recursive: true });
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

console.log("Static site assets copied to ./public");
