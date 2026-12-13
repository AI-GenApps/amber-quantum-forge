import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const APP_DIR = resolve(import.meta.dirname, "..");
const ASSET_CATALOG_DIR = join(APP_DIR, "ios/App/App/Assets.xcassets");

/** The one iOS app icon: the accepted icon, flattened and opaque (the App Store rejects alpha). */
export const APP_ICON = {
  assetSet: "AppIcon",
  sourcePath: join(APP_DIR, "resources/icon.png"),
  assetFilename: "AppIcon-512@2x.png",
} as const;

export async function renderAppIcon(sourcePath: string): Promise<Buffer> {
  return sharp(sourcePath)
    .resize(1024, 1024, { fit: "cover", position: "centre" })
    .flatten({ background: "#ffffff" })
    .removeAlpha()
    .png({ palette: true, quality: 100, effort: 10, dither: 1, compressionLevel: 9 })
    .toBuffer();
}

export async function generateAppIcons(): Promise<void> {
  const directory = join(ASSET_CATALOG_DIR, `${APP_ICON.assetSet}.appiconset`);
  const contents = {
    images: [
      {
        idiom: "universal",
        size: "1024x1024",
        filename: APP_ICON.assetFilename,
        platform: "ios",
      },
    ],
    info: { author: "xcode", version: 1 },
  };
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(directory, APP_ICON.assetFilename),
    await renderAppIcon(APP_ICON.sourcePath),
  );
  await writeFile(join(directory, "Contents.json"), `${JSON.stringify(contents, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await generateAppIcons();
