import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  type AudioManager,
  createAudioManager,
  createFakeAudioContext,
  createMemoryAdapter,
} from "@web-games/kit";
import { defaultSave } from "@web-games/solitaire-core";
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { effectiveSound, withMuteGate } from "../src/services/mute";
import { DEVICE_KEY } from "../src/state/device";
import { byText, click, flush, type Mounted, mount } from "./helpers";

let current: Mounted | null = null;
const restore: Array<() => void> = [];

beforeEach(() => {
  for (const [prop, value] of [
    ["clientWidth", 390],
    ["clientHeight", 640],
  ] as const) {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop);
    Object.defineProperty(HTMLElement.prototype, prop, { configurable: true, get: () => value });
    restore.push(() => {
      if (original) Object.defineProperty(HTMLElement.prototype, prop, original);
      else Reflect.deleteProperty(HTMLElement.prototype, prop);
    });
  }
});

afterEach(() => {
  current?.unmount();
  current = null;
  document.body.replaceChildren();
  for (const undo of restore.splice(0)) undo();
});

type MockAudio = AudioManager & { readonly syncSettings: Mock };

const mockAudio = (): MockAudio =>
  ({
    available: true,
    unlocked: false,
    currentMusic: null,
    unlock: vi.fn(async () => true),
    installUnlock: vi.fn(() => () => undefined),
    addBuffer: vi.fn(),
    load: vi.fn(async () => true),
    has: vi.fn(() => false),
    play: vi.fn(() => true),
    playMusic: vi.fn(),
    stopMusic: vi.fn(),
    setVolume: vi.fn(),
    getVolume: vi.fn(() => 1),
    syncSettings: vi.fn(),
    suspend: vi.fn(async () => undefined),
    resume: vi.fn(async () => undefined),
  }) as MockAudio;

const lastSync = (audio: MockAudio): unknown => audio.syncSettings.mock.calls.at(-1)?.[0];
const button = (host: ParentNode): HTMLElement | null =>
  host.querySelector("[data-testid=sound-toggle]");
const settingsSwitch = (host: ParentNode, label: string): HTMLElement | null =>
  byText(host, "button[role=switch]", label);

const openGame = async (app: Mounted): Promise<void> => {
  await click(app.host.querySelector("[data-testid=tile-freecell]"));
  await click(byText(app.host, "button", "Play"));
  await flush();
};

describe("master mute: home and game buttons", () => {
  it("toggles from home, updates the setting, the audio service, the announcer and Settings", async () => {
    const audio = mockAudio();
    current = await mount({ audio });
    const toggle = button(current.host) as HTMLElement;
    expect(toggle.getAttribute("aria-label")).toBe("Mute sound");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(lastSync(audio)).toEqual({ sound: true, music: true });

    await click(toggle);
    expect(current.env.device.get().muted).toBe(true);
    expect(lastSync(audio)).toEqual({ sound: false, music: false });
    expect(button(current.host)?.getAttribute("aria-label")).toBe("Unmute sound");
    expect(button(current.host)?.getAttribute("aria-pressed")).toBe("true");
    expect(current.env.announcer.last.trim()).toBe("Sound muted");

    current.env.router.push("settings");
    await flush();
    expect(settingsSwitch(current.host, "Mute all sound")?.getAttribute("aria-checked")).toBe(
      "true",
    );
    // The individual choices are untouched.
    expect(settingsSwitch(current.host, "Sound effects")?.getAttribute("aria-checked")).toBe(
      "true",
    );
    expect(settingsSwitch(current.host, "Music")?.getAttribute("aria-checked")).toBe("true");
  });

  it("toggles from the game screen and stays in sync with the Settings switch", async () => {
    const audio = mockAudio();
    current = await mount({ audio });
    await openGame(current);
    const header = current.host.querySelector(".hud") as HTMLElement;
    expect(button(header)).not.toBeNull();

    await click(button(header));
    expect(current.env.device.get().muted).toBe(true);
    expect(lastSync(audio)).toEqual({ sound: false, music: false });

    current.env.router.push("settings");
    await flush();
    const master = settingsSwitch(current.host, "Mute all sound");
    expect(master?.getAttribute("aria-checked")).toBe("true");
    await click(master);
    expect(current.env.device.get().muted).toBe(false);
    expect(lastSync(audio)).toEqual({ sound: true, music: true });

    current.env.router.pop();
    await flush();
    const back = button(current.host.querySelector(".hud") as HTMLElement);
    expect(back?.getAttribute("aria-label")).toBe("Mute sound");
    expect(back?.getAttribute("aria-pressed")).toBe("false");
    expect(current.env.announcer.last.trim()).toBe("Sound muted");
    await click(back);
    expect(current.env.device.get().muted).toBe(true);
    await click(button(current.host.querySelector(".hud") as HTMLElement));
    expect(current.env.announcer.last.trim()).toBe("Sound on");
  });

  it("unmuting restores the individual effects and music choices", async () => {
    const audio = mockAudio();
    current = await mount({ audio, settings: { sound: false, music: true } });
    await click(button(current.host));
    expect(lastSync(audio)).toEqual({ sound: false, music: false });
    await click(button(current.host));
    expect(lastSync(audio)).toEqual({ sound: false, music: true });
    const settings = current.env.profile.get().settings;
    expect(settings).toMatchObject({ sound: false, music: true });
    expect(current.env.device.get().muted).toBe(false);
  });

  it("is a device-only preference: never in the synced save, and a profile rewrite keeps it", async () => {
    const audio = mockAudio();
    current = await mount({ audio });
    await click(button(current.host));
    await current.env.device.flush();
    expect(current.env.device.get().muted).toBe(true);
    // The synced save has no `muted` and is unchanged by muting.
    expect(Object.keys(current.env.profile.get().settings)).not.toContain("muted");
    expect(JSON.parse((await current.adapter.get("solitaire.profile")) ?? "{}")).not.toHaveProperty(
      "data.settings.muted",
    );
    expect(JSON.parse((await current.adapter.get(DEVICE_KEY)) ?? "{}")).toMatchObject({
      data: { muted: true },
    });
    // A sync adopts a save rebuilt by the server (settings from defaults): the mute survives.
    current.env.profile.update((save) => ({ ...save, settings: defaultSave().settings }));
    expect(current.env.device.get().muted).toBe(true);
    expect(lastSync(audio)).toEqual({ sound: false, music: false });
    expect(button(current.host)?.getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps the mute across a reload and applies it at start", async () => {
    const adapter = createMemoryAdapter();
    const first = await mount({ adapter, audio: mockAudio() });
    await click(button(first.host));
    await first.env.device.flush();
    first.unmount();

    const audio = mockAudio();
    current = await mount({ adapter, audio });
    expect(current.env.device.get().muted).toBe(true);
    expect(lastSync(audio)).toEqual({ sound: false, music: false });
    expect(button(current.host)?.getAttribute("aria-pressed")).toBe("true");
  });

  it("falls back to unmuted when the device record is unreadable", async () => {
    const adapter = createMemoryAdapter();
    await adapter.set(DEVICE_KEY, "not json");
    current = await mount({ adapter, audio: mockAudio() });
    expect(current.env.device.get().muted).toBe(false);
    expect(button(current.host)?.getAttribute("aria-pressed")).toBe("false");
  });

  it("is a 44px keyboard-operable button", async () => {
    current = await mount({ audio: mockAudio() });
    const toggle = button(current.host) as HTMLElement;
    expect(toggle.tagName).toBe("BUTTON");
    expect(toggle.getAttribute("type")).toBe("button");
    expect(toggle.classList.contains("icon-btn")).toBe(true);
    const css = readFileSync(join(import.meta.dirname, "../src/styles/screens.css"), "utf8");
    const rule = css.slice(css.indexOf("\n.icon-btn,\n.hud-back {"));
    expect(rule.slice(0, rule.indexOf("}"))).toMatch(/min-width:\s*44px[\s\S]*min-height:\s*44px/);
  });
});

describe("master mute model", () => {
  it("wins over both switches without editing them", () => {
    expect(effectiveSound({ sound: true, music: true, muted: false })).toEqual({
      sound: true,
      music: true,
    });
    expect(effectiveSound({ sound: true, music: true, muted: true })).toEqual({
      sound: false,
      music: false,
    });
    expect(effectiveSound({ sound: false, music: true, muted: false })).toEqual({
      sound: false,
      music: true,
    });
  });

  it("stops the ambient pad and the effects at once, and restarts the pad on unmute", async () => {
    const ctx = createFakeAudioContext();
    let muted = false;
    const inner = createAudioManager({ createContext: () => ctx });
    const audio = withMuteGate(inner, () => muted);
    audio.addBuffer("pad", {});
    audio.addBuffer("pick", {});
    audio.syncSettings(effectiveSound({ sound: true, music: true, muted }));
    audio.playMusic("pad");
    await audio.unlock();
    expect(audio.currentMusic).toBe("pad");
    expect(audio.play("pick")).toBe(true);

    muted = true;
    audio.syncSettings(effectiveSound({ sound: true, music: true, muted }));
    expect(audio.currentMusic).toBeNull();
    expect(audio.play("pick")).toBe(false);

    muted = false;
    audio.syncSettings(effectiveSound({ sound: true, music: true, muted }));
    expect(audio.currentMusic).toBe("pad");
    expect(audio.play("pick")).toBe(true);
  });

  it("creates and unlocks no audio context before a gesture while muted", async () => {
    let muted = true;
    let created = 0;
    const ctx = createFakeAudioContext();
    const inner = createAudioManager({
      createContext: () => {
        created += 1;
        return ctx;
      },
    });
    const audio = withMuteGate(inner, () => muted);
    audio.addBuffer("pad", {});
    audio.syncSettings(effectiveSound({ sound: true, music: true, muted }));
    audio.playMusic("pad", { fadeMs: 1500 });
    audio.installUnlock(document);
    document.dispatchEvent(new Event("pointerdown"));
    document.dispatchEvent(new Event("click"));
    await flush();
    await audio.unlock();
    await audio.resume();
    // Muted is not unsupported: `available` stays false only so the context is never created, and
    // `muted` says why. A screen that wants to tell the two apart reads `muted`.
    expect(audio.available).toBe(false);
    expect(audio.muted).toBe(true);
    expect(created).toBe(0);
    expect(ctx.resumeCalls).toBe(0);

    // Unmuting is itself a tap: the next gesture unlocks and the remembered pad starts.
    muted = false;
    audio.syncSettings(effectiveSound({ sound: true, music: true, muted }));
    document.dispatchEvent(new Event("click"));
    await flush();
    expect(audio.muted).toBe(false);
    expect(created).toBe(1);
    expect(audio.unlocked).toBe(true);
    expect(audio.currentMusic).toBe("pad");
  });
});

describe("header layout at 360px", () => {
  const css = ["base", "screens", "game"]
    .map((name) => readFileSync(join(import.meta.dirname, "../src/styles", `${name}.css`), "utf8"))
    .join("\n");
  const block = (selector: string, within = css): string => {
    const start = within.indexOf(`${selector} {`);
    if (start < 0) throw new Error(`missing rule ${selector}`);
    return within.slice(start, within.indexOf("}", start));
  };
  const px = (rule: string, prop: string): number =>
    Number(new RegExp(`${prop}:\\s*([\\d.]+)(?:px|rem)`).exec(rule)?.[1] ?? 0);

  it("leaves the title room beside back, four stats and the mute button", () => {
    const phone = css.slice(css.indexOf("@media (max-width: 480px)"));
    const phoneEnd = phone.indexOf("\n.game-main");
    const narrow = phone.slice(0, phoneEnd);
    const width = 360;
    const gutter = 8; // .game.wg-screen side padding, 4px each
    const back = px(block(".icon-btn,\n.hud-back"), "min-width");
    const sound = px(block(".icon-btn,\n.hud-back"), "min-width"); // the mute button reuses it
    const gap = px(block(".hud", narrow), "gap");
    const statsGap = px(block(".hud-stats", narrow), "gap");
    const statWidth = px(block(".hud-stats div", narrow), "min-width");
    // Worst case is Spider with all four stats and a long time such as 12:34.
    const ddRem = px(block(".hud-stats dd", narrow), "font-size");
    const timeWidth = Math.max(statWidth, 5 * 0.62 * ddRem * 16);
    const stats = 3 * statWidth + timeWidth + 3 * statsGap;
    const title = width - gutter - back - sound - stats - 3 * gap;
    expect(sound).toBeGreaterThanOrEqual(44);
    expect(title).toBeGreaterThanOrEqual(90);
  });

  it("never lets the title line push into the stats", () => {
    const title = block(".hud-title p");
    expect(title).toContain("overflow: hidden");
    expect(block(".hud-title")).toContain("min-width: 0");
  });

  it("puts the home button over the hero in a theme-independent dark chip", () => {
    const rule = block(".home-sound");
    expect(rule).toContain("position: absolute");
    expect(rule).toMatch(/background:\s*rgba\(10, 32, 38/);
  });
});

describe("muted is not the same as unsupported", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
    });

  it("no screen reads the audio manager's `available` flag, which is false while muted", () => {
    const src = join(__dirname, "../src");
    const readers = files(src).filter((file) => {
      if (file.endsWith(join("services", "mute.ts"))) return false;
      return /\b(audio|env\.audio|manager)\??\.available\b/.test(readFileSync(file, "utf8"));
    });
    expect(readers).toEqual([]);
  });

  it("says why it reports unavailable: `muted` is true then, and false once sound is on", () => {
    let muted = true;
    const audio = withMuteGate(
      createAudioManager({ createContext: () => createFakeAudioContext() }),
      () => muted,
    );
    expect(audio.available).toBe(false);
    expect(audio.muted).toBe(true);
    muted = false;
    expect(audio.muted).toBe(false);
    expect(audio.available).toBe(true);
  });
});
