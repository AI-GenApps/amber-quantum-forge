import {
  createPlaygamaRuntime,
  DEFAULT_PLAYGAMA_STORAGE_KEY,
  type PlaygamaBridgeApi,
} from "@web-games/kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createServices } from "../src/services";
import { createTestEnv, flush, mountApp, removeAnimate } from "./helpers/env";

afterEach(() => {
  document.body.replaceChildren();
  removeAnimate();
});

function createFakeBridge() {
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
    device: { type: "mobile" },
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

describe("Lantern Loops Playgama integration", () => {
  it("signals game_ready after boot and displays Playgama privacy notice on About", async () => {
    const fake = createFakeBridge();
    const playgama = createPlaygamaRuntime({ bridge: fake.bridge });
    if (!playgama) throw new Error("Expected runtime");

    const test = await createTestEnv({ fixture: "mid", route: { name: "boot" } });
    test.env.playgama = playgama;
    test.env.lifecycle = playgama.lifecycle;
    const rawBoot = test.env.boot;
    test.env.boot = async (onProgress) => {
      await playgama.initialize();
      await rawBoot(onProgress);
    };

    const app = await mountApp(test.env);
    await flush(8);
    expect(test.router.current.name).toBe("home");
    expect(fake.messages).toEqual(["game_ready"]);

    test.router.push("about");
    await flush(4);
    expect(app.container.textContent).toContain(
      "Saved progress and ad delivery are managed by Playgama.",
    );
    app.unmount();
    playgama.dispose();
  });

  it("persists progression through Playgama storage instead of localStorage", async () => {
    const fake = createFakeBridge();
    const playgama = createPlaygamaRuntime({ bridge: fake.bridge });
    if (!playgama) throw new Error("Expected runtime");

    await playgama.initialize();
    const services = createServices({ adapter: playgama.storage });
    await services.start();
    await services.progression.patch({ onboardingDone: true });
    await playgama.storage.flush();

    expect(fake.stored.has(DEFAULT_PLAYGAMA_STORAGE_KEY)).toBe(true);
    const saved = JSON.parse(fake.stored.get(DEFAULT_PLAYGAMA_STORAGE_KEY) as string) as Record<
      string,
      string
    >;
    expect(Object.keys(saved).some((key) => key.includes("profile"))).toBe(true);
    playgama.dispose();
  });
});
