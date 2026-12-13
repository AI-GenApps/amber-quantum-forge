import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..", "src");

const files = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.(ts|tsx)$/.test(file))
  .map((file) => ({ file, text: readFileSync(join(SRC, file), "utf8") }));

describe("architecture", () => {
  it("makes no network calls outside the online composition file", () => {
    const offenders = files
      .filter(({ file }) => file !== join("online", "create.ts"))
      .filter(({ text }) =>
        /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b\s*\(|new\s+(WebSocket|EventSource)/.test(
          text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""),
        ),
      )
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  it("imports no http(s) url and no firebase (the shared online client owns them)", () => {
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

  it("builds the online client in one place, from the arcade package and the game core", () => {
    const creators = files
      .filter(({ text }) => /\bcreateArcadeOnline\b/.test(text))
      .map(({ file }) => file);
    expect(creators).toEqual([join("online", "create.ts")]);
    const create = files.find(({ file }) => file === join("online", "create.ts"));
    expect(create?.text).toContain("gameId: GAME_ID");
    expect(create?.text).toContain("merge: mergeSaves");
  });

  it("shows every online widget only through the configured client", () => {
    for (const file of ["online/AccountCard.tsx", "online/DailySubmitNote.tsx"]) {
      const text = files.find((entry) => entry.file === join(...file.split("/")))?.text ?? "";
      expect(text, file).toContain("online.configured");
    }
    const daily = files.find(({ file }) => file === join("screens", "DailyScreen.tsx"));
    expect(daily?.text).toContain("online.configured ?");
  });
});
