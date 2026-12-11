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
  it("lets only the composition root and the feedback layer create audio or haptics", () => {
    const offenders = files
      .filter(({ file }) => !allowed(file, ["main.tsx", "audio/", "feedback/"]))
      .filter(({ text }) => /\b(createAudioManager|createHaptics|capacitorDriver)\b/.test(text));
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("never imports the audio or haptics modules from screens", () => {
    const offenders = files
      .filter(({ file }) => !allowed(file, ["main.tsx", "audio/", "feedback/", "app/boot.ts"]))
      .filter(({ text }) => /from "(\.\.?\/)+(audio|feedback\/haptics)[/"]/.test(text));
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("never plays sounds or haptics outside the feedback bus", () => {
    const offenders = files
      .filter(({ file }) => !allowed(file, ["audio/", "feedback/"]))
      .filter(({ text }) =>
        /\b(audio|haptics)\.(play|playMusic|stopMusic|impact|notify|selection)\(/.test(text),
      );
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  it("limits direct audio and haptics use to settings sync and lifecycle in the shell", () => {
    const users = files
      .filter(({ file }) => !allowed(file, ["audio/", "feedback/", "main.tsx"]))
      .filter(({ text }) =>
        /\b(audio|haptics)\.(syncSettings|suspend|resume|installUnlock)\(/.test(text),
      );
    expect(users.map(({ file }) => file)).toEqual(["app/App.tsx"]);
  });
});
