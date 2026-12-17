import {
  createPlaygamaRuntime,
  DEFAULT_PLAYGAMA_STORAGE_KEY,
  type PlaygamaBridgeApi,
} from "@web-games/kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createServices } from "../src/state/services";
import { byText, click, createTestEnv, flush, mountApp, screenName } from "./helpers/env";

afterEach(() => {
  document.body.replaceChildren();
});

function createFakeBridge(deviceType: "desktop" | "mobile" = "mobile") {
  const messages: string[] = [];
  const stored = new Map<string, unknown>();
  const adListeners = new Set<(state: string) => void>();
  const showInterstitial = vi.fn((_placement?: string) => {
    for (const listener of [...adListeners]) listener("opened");
    for (const listener of [...adListeners]) listener("closed");
  });
  const bridge: PlaygamaBridgeApi = {
    EVENT_NAME: {
      INTERSTITIAL_STATE_CHANGED: "interstitial_state_changed",
    },
    initialize: vi.fn(async () => undefined),
    platform: {
      id: "playgama",
      language: "en",
      isAudioEnabled: true,
      isExternalLinksAllowed: false,
      sendMessage: (message) => void messages.push(message),
    },
    device: { type: deviceType },
    storage: {
      get: async (key) => stored.get(Array.isArray(key) ? (key[0] ?? "") : key) ?? null,
      set: async (key, value) => {
        stored.set(Array.isArray(key) ? (key[0] ?? "") : key, value);
      },
    },
    advertisement: {
      showInterstitial,
      on: (_event, listener) => void adListeners.add(listener),
      off: (_event, listener) => void adListeners.delete(listener),
    },
  };
  return { bridge, messages, stored, showInterstitial };
}

describe("Drop & Fuse Playgama integration", () => {
  it("signals game_ready, hides keyboard hints on mobile, and updates Credits privacy copy", async () => {
    const fake = createFakeBridge("mobile");
    const playgama = createPlaygamaRuntime({ bridge: fake.bridge });
    if (!playgama) throw new Error("Expected runtime");

    const test = createTestEnv();
    test.env.playgama = playgama;
    test.env.lifecycle = playgama.lifecycle;
    await test.env.services.start();
    test.env.services.finishOnboarding();

    const app = await mountApp(test.env);
    expect(screenName(app.container)).toBe("home");
    expect(fake.messages).toEqual(["game_ready"]);

    await click(byText(app.container, "button", "How to play"));
    expect(screenName(app.container)).toBe("howto");
    expect(app.container.textContent).not.toContain("Keyboard: 1 to 5");

    test.env.router.reset("credits");
    await flush(3);
    expect(app.container.textContent).toContain(
      "Saved progress and ad delivery are managed by Playgama.",
    );
    expect(app.container.textContent).not.toContain("No ads");

    test.env.services.runs.startClassic();
    test.env.router.reset("game", { mode: "classic" });
    await flush(3);
    expect(app.container.querySelector('[data-testid="preview-hint"]')?.textContent).toBe("");

    app.unmount();
    playgama.dispose();
  });

  it("shows keyboard hints on desktop Playgama and persists saves via Bridge storage", async () => {
    const fake = createFakeBridge("desktop");
    const playgama = createPlaygamaRuntime({ bridge: fake.bridge });
    if (!playgama) throw new Error("Expected runtime");

    await playgama.initialize();
    const services = createServices({ adapter: playgama.storage });
    await services.start();
    services.finishOnboarding();
    await services.profile.flush();
    await playgama.storage.flush();
    expect(fake.stored.has(DEFAULT_PLAYGAMA_STORAGE_KEY)).toBe(true);

    const test = createTestEnv();
    test.env.playgama = playgama;
    test.env.lifecycle = playgama.lifecycle;
    await test.env.services.start();
    test.env.services.finishOnboarding();

    const app = await mountApp(test.env);
    await click(byText(app.container, "button", "How to play"));
    expect(app.container.textContent).toContain("Keyboard: 1 to 5");
    app.unmount();
    playgama.dispose();
  });
});
