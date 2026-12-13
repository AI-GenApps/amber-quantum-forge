import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";

/**
 * `capacitor-assets` writes the splash at ten Android densities and three iOS scales, all as
 * truecolour PNGs (about 30 MB). The splash is a smooth gradient with one icon, so a dithered
 * 256 colour palette keeps it clean and cuts the committed size by about two thirds. Run by
 * `bun run brand:assets` right after `capacitor-assets generate`.
 */
const APP = resolve(import.meta.dirname, "..");
const ROOTS = [
  join(APP, "android/app/src/main/res"),
  join(APP, "ios/App/App/Assets.xcassets/Splash.imageset"),
];

async function* walk(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (/(^|\/)(splash\.png|Default@.*\.png)$/.test(path)) yield path;
  }
}

let before = 0;
let after = 0;
for (const root of ROOTS) {
  for await (const file of walk(root)) {
    const input = await readFile(file);
    const output = await sharp(input)
      .flatten({ background: "#0B2A3A" })
      .png({ palette: true, quality: 92, effort: 10, dither: 1, compressionLevel: 9 })
      .toBuffer();
    before += input.length;
    if (output.length < input.length) {
      await writeFile(file, output);
      after += output.length;
    } else {
      after += input.length;
    }
  }
}
console.log(`splash PNGs: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
