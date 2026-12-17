import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

/**
 * Builds the two files `@capacitor/assets` needs besides the committed `icon.png` and
 * `icon-foreground.png`: the adaptive icon background and the launch image. Both come from the game's own
 * art and palette (`src/brand.ts`), so the launch screen matches the first screen of the game.
 */
const RESOURCES = resolve(import.meta.dirname, "../resources");
const NIGHT = "#0F1230";
const NIGHT_RAISED = "#1A1F4A";
const SPLASH_SIZE = 2732;
/** The launch image is a centred horn on the night field; the horn takes about a third of the width. */
const SPLASH_MOTIF = 1100;

export async function renderIconBackground(): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><radialGradient id="g" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="${NIGHT_RAISED}"/><stop offset="1" stop-color="${NIGHT}"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#g)"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

export async function renderSplash(): Promise<Buffer> {
  const motif = await sharp(join(RESOURCES, "icon-foreground.png"))
    .trim()
    .resize(SPLASH_MOTIF, SPLASH_MOTIF, { fit: "inside" })
    .toBuffer();
  return sharp({
    create: { width: SPLASH_SIZE, height: SPLASH_SIZE, channels: 3, background: NIGHT },
  })
    .composite([{ input: motif, gravity: "centre" }])
    .png({ palette: true, quality: 100, effort: 10, compressionLevel: 9 })
    .toBuffer();
}

export async function generateNativeArt(): Promise<void> {
  await writeFile(join(RESOURCES, "icon-background.png"), await renderIconBackground());
  const splash = await renderSplash();
  // The game has one look, dark: the light and dark launch images are the same.
  await writeFile(join(RESOURCES, "splash.png"), splash);
  await writeFile(join(RESOURCES, "splash-dark.png"), splash);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await generateNativeArt();
