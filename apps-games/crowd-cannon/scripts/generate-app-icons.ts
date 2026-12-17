import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const APP_DIR = resolve(import.meta.dirname, "..");
const ICON_SOURCE = join(APP_DIR, "resources/icon.png");
const ICON_SET = join(APP_DIR, "ios/App/App/Assets.xcassets/AppIcon.appiconset");
const ICON_FILENAME = "AppIcon-512@2x.png";

/** The App Store rejects icons with an alpha channel, so the source is flattened onto white. */
export async function renderAppIcon(sourcePath: string): Promise<Buffer> {
  return sharp(sourcePath)
    .resize(1024, 1024, { fit: "cover", position: "centre" })
    .flatten({ background: "#ffffff" })
    .removeAlpha()
    .png({ palette: true, quality: 100, effort: 10, dither: 1, compressionLevel: 9 })
    .toBuffer();
}

export async function generateAppIcons(): Promise<void> {
  const contents = {
    images: [{ idiom: "universal", size: "1024x1024", filename: ICON_FILENAME, platform: "ios" }],
    info: { author: "xcode", version: 1 },
  };
  await mkdir(ICON_SET, { recursive: true });
  await writeFile(join(ICON_SET, ICON_FILENAME), await renderAppIcon(ICON_SOURCE));
  await writeFile(join(ICON_SET, "Contents.json"), `${JSON.stringify(contents, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await generateAppIcons();
