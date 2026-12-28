import { createRng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import {
  createFeel,
  createParticleSystem,
  createShake,
  encodeWav,
  FEEL_EVENTS,
  FEEL_PROFILES,
  installSfx,
  MAX_PARTICLES,
  renderNotes,
  SFX_IDS,
  SFX_NOTES,
} from "../../two-player-shared/src/feel";

const rig = (settings = { sound: true, haptics: true, reducedMotion: false }) => {
  const played: string[] = [];
  const buzzed: string[] = [];
  const feel = createFeel({
    audio: {
      play: (id) => {
        played.push(id);
        return true;
      },
    },
    haptics: {
      impact: (style = "light") => void buzzed.push(`impact:${style}`),
      notify: (kind) => void buzzed.push(`notify:${kind}`),
      selection: () => void buzzed.push("selection"),
    },
    settings: () => settings,
    rng: createRng(3),
  });
  return { feel, played, buzzed, settings };
};

describe("feel", () => {
  it("has a profile with a known sound for every event", () => {
    for (const event of FEEL_EVENTS) {
      expect(SFX_IDS).toContain(FEEL_PROFILES[event].sfx);
    }
  });

  it("plays sound, buzz, particles and shake for a hit", () => {
    const { feel, played, buzzed } = rig();
    feel.setLayout({
      p2: { x: 0, y: 0, width: 390, height: 394 },
      strip: { x: 0, y: 394, width: 390, height: 56 },
      p1: { x: 0, y: 450, width: 390, height: 394 },
    });
    feel.emit("hit", { seat: "p2", x: 100, y: 50 });
    expect(played).toEqual(["hit"]);
    expect(buzzed).toEqual(["impact:heavy"]);
    expect(feel.particles.count()).toBeGreaterThan(0);
    expect(feel.shake.trauma).toBeGreaterThan(0);
    // seat 2's own point (100, 50) is at the mirrored spot of the top region on screen
    const first = feel.particles.list()[0];
    expect(first?.x).toBeCloseTo(290);
    expect(first?.y).toBeCloseTo(344);
  });

  it("is silent and still when sound, haptics and motion are off", () => {
    const { feel, played, buzzed } = rig({ sound: false, haptics: false, reducedMotion: true });
    for (const event of FEEL_EVENTS) feel.emit(event);
    expect(played).toEqual([]);
    expect(buzzed).toEqual([]);
    expect(feel.particles.count()).toBe(0);
    expect(feel.shake.trauma).toBe(0);
  });

  it("follows a setting change at once", () => {
    const { feel, played, settings } = rig();
    feel.emit("tap");
    settings.sound = false;
    feel.emit("tap");
    expect(played).toEqual(["tap"]);
  });

  it("keeps sound and haptics when only reduced motion is on", () => {
    const { feel, played, buzzed } = rig({ sound: true, haptics: true, reducedMotion: true });
    feel.emit("win");
    expect(played).toEqual(["win"]);
    expect(buzzed).toEqual(["notify:success"]);
    expect(feel.particles.count()).toBe(0);
  });
});

describe("particles", () => {
  it("move, fall and expire, and never exceed the cap", () => {
    const system = createParticleSystem();
    const rng = createRng(1);
    system.emit(
      {
        count: 500,
        colors: ["#fff"],
        speed: [10, 20],
        lifeMs: [100, 200],
        size: [2, 3],
        gravity: 100,
      },
      5,
      5,
      rng,
    );
    expect(system.count()).toBe(MAX_PARTICLES);
    system.step(50);
    expect(system.list().every((p) => p.life < p.maxLife)).toBe(true);
    system.step(500);
    expect(system.count()).toBe(0);
  });

  it("is deterministic for a seed", () => {
    const run = () => {
      const system = createParticleSystem();
      system.emit(
        { count: 5, colors: ["a", "b"], speed: [10, 50], lifeMs: [100, 300], size: [1, 4] },
        0,
        0,
        createRng(8),
      );
      system.step(30);
      return JSON.stringify(system.list());
    };
    expect(run()).toBe(run());
  });
});

describe("shake", () => {
  it("builds up, caps at 1, decays to calm and offsets only while shaking", () => {
    const shake = createShake({ maxPixels: 10 });
    expect(shake.offset()).toEqual({ x: 0, y: 0, angle: 0 });
    shake.kick(0.8);
    shake.kick(0.8);
    expect(shake.trauma).toBe(1);
    shake.step(100);
    const o = shake.offset();
    expect(Math.abs(o.x) + Math.abs(o.y)).toBeGreaterThan(0);
    expect(Math.abs(o.x)).toBeLessThanOrEqual(10);
    shake.step(5000);
    expect(shake.trauma).toBe(0);
    expect(shake.offset().x).toBe(0);
    shake.kick(0.5);
    shake.reset();
    expect(shake.trauma).toBe(0);
  });
});

describe("sound effects made in code", () => {
  it("renders samples inside the range with the right length", () => {
    for (const id of SFX_IDS) {
      const samples = renderNotes(SFX_NOTES[id], 8000);
      const ms = SFX_NOTES[id].reduce((total, n) => total + n.ms, 0);
      expect(Math.abs(samples.length - (ms / 1000) * 8000)).toBeLessThanOrEqual(
        SFX_NOTES[id].length,
      );
      expect(Math.max(...samples.map(Math.abs))).toBeLessThanOrEqual(1);
      expect(Math.max(...samples.map(Math.abs))).toBeGreaterThan(0.05);
    }
  });

  it("encodes a valid 16-bit mono WAV", () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -0.5, 1]), 8000);
    const view = new DataView(wav);
    const text = (at: number) => String.fromCharCode(...new Uint8Array(wav, at, 4));
    expect(text(0)).toBe("RIFF");
    expect(text(8)).toBe("WAVE");
    expect(text(36)).toBe("data");
    expect(view.getUint32(24, true)).toBe(8000);
    expect(view.getUint32(40, true)).toBe(8);
    expect(view.getInt16(46, true)).toBe(16384);
    expect(wav.byteLength).toBe(44 + 8);
  });

  it("registers every sound through a decoder, and nothing without one", async () => {
    const added: string[] = [];
    const audio = { addBuffer: (id: string) => void added.push(id) };
    expect(
      await installSfx(audio, { decodeAudioData: async (d) => ({ bytes: d.byteLength }) }),
    ).toBe(SFX_IDS.length);
    expect(added).toEqual([...SFX_IDS]);
    expect(await installSfx(audio, null)).toBe(0);
  });

  it("skips a sound that fails to decode and keeps going", async () => {
    let calls = 0;
    const audio = { addBuffer: () => undefined };
    const installed = await installSfx(audio, {
      decodeAudioData: async () => {
        calls += 1;
        if (calls === 2) throw new Error("bad data");
        return {};
      },
    });
    expect(installed).toBe(SFX_IDS.length - 1);
  });
});
