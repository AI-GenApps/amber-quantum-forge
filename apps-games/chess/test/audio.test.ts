import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createAudioManager, createFakeAudioContext } from "@web-games/kit";
import { describe, expect, it, vi } from "vitest";
import { createBoot } from "../src/app/boot";
import { preloadAudio } from "../src/audio/preload";
import {
  allAudioFiles,
  audioUrl,
  MUSIC_BUS_VOLUME,
  MUSIC_FILE,
  MUSIC_ID,
  SOUNDS,
} from "../src/audio/sounds";
import { FEEDBACK_EVENTS } from "../src/feedback/feedback";
import { createServices } from "../src/services";

const AUDIO_DIR = join(import.meta.dirname, "..", "public", "audio");
const MAX_EFFECT_BYTES = 60 * 1024;
const MAX_MUSIC_BYTES = 1024 * 1024;
const MAX_TOTAL_BYTES = 1.5 * 1024 * 1024;

const size = (file: string): number => statSync(join(AUDIO_DIR, file)).size;

describe("audio files", () => {
  it("defines a sound for every feedback event", () => {
    expect(Object.keys(SOUNDS).sort()).toEqual([...FEEDBACK_EVENTS].sort());
    expect(Object.keys(SOUNDS).length).toBeGreaterThanOrEqual(14);
    for (const spec of Object.values(SOUNDS)) {
      expect(spec.volume).toBeGreaterThan(0);
      expect(spec.volume).toBeLessThanOrEqual(1);
    }
    expect(MUSIC_BUS_VOLUME).toBeGreaterThan(0);
    expect(MUSIC_BUS_VOLUME).toBeLessThan(1);
  });

  it("ships a file on disk for every sound id and the music loop", () => {
    for (const [id, spec] of Object.entries(SOUNDS)) {
      expect(existsSync(join(AUDIO_DIR, spec.file)), id).toBe(true);
    }
    expect(existsSync(join(AUDIO_DIR, MUSIC_FILE))).toBe(true);
  });

  it("keeps each effect at most 60 KB, the music at most 1 MB and the total at most 1.5 MB", () => {
    for (const spec of Object.values(SOUNDS)) {
      expect(size(spec.file), spec.file).toBeLessThanOrEqual(MAX_EFFECT_BYTES);
    }
    expect(size(MUSIC_FILE)).toBeLessThanOrEqual(MAX_MUSIC_BYTES);
    const total = allAudioFiles().reduce((sum, file) => sum + size(file), 0);
    expect(total).toBeLessThanOrEqual(MAX_TOTAL_BYTES);
  });

  it("ships real MP3 data", () => {
    for (const file of allAudioFiles()) {
      const bytes = readFileSync(join(AUDIO_DIR, file));
      const id3 = bytes.subarray(0, 3).toString("latin1") === "ID3";
      const sync = bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0;
      expect(id3 || sync, file).toBe(true);
    }
  });

  it("serves every file from the audio folder", () => {
    expect(audioUrl("move.mp3")).toBe("/audio/move.mp3");
  });
});

describe("audio preload", () => {
  const loader = (fail: ReadonlySet<string> = new Set()) => {
    const loads: Array<[string, string]> = [];
    const playMusic = vi.fn();
    return {
      loads,
      playMusic,
      audio: {
        load: async (id: string, url: string) => {
          loads.push([id, url]);
          return !fail.has(id);
        },
        playMusic,
      },
    };
  };

  it("loads every effect and the music, then asks for the loop", async () => {
    const { audio, loads, playMusic } = loader();
    const progress: number[] = [];
    const loaded = await preloadAudio(audio, (fraction) => void progress.push(fraction));
    expect(loaded).toBe(Object.keys(SOUNDS).length + 1);
    expect(loads.map(([id]) => id).sort()).toEqual([...FEEDBACK_EVENTS, MUSIC_ID].sort());
    expect(loads.every(([, url]) => url.startsWith("/audio/") && url.endsWith(".mp3"))).toBe(true);
    expect(progress.at(-1)).toBe(1);
    expect(playMusic).toHaveBeenCalledWith(MUSIC_ID, expect.objectContaining({ fadeMs: 1200 }));
  });

  it("counts failures without throwing", async () => {
    const { audio } = loader(new Set(["move", MUSIC_ID]));
    const loaded = await preloadAudio(audio, () => undefined);
    expect(loaded).toBe(Object.keys(SOUNDS).length - 1);
  });

  it("plays real files through the kit manager once unlocked", async () => {
    const context = createFakeAudioContext();
    const manager = createAudioManager({
      createContext: () => context,
      fetchBuffer: async (url) => {
        const file = url.replace("/audio/", "");
        const bytes = readFileSync(join(AUDIO_DIR, file));
        return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      },
      volumes: { music: MUSIC_BUS_VOLUME },
    });
    await preloadAudio(manager, () => undefined);
    for (const id of FEEDBACK_EVENTS) expect(manager.has(id), id).toBe(true);
    expect(manager.has(MUSIC_ID)).toBe(true);
    expect(manager.getVolume("music")).toBe(MUSIC_BUS_VOLUME);
    await manager.unlock();
    expect(manager.currentMusic).toBe(MUSIC_ID);
    expect(manager.play("move")).toBe(true);
  });

  it("includes the audio step in the boot progress", async () => {
    const services = createServices({ delayMs: 0 });
    const { audio } = loader();
    const progress: number[] = [];
    const boot = createBoot(services, {
      audio,
      urls: () => [],
      register: async () => ({ families: [], failed: [] }),
    });
    await boot((fraction) => void progress.push(fraction));
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
    expect(progress.at(-1)).toBe(1);
    expect(progress.some((value) => value > 0.45 && value < 0.75)).toBe(true);
  });
});
