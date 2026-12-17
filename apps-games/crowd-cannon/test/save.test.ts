import { emptySave } from "@web-games/crowd-cannon-core";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { winLevel } from "../src/save/actions";
import { defaultProfile, PROFILE_KEY, type Profile, parseProfile } from "../src/save/profile";
import { createServices } from "../src/save/services";

const played = (): Profile => {
  const base = defaultProfile();
  const won = winLevel(base, 1, 3, 4321).profile;
  return {
    ...won,
    prefs: { highContrast: true, leftHanded: true, onboarded: true },
    daily: { date: "2026-12-16", status: "done", won: true, score: 4000, stars: 2, moves: "abc" },
  };
};

describe("profile save", () => {
  it("round-trips through the kit save store", async () => {
    const adapter = createMemoryAdapter();
    const first = createServices({ adapter });
    await first.start();
    first.update(() => played());
    await first.flush();
    const second = createServices({ adapter });
    await second.start();
    expect(second.profile.get()).toEqual(played());
  });

  it("stores the versioned envelope under the game's key", async () => {
    const adapter = createMemoryAdapter();
    const services = createServices({ adapter });
    await services.start();
    services.update(() => played());
    await services.flush();
    const raw = JSON.parse((await adapter.get(PROFILE_KEY)) ?? "null");
    expect(raw.v).toBe(1);
    expect(raw.data.progress.stars[0]).toBe(3);
  });

  it("falls back to a fresh profile for damaged data", async () => {
    for (const bad of ["{", "null", JSON.stringify({ v: 1, data: { progress: "nope" } })]) {
      const services = createServices({ adapter: createMemoryAdapter({ [PROFILE_KEY]: bad }) });
      await services.start();
      expect(services.profile.get()).toEqual(defaultProfile());
    }
  });

  it("drops a damaged daily record but keeps the progress", () => {
    const profile = played();
    const parsed = parseProfile({ ...profile, daily: { date: "yesterday", status: "done" } });
    expect(parsed?.daily).toBeNull();
    expect(parsed?.progress.stars[0]).toBe(3);
    expect(
      parseProfile({ progress: { ...emptySave(), coins: -5 }, prefs: {}, daily: null }),
    ).toBeNull();
  });

  it("reset wipes the progress", async () => {
    const services = createServices({ adapter: createMemoryAdapter() });
    await services.start();
    services.update(() => played());
    await services.reset();
    expect(services.profile.get()).toEqual(defaultProfile());
  });

  it("the UTC day follows the injected clock", () => {
    const services = createServices({
      adapter: createMemoryAdapter(),
      clock: { now: () => Date.UTC(2026, 11, 16, 23, 59) },
    });
    expect(services.today()).toBe("2026-12-16");
  });
});
