import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allAudioFiles, MUSIC_ID, SOUNDS } from "../src/audio/sounds";
import { audioCredits } from "../src/credits/audio";
import { AUDIO_PACKS, AUDIO_RECORDS } from "../src/credits/sources";

const ROOT = join(import.meta.dirname, "..");
const AUDIO_DIR = join(ROOT, "public", "audio");
const INDEX = join(ROOT, "..", "..", ".agents", "games", "chess", "assets-index.md");

const sha256 = (file: string): string =>
  createHash("sha256")
    .update(readFileSync(join(AUDIO_DIR, file)))
    .digest("hex");

describe("audio provenance", () => {
  it("records every shipped file exactly once", () => {
    expect(AUDIO_RECORDS.map((record) => record.id).sort()).toEqual(
      [...Object.keys(SOUNDS), MUSIC_ID].sort(),
    );
    expect(AUDIO_RECORDS.map((record) => record.file).sort()).toEqual([...allAudioFiles()].sort());
    const onDisk = readdirSync(AUDIO_DIR).filter((name) => name.endsWith(".mp3"));
    expect(onDisk.sort()).toEqual([...allAudioFiles()].sort());
  });

  for (const record of AUDIO_RECORDS) {
    it(`recomputes the hash and size of ${record.file} from disk`, () => {
      expect(sha256(record.file)).toBe(record.sha256);
      expect(statSync(join(AUDIO_DIR, record.file)).size).toBe(record.bytes);
      expect(record.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
    });
  }

  it("names a CC0 source with a licence text on disk for every pack", () => {
    for (const record of AUDIO_RECORDS) {
      const pack = AUDIO_PACKS[record.pack];
      expect(pack.licence).toBe("CC0 1.0");
      expect(pack.url).toMatch(/^https:\/\/(kenney\.nl|opengameart\.org)\//);
      expect(pack.licenceUrl).toMatch(/creativecommons\.org\/publicdomain\/zero\/1\.0\//);
      const text = readFileSync(join(AUDIO_DIR, pack.licenceFile), "utf8");
      expect(text, pack.licenceFile).toMatch(/CC0|Creative Commons Zero/);
      expect(text).toContain(record.original.replace(/^.*\//, ""));
    }
  });

  it("lists every file with its source URL, licence and hash in LICENCES.md", () => {
    const text = readFileSync(join(AUDIO_DIR, "LICENCES.md"), "utf8");
    for (const record of AUDIO_RECORDS) {
      expect(text, record.file).toContain(`\`${record.file}\``);
      expect(text, record.file).toContain(record.sha256);
      expect(text, record.file).toContain(AUDIO_PACKS[record.pack].url);
    }
    expect(text).toContain("CC0 1.0");
  });

  it("lists every file with its source URL, licence and hash in assets-index.md", () => {
    expect(existsSync(INDEX)).toBe(true);
    const text = readFileSync(INDEX, "utf8");
    for (const record of AUDIO_RECORDS) {
      const row = text.split("\n").find((line) => line.includes(record.sha256));
      expect(row, record.file).toBeDefined();
      expect(row).toContain(`public/audio/${record.file}`);
      expect(row).toContain(AUDIO_PACKS[record.pack].url);
      expect(row).toContain("CC0");
    }
  });

  it("groups the credits by pack for the About screen", () => {
    const credits = audioCredits();
    expect(credits.length).toBe(new Set(AUDIO_RECORDS.map((record) => record.pack)).size);
    expect(credits.flatMap((credit) => credit.files).sort()).toEqual(
      AUDIO_RECORDS.map((record) => record.id).sort(),
    );
  });
});
