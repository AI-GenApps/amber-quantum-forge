import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  FOREGROUND_SAFE,
  ICON_SIZE,
  ICON_TEAL_RGB,
  renderBrandSources,
  SOURCE_FILES,
  SPLASH_SAFE,
  SPLASH_SIZE,
  TABLE_TEAL_RGB,
} from "../../scripts/render-brand-sources";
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
const rgb = (c: { r: number; g: number; b: number }): number[] => [c.r, c.g, c.b];

async function pixel(path: string, x: number, y: number): Promise<number[]> {
  const { data, info } = await sharp(path).raw().toBuffer({ resolveWithObject: true });
  const at = (y * info.width + x) * info.channels;
  return Array.from(data.subarray(at, at + info.channels));
}

describe("resources/ brand sources", () => {
  it("holds exactly the five source PNGs at the stated sizes", () => {
    expect(readdirSync(join(APP_DIR, "resources")).sort()).toEqual([...SOURCE_FILES].sort());
    for (const [name, [width, height]] of Object.entries(SIZES)) {
      const info = pngInfo(resource(name));
      expect([name, info.width, info.height]).toEqual([name, width, height]);
    }
  });

  it("keeps the icon opaque, the foreground transparent and the splash opaque", () => {
    const at = (name: string) => pngInfo(resource(name));
    for (const name of ["icon.png", "icon-background.png", "splash.png", "splash-dark.png"]) {
      expect(hasAlpha(at(name)), name).toBe(false);
    }
    expect(hasAlpha(at("icon-foreground.png"))).toBe(true);
  });

  it("renders the committed sources from the accepted icon and foreground art", async () => {
    const files = await renderBrandSources();
    expect(Object.keys(files).sort()).toEqual([...SOURCE_FILES].sort());
    for (const [name, data] of Object.entries(files)) {
      expect(data.subarray(1, 4).toString("ascii"), name).toBe("PNG");
      expect(data.readUInt32BE(16), name).toBe((SIZES[name] ?? [0, 0])[0]);
      expect(data.readUInt32BE(20), name).toBe((SIZES[name] ?? [0, 0])[1]);
    }
  });

  it("paints the adaptive background in the icon's teal and the splash in the table teal", async () => {
    // The accepted icon is deep teal everywhere outside the card.
    const [r, g, b] = await pixel(resource("icon.png"), 4, 4);
    expect([r, g, b]).toEqual(rgb(ICON_TEAL_RGB));
    expect(await pixel(resource("icon-background.png"), 500, 500)).toEqual(rgb(ICON_TEAL_RGB));
    const last = SPLASH_SIZE - 1;
    for (const [x, y] of [
      [0, 0],
      [last, 0],
      [0, last],
      [last, last],
    ] as const) {
      expect(await pixel(resource("splash.png"), x, y)).toEqual(rgb(TABLE_TEAL_RGB));
    }
  });

  it("keeps the splash mark inside the 1200 px safe square", async () => {
    const outside = SPLASH_SIZE / 2 - SPLASH_SAFE / 2 - 4;
    const centre = SPLASH_SIZE / 2;
    expect(await pixel(resource("splash.png"), centre, outside)).toEqual(rgb(TABLE_TEAL_RGB));
    expect(await pixel(resource("splash.png"), outside, centre)).toEqual(rgb(TABLE_TEAL_RGB));
  });

  it("keeps the adaptive foreground inside the 66 percent safe zone", async () => {
    const margin = Math.floor((ICON_SIZE - FOREGROUND_SAFE) / 2);
    const { data, info } = await sharp(resource("icon-foreground.png"))
      .raw()
      .toBuffer({ resolveWithObject: true });
    let leaked = 0;
    for (let y = 0; y < info.height; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        const inside =
          x >= margin && x < ICON_SIZE - margin && y >= margin && y < ICON_SIZE - margin;
        if (!inside && (data[(y * info.width + x) * info.channels + 3] ?? 0) > 8) leaked += 1;
      }
    }
    expect(leaked).toBe(0);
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

describe("ios splash", () => {
  it("has light and dark splash images listed in the imageset", () => {
    const set = join(IOS_APP, "Assets.xcassets/Splash.imageset");
    const contents = JSON.parse(read(set, "Contents.json")) as {
      images: { filename: string; appearances?: { value: string }[] }[];
    };
    const dark = contents.images.filter((i) => i.appearances?.some((a) => a.value === "dark"));
    const light = contents.images.filter((i) => i.appearances === undefined);
    expect([dark.length, light.length]).toEqual([3, 3]);
    for (const image of contents.images) {
      const info = pngInfo(join(set, image.filename));
      expect([image.filename, info.width, info.height]).toEqual([image.filename, 2732, 2732]);
    }
    expect(readdirSync(set).filter((name) => name.endsWith(".png")).length).toBe(6);
  });
});
