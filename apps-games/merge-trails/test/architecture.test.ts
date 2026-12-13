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

  it("makes no network calls", () => {
    const offenders = files.filter(({ text }) =>
      /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b|https?:\/\//.test(
        text.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""),
      ),
    );
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("keeps the online seam closed until G4", async () => {
    const { ACCOUNT_ENTRY_ENABLED } = await import("../src/online/seam");
    expect(ACCOUNT_ENTRY_ENABLED).toBe(false);
  });

  it("keeps every file short", () => {
    const long = files
      .map(({ file, text }) => ({ file, lines: text.split("\n").length }))
      .filter(({ lines }) => lines > 300);
    expect(long).toEqual([]);
  });
});
