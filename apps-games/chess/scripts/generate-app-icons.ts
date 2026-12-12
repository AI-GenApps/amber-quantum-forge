import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const APP_DIR = resolve(import.meta.dirname, "..");
const REPO_DIR = resolve(APP_DIR, "../..");
const SOURCE_DIR = join(REPO_DIR, ".agents/resources/2026-12-12/chess-icon-options");
const ASSET_CATALOG_DIR = join(APP_DIR, "ios/App/App/Assets.xcassets");
const PREVIEW_DIR = join(APP_DIR, "public/app-icons");

export const APP_ICONS = [
  {
    name: "Studio",
    assetSet: "AppIcon",
    sourcePath: join(SOURCE_DIR, "studio.png"),
    assetFilename: "AppIcon-512@2x.png",
    previewFilename: "studio.png",
  },
  {
    name: "Royal",
    assetSet: "Royal",
    sourcePath: join(SOURCE_DIR, "royal.png"),
    assetFilename: "Royal.png",
    previewFilename: "royal.png",
  },
  {
    name: "Paper",
    assetSet: "Paper",
    sourcePath: join(SOURCE_DIR, "paper.png"),
    assetFilename: "Paper.png",
    previewFilename: "paper.png",
  },
  {
    name: "Original",
    assetSet: "Original",
    sourcePath: join(APP_DIR, "resources/icon.png"),
    assetFilename: "Original.png",
    previewFilename: "original.png",
  },
  {
    name: "Tournament",
    assetSet: "Tournament",
    sourcePath: join(SOURCE_DIR, "tournament.png"),
    assetFilename: "Tournament.png",
    previewFilename: "tournament.png",
  },
] as const;

export async function renderAppIcon(sourcePath: string): Promise<Buffer> {
  return sharp(sourcePath)
    .resize(1024, 1024, { fit: "cover", position: "centre" })
    .flatten({ background: "#ffffff" })
    .removeAlpha()
    .png({ palette: true, quality: 100, effort: 10, dither: 1, compressionLevel: 9 })
    .toBuffer();
}

export async function generateAppIcons(): Promise<void> {
  await mkdir(PREVIEW_DIR, { recursive: true });

  for (const icon of APP_ICONS) {
    const assetDirectory = join(ASSET_CATALOG_DIR, `${icon.assetSet}.appiconset`);
    const iconBuffer = await renderAppIcon(icon.sourcePath);
    const contents = {
      images: [
        {
          idiom: "universal",
          size: "1024x1024",
          filename: icon.assetFilename,
          platform: "ios",
        },
      ],
      info: { author: "xcode", version: 1 },
    };

    await mkdir(assetDirectory, { recursive: true });
    await writeFile(join(assetDirectory, icon.assetFilename), iconBuffer);
    await writeFile(
      join(assetDirectory, "Contents.json"),
      `${JSON.stringify(contents, null, 2)}\n`,
    );
    await writeFile(
      join(PREVIEW_DIR, icon.previewFilename),
      await sharp(iconBuffer).resize(120, 120).png({ compressionLevel: 9 }).toBuffer(),
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await generateAppIcons();
