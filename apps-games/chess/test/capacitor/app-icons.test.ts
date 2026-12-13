import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { APP_ICONS, renderAppIcon } from "../../scripts/generate-app-icons";
import { APP_DIR, hasAlpha, IOS_APP, pngInfo, samePicture } from "./files";

const ASSET_CATALOG_DIR = join(IOS_APP, "Assets.xcassets");
const PREVIEW_DIR = join(APP_DIR, "public/app-icons");

describe("iOS app icon catalog", () => {
  it("keeps Studio primary and declares the named alternate icon sets", () => {
    expect(APP_ICONS.map((icon) => [icon.name, icon.assetSet])).toEqual([
      ["Studio", "AppIcon"],
      ["Royal", "Royal"],
      ["Paper", "Paper"],
      ["Original", "Original"],
      ["Tournament", "Tournament"],
    ]);

    const appIconSets = readdirSync(ASSET_CATALOG_DIR)
      .filter((name) => name.endsWith(".appiconset"))
      .map((name) => name.replace(/\.appiconset$/, ""))
      .sort();
    expect(appIconSets).toEqual(["AppIcon", "Original", "Paper", "Royal", "Tournament"]);

    for (const icon of APP_ICONS) {
      const directory = join(ASSET_CATALOG_DIR, `${icon.assetSet}.appiconset`);
      const contents = JSON.parse(readFileSync(join(directory, "Contents.json"), "utf8")) as {
        images: { idiom: string; size: string; filename: string; platform: string }[];
      };
      expect(contents.images).toEqual([
        {
          idiom: "universal",
          size: "1024x1024",
          filename: icon.assetFilename,
          platform: "ios",
        },
      ]);
      expect(existsSync(join(directory, icon.assetFilename))).toBe(true);
    }
  });

  it("keeps the original source and writes matching opaque icons and previews", async () => {
    const originalSource = readFileSync(join(APP_DIR, "resources/icon.png"));
    expect(originalSource.length).toBeGreaterThan(10_000);

    for (const icon of APP_ICONS) {
      const asset = join(ASSET_CATALOG_DIR, `${icon.assetSet}.appiconset`, icon.assetFilename);
      const preview = join(PREVIEW_DIR, icon.previewFilename);
      const expected = await renderAppIcon(icon.sourcePath);
      const expectedPreview = await sharp(expected)
        .resize(120, 120)
        .png({ compressionLevel: 9 })
        .toBuffer();

      expect(await samePicture(readFileSync(asset), expected)).toBe(true);
      expect(await samePicture(readFileSync(preview), expectedPreview)).toBe(true);
      expect([pngInfo(asset).width, pngInfo(asset).height]).toEqual([1024, 1024]);
      expect(hasAlpha(pngInfo(asset))).toBe(false);
      expect([pngInfo(preview).width, pngInfo(preview).height]).toEqual([120, 120]);
      expect(hasAlpha(pngInfo(preview))).toBe(false);
    }
  });
});
