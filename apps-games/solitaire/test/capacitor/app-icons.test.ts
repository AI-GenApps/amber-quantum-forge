import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_ICON, renderAppIcon } from "../../scripts/generate-app-icons";
import { hasAlpha, IOS_APP, pngInfo, samePicture } from "./files";

describe("iOS app icon", () => {
  const directory = join(IOS_APP, "Assets.xcassets", `${APP_ICON.assetSet}.appiconset`);

  it("declares one universal 1024 icon", () => {
    const contents = JSON.parse(readFileSync(join(directory, "Contents.json"), "utf8")) as {
      images: { idiom: string; size: string; filename: string; platform: string }[];
    };
    expect(contents.images).toEqual([
      { idiom: "universal", size: "1024x1024", filename: APP_ICON.assetFilename, platform: "ios" },
    ]);
  });

  it("is the accepted icon, rendered opaque (the App Store rejects alpha)", async () => {
    const asset = join(directory, APP_ICON.assetFilename);
    expect(await samePicture(readFileSync(asset), await renderAppIcon(APP_ICON.sourcePath))).toBe(
      true,
    );
    const info = pngInfo(asset);
    expect([info.width, info.height]).toEqual([1024, 1024]);
    expect(hasAlpha(info)).toBe(false);
    expect(info.bytes).toBeGreaterThan(10_000);
  });
});
