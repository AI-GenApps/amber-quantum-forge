/**
 * Post-processes what `capacitor-assets generate --android --ios` writes so the native projects stay small.
 *
 *   bun scripts/optimize-native-art.ts
 *
 * - iOS splash images: resized to 1366 px (the storyboard image size) and palette-compressed (about 0.8 MB, not 5 MB)
 * - Android splash images: palette-compressed at their density size
 * - removes the stale default `splash-2732x2732*.png` files that `cap add ios` leaves in the imageset
 * - writes the adaptive icon background colour (the flat colour of `resources/icon-background.png`)
 * The 1024 px App Store icon is left exactly as generated (opaque, no palette).
 */
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { ICON_BACKGROUND } from "./art-spec";

const APP = resolve(import.meta.dirname, "..");
const IOS_SPLASH = join(APP, "ios/App/App/Assets.xcassets/Splash.imageset");
const ANDROID_RES = join(APP, "android/app/src/main/res");
const IOS_SPLASH_SIZE = 1366;

const palette = { palette: true, quality: 90, effort: 10, dither: 1, compressionLevel: 9 } as const;

const recompress = async (path: string, size?: number): Promise<number> => {
  let image = sharp(path);
  if (size) image = image.resize(size, size, { fit: "cover" });
  const data = await image
    .flatten({ background: ICON_BACKGROUND })
    .removeAlpha()
    .png(palette)
    .toBuffer();
  writeFileSync(path, data);
  return data.length;
};

export const optimizeNativeArt = async (): Promise<Record<string, number>> => {
  const sizes: Record<string, number> = {};
  for (const name of readdirSync(IOS_SPLASH)) {
    const path = join(IOS_SPLASH, name);
    if (name.startsWith("splash-2732x2732")) rmSync(path);
    else if (name.endsWith(".png")) sizes[`ios/${name}`] = await recompress(path, IOS_SPLASH_SIZE);
  }
  for (const dir of readdirSync(ANDROID_RES)) {
    if (!dir.startsWith("drawable") || !readdirSync(join(ANDROID_RES, dir)).includes("splash.png"))
      continue;
    sizes[`android/${dir}`] = await recompress(join(ANDROID_RES, dir, "splash.png"));
  }
  writeFileSync(
    join(ANDROID_RES, "values/ic_launcher_background.xml"),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${ICON_BACKGROUND}</color>\n</resources>\n`,
  );
  return sizes;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sizes = await optimizeNativeArt();
  const total = Object.values(sizes).reduce((sum, bytes) => sum + bytes, 0);
  console.log(
    `optimised ${Object.keys(sizes).length} splash images, ${(total / 1e6).toFixed(2)} MB`,
  );
}
