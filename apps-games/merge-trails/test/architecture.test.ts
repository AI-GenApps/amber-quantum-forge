import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..", "src");
const files = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.(ts|tsx)$/.test(file))
  .map((file) => ({ file, text: readFileSync(join(SRC, file), "utf8") }));

const allowed = (file: string, prefixes: readonly string[]): boolean =>
  prefixes.some((prefix) => file === prefix || file.startsWith(prefix));

describe("architecture", () => {
  it("lets only the composition root create audio or haptics", () => {
    const offenders = files
      .filter(({ file }) => !allowed(file, ["main.tsx"]))
      .filter(({ text }) => /\b(createAudioManager|createHaptics|capacitorDriver)\b/.test(text));
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("plays sounds and haptics only through the feedback bus", () => {
    const offenders = files
      .filter(({ file }) => !allowed(file, ["feedback/"]))
      .filter(({ text }) =>
        /\b(audio|haptics)\.(play|playMusic|stopMusic|impact|notify|selection)\(/.test(text),
      );
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("makes no network calls outside the composition root", () => {
    // main.tsx hands the platform fetch to online/index.ts, which only passes it to
    // @web-games/arcade-online; nothing else reaches the network.
    const offenders = files
      .filter(({ file }) => !allowed(file, ["main.tsx", "online/index.ts"]))
      .filter(({ text }) =>
        /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b|https?:\/\//.test(
          text.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""),
        ),
      );
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("reaches the online client only through the online module and the screens that show it", () => {
    const offenders = files
      .filter(({ file }) => !allowed(file, ["online/", "main.tsx", "app/", "screens/", "game/"]))
      .filter(({ text }) => text.includes("@web-games/arcade-online"));
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("keeps every file short", () => {
    const long = files
      .map(({ file, text }) => ({ file, lines: text.split("\n").length }))
      .filter(({ lines }) => lines > 300);
    expect(long).toEqual([]);
  });
});
