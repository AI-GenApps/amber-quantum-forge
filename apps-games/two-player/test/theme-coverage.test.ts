import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ROOM_GAMES as CATALOG } from "../../two-player-shared/src/catalog";
import { arenaCover, cover, loadTheme } from "../../two-player-shared/src/themes/gallery";
import type { manifest } from "../../two-player-shared/src/themes/manifest";
import { themes } from "../../two-player-shared/src/themes/registry";

type Art = ReturnType<typeof manifest>;
const manifests = import.meta.glob<Art>("../../two-player-shared/src/games/*/theme-manifest.ts", {
  eager: true,
  import: "art",
});
const files = import.meta.glob<string>("../../two-player-shared/src/games/*/artwork/**/*", {
  query: "?raw",
  eager: true,
  import: "default",
});
const legacy = readFileSync("scripts/themes/legacy.txt", "utf8").trim().split("\n").filter(Boolean);
const historical = new Set<string>();
for (let i = 2; i <= 8; i++) {
  for (const line of readFileSync("../../tasks/epics/41-five-themes/wave-0" + i + ".csv", "utf8")
    .trim()
    .split("\n")
    .slice(1)) {
    const [, , id, , slug] = line.split(",");
    historical.add(id + "-" + slug);
  }
}
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
function validate(key: string, art: Art | undefined, assets = files, seen = new Set<string>()) {
  if (!art || art.game !== key) throw Error(key + " missing artwork");
  const declared = new Set<string>();
  for (const id of themes) {
    const e = art.entries[id];
    if (!e) throw Error(key + " missing " + id);
    if (e.library !== "studio-v1" || !e.slots.length || !e.revision)
      throw Error("invalid library or slots");
    if (
      !["ready", "active", "pause", "result", ...art.entries.pop.states].every((state) =>
        e.states.includes(state),
      )
    )
      throw Error("missing states");
    const base = "../games/" + key + "/artwork/" + id + "/";
    if (e.cover !== base + "cover.svg" || e.art.length !== art.entries.pop.art.length)
      throw Error("wrong theme");
    const hash = createHash("sha256");
    for (const path of [e.cover, ...e.art]) {
      if (!path.startsWith(base) || path.includes("..", 3)) throw Error("invalid reference");
      const file = path.replace("../games/", "../../two-player-shared/src/games/");
      declared.add(file);
      const source = assets[file];
      if (!source || source.length > 32768) throw Error("missing or oversized " + file);
      const size = path === e.cover ? 200 : 100;
      const svg = new DOMParser().parseFromString(source, "image/svg+xml");
      const node = svg.documentElement;
      if (
        node.nodeName !== "svg" ||
        node.getAttribute("viewBox") !== "0 0 " + size + " " + size ||
        ["height", "width"].some((k) => node.getAttribute(k) !== String(size)) ||
        !node.querySelector("path,circle") ||
        node.querySelector("script,image,foreignObject,parsererror") ||
        /href=|url\(|on\w+=/i.test(source)
      )
        throw Error("invalid SVG " + file);
      hash.update(source);
      if (path === e.cover) {
        const geometry = digest(
          source
            .replace(/<title>.*?<\/title>/g, "")
            .replace(/#[\da-f]{6,8}/gi, "")
            .replace(/\s/g, ""),
        );
        if (seen.has(geometry)) throw Error("copied cover " + path);
        seen.add(geometry);
      }
    }
    const revision = hash.update(String(e.revision)).digest("hex");
    if (e.approval !== null && e.approval !== revision) throw Error("stale approval");
  }
  return declared;
}
it("requires complete theme sets for all games outside the frozen backlog", () => {
  const seen = new Set<string>(),
    declared = new Set<string>();
  const ids = CATALOG.map((g) => g.id + "-" + g.slug);
  for (const key of legacy) {
    expect(historical.has(key) && ids.includes(key), key).toBe(true);
    expect(
      manifests["../../two-player-shared/src/games/" + key + "/theme-manifest.ts"],
    ).toBeUndefined();
  }
  for (const key of ids) {
    if (legacy.includes(key)) continue;
    for (const file of validate(
      key,
      manifests["../../two-player-shared/src/games/" + key + "/theme-manifest.ts"],
      files,
      seen,
    ))
      declared.add(file);
  }
  expect([...declared].sort()).toEqual(Object.keys(files).sort());
  expect(seen.size).toBe((ids.length - legacy.length) * 5);
});
it("rejects new games without art, missing Byte, copied covers, a missing sprite, wrong paths, stale reviews and missing states", () => {
  expect(() => validate("999-new", undefined)).toThrow("missing artwork");
  const key = "33-tic-tac-toe";
  const original = manifests["../../two-player-shared/src/games/" + key + "/theme-manifest.ts"];
  if (!original) throw Error("fixture missing");
  const broken = structuredClone(original);
  Reflect.deleteProperty(broken.entries, "byte");
  expect(() => validate(key, broken)).toThrow("missing byte");
  const path = (id: string) => "../../two-player-shared/src/games/" + key + "/artwork/" + id + "/";
  const pop = files[path("pop") + "cover.svg"] ?? "";
  for (const [name, value, error] of [
    ["cover.svg", pop, "copied"],
    ["cover.svg", "<svg/>", "invalid SVG"],
    ["p1.svg", "", "missing or oversized"],
  ] as const) {
    expect(() => validate(key, original, { ...files, [path("rush") + name]: value })).toThrow(
      error,
    );
  }
  for (const [name, value, error] of [
    ["cover", original.entries.pop.cover, "wrong theme"],
    ["approval", "old", "stale"],
    ["states", [], "missing states"],
    ["library", "unknown", "invalid library"],
  ] as const) {
    const copy = structuredClone(original);
    Reflect.set(copy.entries.rush, name, value);
    expect(() => validate(key, copy)).toThrow(error);
  }
});

it("resolves every cover and confines arcade surfaces to the four arcade waves", async () => {
  await Promise.all(themes.map(loadTheme));
  const rows = readFileSync("../../tasks/epics/41-five-themes/inventory.csv", "utf8")
    .trim()
    .split("\n")
    .slice(1);
  const urls = new Set<string>();
  for (const row of rows) {
    const fields = row.split(",");
    const slug = fields[1];
    const batch = fields[11];
    if (!slug || !batch) throw new Error(row);
    for (const theme of themes) {
      const url = cover(theme, slug);
      if (!url) throw new Error(`Missing ${theme} cover for ${slug}`);
      urls.add(url);
      expect(arenaCover(theme, slug)).toBe(/^0[5-8]-/.test(batch) ? url : undefined);
    }
  }
  expect(urls.size).toBe(CATALOG.length * themes.length);
});
