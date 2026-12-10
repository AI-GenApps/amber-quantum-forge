import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it, vi } from "vitest";
import { createChessStore } from "../../src/save/store";
import { SAVE_KEY } from "../../src/save/types";
import { createServices, kitPart, settingsView, todayFrom } from "../../src/services";

const SRC = join(import.meta.dirname, "..", "..", "src");

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

describe("clock", () => {
  it("turns the injected clock into a local calendar date", () => {
    const today = todayFrom(() => new Date(2026, 11, 10, 23, 59, 59));
    expect(today()).toEqual({ year: 2026, month: 12, day: 10 });
    expect(todayFrom(() => new Date(2027, 0, 1, 0, 0, 1))()).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
  });

  it("is the only place that reads the real clock", () => {
    const offenders = files(SRC)
      .filter((path) => /\.tsx?$/.test(path) && !path.includes(join("src", "services")))
      .filter((path) => /new Date\(|Date\.now|performance\.now/.test(readFileSync(path, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("keeps every source file within 300 lines", () => {
    for (const path of files(SRC).filter((file) => /\.tsx?$/.test(file))) {
      const lines = readFileSync(path, "utf8").split("\n").length;
      expect({ path, ok: lines <= 301 }).toEqual({ path, ok: true });
    }
  });
});

const at = (year: number, month: number, day: number) => () => new Date(year, month - 1, day, 12);

describe("services", () => {
  it("starts from a fresh install with this week's freeze", async () => {
    const services = createServices({ adapter: createMemoryAdapter(), clock: at(2026, 12, 10) });
    await services.start();
    expect(services.state.save.get().daily.streak.freezes).toBe(1);
    expect(services.today()).toEqual({ year: 2026, month: 12, day: 10 });
    expect(services.settings.get().sound).toBe(true);
  });

  it("restores the save written by an earlier session", async () => {
    const adapter = createMemoryAdapter();
    const first = createServices({ adapter, clock: at(2026, 12, 10), delayMs: 5 });
    await first.start();
    first.state.finishDaily(first.today(), { hints: 0, shownSolution: false, seconds: 30 });
    first.state.completeOnboarding();
    await first.store.flush();
    const second = createServices({ adapter, clock: at(2026, 12, 11) });
    await second.start();
    expect(second.state.save.get().onboardingDone).toBe(true);
    expect(second.state.daily().streak).toBe(1);
    expect(second.state.archive()[0]?.result?.stars).toBe(3);
  });

  it("reset restores the defaults everywhere", async () => {
    const adapter = createMemoryAdapter();
    const services = createServices({ adapter, clock: at(2026, 12, 10) });
    await services.start();
    await services.settings.set({ sound: false });
    services.state.completeOnboarding();
    await services.reset();
    expect(services.state.save.get().onboardingDone).toBe(false);
    expect(services.settings.get().sound).toBe(true);
    expect(JSON.parse(adapter.entries.get(SAVE_KEY) ?? "{}").data.onboardingDone).toBe(false);
  });
});

describe("kit settings view", () => {
  it("shares the save with the kit settings store", async () => {
    const adapter = createMemoryAdapter();
    const services = createServices({ adapter, clock: at(2026, 12, 10), delayMs: 5 });
    await services.start();
    const seen = vi.fn();
    services.settings.subscribe(seen);
    await services.settings.toggle("haptics");
    await services.settings.set({ reducedMotion: true });
    expect(services.state.save.get().settings.haptics).toBe(false);
    expect(services.state.save.get().settings.reducedMotion).toBe(true);
    expect(seen).toHaveBeenCalledTimes(2);
    await services.store.flush();
    expect(JSON.parse(adapter.entries.get(SAVE_KEY) ?? "{}").data.settings.haptics).toBe(false);
  });

  it("keeps the game settings when a kit setting changes", async () => {
    const store = createChessStore(createMemoryAdapter());
    await store.load();
    store.update((save) => ({ ...save, settings: { ...save.settings, autoQueen: true } }));
    const view = settingsView(store);
    await view.save({ ...kitPart(store.get()), music: false });
    expect(store.get().settings).toMatchObject({ autoQueen: true, music: false });
    const next = await view.update((current) => ({ ...current, sound: false }));
    expect(next.sound).toBe(false);
    expect((await view.reset()).sound).toBe(true);
    expect(store.get().settings.autoQueen).toBe(true);
    expect((await view.load()).data.music).toBe(true);
    expect(await view.readBackup()).toBeNull();
    await store.flush();
  });
});
