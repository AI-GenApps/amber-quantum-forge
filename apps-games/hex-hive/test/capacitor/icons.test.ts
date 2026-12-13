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

describe("resources/ brand sources", () => {
  it("holds the five source PNGs at the stated sizes (plus the store feature graphic)", () => {
    const names = readdirSync(join(APP_DIR, "resources"));
    for (const name of Object.keys(SIZES)) expect(names).toContain(name);
    for (const [name, [width, height]] of Object.entries(SIZES)) {
      const info = pngInfo(resource(name));
      expect([name, info.width, info.height]).toEqual([name, width, height]);
    }
  });

  it("keeps the icon opaque, the foreground transparent and the splash opaque", () => {
    expect(hasAlpha(pngInfo(resource("icon.png")))).toBe(false);
    expect(hasAlpha(pngInfo(resource("icon-background.png")))).toBe(false);
    expect(hasAlpha(pngInfo(resource("splash.png")))).toBe(false);
    expect(hasAlpha(pngInfo(resource("splash-dark.png")))).toBe(false);
    expect(hasAlpha(pngInfo(resource("icon-foreground.png")))).toBe(true);
  });
});

describe("iOS icon and splash", () => {
  const catalog = join(IOS_APP, "Assets.xcassets");

  it("has one opaque 1024 App Store icon", () => {
    const contents = JSON.parse(read(catalog, "AppIcon.appiconset/Contents.json")) as {
      images: { filename: string; size: string }[];
    };
    expect(contents.images).toHaveLength(1);
    const file = join(catalog, "AppIcon.appiconset", contents.images[0]?.filename ?? "");
    const info = pngInfo(file);
    expect([info.width, info.height]).toEqual([1024, 1024]);
    expect(hasAlpha(info)).toBe(false);
  });

  it("has light and dark splash images at three scales", () => {
    const names = readdirSync(join(catalog, "Splash.imageset")).filter((f) => f.endsWith(".png"));
    expect(names).toHaveLength(6);
    expect(names.filter((n) => n.includes("-dark"))).toHaveLength(3);
  });
});

describe("Android icons and splash", () => {
  it("has launcher, round and adaptive layers in every density", () => {
    for (const [density, size] of DENSITIES) {
      for (const name of ["ic_launcher", "ic_launcher_round"]) {
        const path = join(ANDROID_RES, `mipmap-${density}`, `${name}.png`);
        expect(existsSync(path), path).toBe(true);
        expect(pngInfo(path).width, path).toBe(size);
      }
      const layer = pngInfo(join(ANDROID_RES, `mipmap-${density}`, "ic_launcher_foreground.png"));
      expect(layer.width).toBe(size);
      expect(hasAlpha(layer)).toBe(true);
    }
  });

  it("has a light and a dark splash", () => {
    expect(existsSync(join(ANDROID_RES, "drawable/splash.png"))).toBe(true);
    expect(existsSync(join(ANDROID_RES, "drawable-night/splash.png"))).toBe(true);
  });
});
