import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it, vi } from "vitest";
import { createDefaultOnline } from "../../src/online";
import { isOnlineConfigured, PRODUCTION_API_BASE, readOnlineConfig } from "../../src/online/config";
import { createProfileStore } from "../../src/state/profile";

const FIREBASE = {
  VITE_FIREBASE_API_KEY: "key",
  VITE_FIREBASE_AUTH_DOMAIN: "x.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: "x",
  VITE_FIREBASE_APP_ID: "1:2:web:3",
};

describe("online config", () => {
  it("is off with no env at all", () => {
    const config = readOnlineConfig({});
    expect(config).toEqual({ apiBase: "", firebase: null, fakeAuth: false });
    expect(isOnlineConfigured(config)).toBe(false);
  });

  it("needs the Firebase web config, even when the backend is known", () => {
    expect(isOnlineConfigured(readOnlineConfig({ VITE_API_BASE_URL: "https://api.test" }))).toBe(
      false,
    );
    expect(
      isOnlineConfigured(readOnlineConfig({ VITE_API_BASE_URL: "https://api.test", ...FIREBASE })),
    ).toBe(true);
    expect(
      isOnlineConfigured(
        readOnlineConfig({ VITE_API_BASE_URL: "https://api.test", VITE_FIREBASE_API_KEY: "key" }),
      ),
    ).toBe(false);
  });

  it("trims the trailing slash of the base url", () => {
    expect(readOnlineConfig({ VITE_API_BASE_URL: " https://api.test// " }).apiBase).toBe(
      "https://api.test",
    );
  });

  it("defaults a production build to the live backend, a dev build to nothing", () => {
    expect(readOnlineConfig({ PROD: true, ...FIREBASE }).apiBase).toBe(PRODUCTION_API_BASE);
    expect(readOnlineConfig({ PROD: false, ...FIREBASE }).apiBase).toBe("");
    expect(isOnlineConfigured(readOnlineConfig({ PROD: true }))).toBe(false);
  });

  it("allows the fake sign-in in development only", () => {
    const dev = readOnlineConfig({
      VITE_API_BASE_URL: "http://127.0.0.1:1",
      VITE_ONLINE_FAKE_AUTH: "1",
    });
    expect(dev.fakeAuth).toBe(true);
    expect(isOnlineConfigured(dev)).toBe(true);
    expect(readOnlineConfig({ PROD: true, VITE_ONLINE_FAKE_AUTH: "1" }).fakeAuth).toBe(false);
  });

  it("makes no network call and loads no SDK until a player turns online on", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network"));
    try {
      const storage = createMemoryAdapter();
      const profile = createProfileStore(storage);
      const online = createDefaultOnline(storage, profile, () => Date.now(), {});
      expect(online.configured).toBe(false);
      await online.start();
      online.resume();
      online.gameWon(null);
      await online.sync.sync("manual");
      await online.outbox.flush();
      expect(await online.loadProfile()).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
