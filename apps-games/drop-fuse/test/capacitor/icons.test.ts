import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ANDROID_RES, APP_DIR, hasAlpha, IOS_APP, pngInfo, read } from "./files";

const DENSITIES = [
  ["mdpi", 48],
  ["hdpi", 72],
  ["xhdpi", 96],
  ["xxhdpi", 144],
  ["xxxhdpi", 192],
] as const;

const SIZES: Record<string, [number, number]> = {
  "icon.png": [1024, 1024],
  "icon-foreground.png": [1024, 1024],
  "icon-background.png": [1024, 1024],
  "splash.png": [2732, 2732],
  "splash-dark.png": [2732, 2732],
};

const resource = (name: string): string => join(APP_DIR, "resources", name);

describe("resources/ brand sources (accepted art, converted in G5)", () => {
  it("holds the five source PNGs at the stated sizes, plus the store folder", () => {
    expect(readdirSync(join(APP_DIR, "resources")).sort()).toEqual(
      [...Object.keys(SIZES), "store"].sort(),
    );
    for (const [name, [width, height]] of Object.entries(SIZES)) {
      const info = pngInfo(resource(name));
      expect([name, info.width, info.height]).toEqual([name, width, height]);
    }
  });

  it("keeps the icon opaque, the foreground transparent and the splash opaque", () => {
    const at = (name: string) => pngInfo(resource(name));
    expect(hasAlpha(at("icon.png"))).toBe(false);
    expect(hasAlpha(at("icon-background.png"))).toBe(false);
    expect(hasAlpha(at("splash.png"))).toBe(false);
    expect(hasAlpha(at("splash-dark.png"))).toBe(false);
    expect(hasAlpha(at("icon-foreground.png"))).toBe(true);
  });
});

describe("android launcher icons", () => {
  it("has launcher, round and adaptive foreground icons in all five densities", () => {
    for (const [density, size] of DENSITIES) {
      for (const name of ["ic_launcher", "ic_launcher_round", "ic_launcher_foreground"]) {
        const path = join(ANDROID_RES, `mipmap-${density}`, `${name}.png`);
        expect(existsSync(path), path).toBe(true);
        const info = pngInfo(path);
        expect(info.bytes, path).toBeGreaterThan(200);
        expect(info.width, path).toBe(info.height);
        if (name !== "ic_launcher_foreground") expect(info.width, path).toBe(size);
      }
    }
  });

  it("declares adaptive icons for the launcher and the round launcher", () => {
    for (const name of ["ic_launcher", "ic_launcher_round"]) {
      const xml = read(ANDROID_RES, "mipmap-anydpi-v26", `${name}.xml`);
      expect(xml).toContain("<adaptive-icon");
      expect(xml).toContain("@mipmap/ic_launcher_foreground");
      expect(xml).toContain("@mipmap/ic_launcher_background");
    }
  });

  it("has portrait splash images for light and dark", () => {
    for (const dir of [
      "drawable",
      "drawable-night",
      "drawable-port-xxxhdpi",
      "drawable-port-night-xxxhdpi",
    ]) {
      expect(pngInfo(join(ANDROID_RES, dir, "splash.png")).bytes, dir).toBeGreaterThan(1000);
    }
  });
});

describe("ios app icon and splash", () => {
  it("has a 1024 marketing icon without alpha", () => {
    const set = join(IOS_APP, "Assets.xcassets/AppIcon.appiconset");
    const contents = JSON.parse(read(set, "Contents.json")) as {
      images: { size: string; filename: string }[];
    };
    const marketing = contents.images.find((image) => image.size === "1024x1024");
    expect(marketing?.filename).toBeDefined();
    const info = pngInfo(join(set, marketing?.filename ?? ""));
    expect([info.width, info.height]).toEqual([1024, 1024]);
    expect(hasAlpha(info)).toBe(false);
    expect(info.bytes).toBeGreaterThan(10_000);
  });

  it("has light and dark splash images listed in the imageset and no stray default splash", () => {
    const set = join(IOS_APP, "Assets.xcassets/Splash.imageset");
    const contents = JSON.parse(read(set, "Contents.json")) as {
      images: { filename: string; appearances?: { value: string }[] }[];
    };
    const dark = contents.images.filter((i) => i.appearances?.some((a) => a.value === "dark"));
    const light = contents.images.filter((i) => i.appearances === undefined);
    expect(dark.length).toBe(3);
    expect(light.length).toBe(3);
    for (const image of contents.images) {
      const info = pngInfo(join(set, image.filename));
      expect([image.filename, info.width, info.height]).toEqual([image.filename, 2732, 2732]);
    }
    expect(readdirSync(set).filter((name) => name.endsWith(".png")).length).toBe(6);
  });
});
