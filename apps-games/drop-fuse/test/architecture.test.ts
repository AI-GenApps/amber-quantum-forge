import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..", "src");

const files = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.(ts|tsx)$/.test(file))
  .map((file) => ({ file, text: readFileSync(join(SRC, file), "utf8") }));

describe("architecture", () => {
  it("makes no network calls at all (offline-first, G4 adds the online client)", () => {
    const offenders = files
      .filter(({ text }) =>
        /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b\s*\(|new\s+(WebSocket|EventSource)/.test(
          text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""),
        ),
      )
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  it("imports no http(s) url and no firebase in the offline client", () => {
    for (const { file, text } of files) {
      expect(text, file).not.toMatch(/https?:\/\//);
      expect(text, file).not.toMatch(/from "firebase/);
    }
  });

  it("lets only the composition root create audio or haptics", () => {
    const offenders = files
      .filter(({ file }) => file !== "main.tsx")
      .filter(({ text }) => /\b(createAudioManager|createHaptics|capacitorDriver)\b/.test(text));
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("plays sounds and haptics only through the feedback bus", () => {
    const offenders = files
      .filter(({ file }) => !file.startsWith("feedback/"))
      .filter(({ text }) =>
        /\b(audio|haptics)\.(play|playMusic|impact|notify|selection)\(/.test(text),
      );
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("takes the working name only from brand.ts", () => {
    const offenders = files
      .filter(({ file }) => file !== "brand.ts")
      .filter(({ text }) => /["'`][^"'`\n]*Drop (&|and) Fuse[^"'`\n]*["'`]/.test(text));
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("keeps the account entry behind the G4 seam flag", () => {
    const seam = files.find(({ file }) => file.endsWith("online/seam.ts"));
    expect(seam?.text).toContain("ACCOUNT_ENTRY_ENABLED = false");
  });
});
