import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  FOREGROUND_SAFE,
  ICON_SIZE,
  INDIGO_RGB,
  renderBrandSources,
  SOURCE_FILES,
  SPLASH_SAFE,
  SPLASH_SIZE,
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
    expect(hasAlpha(at("icon.png"))).toBe(false);
    expect(hasAlpha(at("icon-background.png"))).toBe(false);
    expect(hasAlpha(at("splash.png"))).toBe(false);
    expect(hasAlpha(at("splash-dark.png"))).toBe(false);
    expect(hasAlpha(at("icon-foreground.png"))).toBe(true);
  });

  it("renders the sources from the accepted icon to the stated specs", async () => {
    const files = await renderBrandSources();
    expect(Object.keys(files).sort()).toEqual([...SOURCE_FILES].sort());
    for (const [name, data] of Object.entries(files)) {
      expect(data.subarray(1, 4).toString("ascii"), name).toBe("PNG");
      expect(data.readUInt32BE(16), name).toBe((SIZES[name] ?? [0, 0])[0]);
      expect(data.readUInt32BE(20), name).toBe((SIZES[name] ?? [0, 0])[1]);
    }
  });

  it("paints indigo backgrounds with the accepted icon artwork in the middle", async () => {
    const indigo = [INDIGO_RGB.r, INDIGO_RGB.g, INDIGO_RGB.b];
    const [cr, cg, cb] = await pixel(resource("icon.png"), 4, 4);
    expect(Math.max(cr ?? 255, cg ?? 255)).toBeLessThan(60);
    expect(cb).toBeGreaterThan(cr ?? 255);
    expect(await pixel(resource("icon-background.png"), 500, 500)).toEqual(indigo);
    const last = SPLASH_SIZE - 1;
    for (const [x, y] of [
      [0, 0],
      [last, 0],
      [0, last],
      [last, last],
    ] as const) {
      expect(await pixel(resource("splash.png"), x, y)).toEqual(indigo);
    }
    // The saffron ring of the disc sits at the left edge of the disc, on the icon's centre row.
    const [r, g, b] = await pixel(resource("icon.png"), 160, 492);
    expect(r).toBeGreaterThan(200);
    expect(g).toBeGreaterThan(120);
    expect(b).toBeLessThan(110);
  });

  it("keeps the splash motif inside the 1200 px safe square", async () => {
    const half = SPLASH_SAFE / 2;
    const centre = SPLASH_SIZE / 2;
    const outside = centre - half - 4;
    const indigo = [INDIGO_RGB.r, INDIGO_RGB.g, INDIGO_RGB.b];
    expect(await pixel(resource("splash.png"), centre, outside)).toEqual(indigo);
    expect(await pixel(resource("splash.png"), outside, centre)).toEqual(indigo);
    expect(await pixel(resource("splash.png"), centre, centre)).not.toEqual(indigo);
  });

  it("keeps the adaptive foreground inside the 66 percent safe zone", async () => {
    const margin = Math.floor((ICON_SIZE - FOREGROUND_SAFE) / 2);
    const { data, info } = await sharp(resource("icon-foreground.png"))
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (let y = 0; y < info.height; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        const inside = x >= margin - 1 && x < ICON_SIZE - margin + 1;
        const insideY = y >= margin - 1 && y < ICON_SIZE - margin + 1;
        if (inside && insideY) continue;
        expect(data[(y * info.width + x) * info.channels + 3]).toBe(0);
      }
    }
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
      const info = pngInfo(join(ANDROID_RES, dir, "splash.png"));
      expect(info.bytes, dir).toBeGreaterThan(1000);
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

  it("has light and dark splash images listed in the imageset", () => {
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
