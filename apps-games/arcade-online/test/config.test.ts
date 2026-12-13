import { describe, expect, it } from "vitest";
import { isOnlineConfigured, readOnlineConfig } from "../src/config";

const FIREBASE = {
  VITE_FIREBASE_API_KEY: "k",
  VITE_FIREBASE_AUTH_DOMAIN: "d.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: "p",
  VITE_FIREBASE_APP_ID: "a",
};

describe("readOnlineConfig", () => {
  it("is not configured without any env, and never throws", () => {
    for (const env of [{}, undefined, null]) {
      const config = readOnlineConfig(env);
      expect(config).toEqual({ apiBase: "", firebase: null, fakeAuth: false });
      expect(isOnlineConfigured(config)).toBe(false);
    }
  });

  it("needs the backend and all four Firebase values", () => {
    const base = { VITE_API_BASE_URL: "https://api.test/" };
    expect(isOnlineConfigured(readOnlineConfig(base))).toBe(false);
    expect(isOnlineConfigured(readOnlineConfig({ ...FIREBASE }))).toBe(false);
    expect(
      isOnlineConfigured(readOnlineConfig({ ...base, ...FIREBASE, VITE_FIREBASE_APP_ID: " " })),
    ).toBe(false);
    const full = readOnlineConfig({ ...base, ...FIREBASE });
    expect(full.apiBase).toBe("https://api.test");
    expect(full.firebase).toEqual({
      apiKey: "k",
      authDomain: "d.firebaseapp.com",
      projectId: "p",
      appId: "a",
    });
    expect(isOnlineConfigured(full)).toBe(true);
  });

  it("allows the fake guest only outside production builds", () => {
    const env = { VITE_API_BASE_URL: "http://localhost:4001", VITE_ONLINE_FAKE_AUTH: "1" };
    expect(isOnlineConfigured(readOnlineConfig(env))).toBe(true);
    expect(readOnlineConfig({ ...env, PROD: true }).fakeAuth).toBe(false);
    expect(isOnlineConfigured(readOnlineConfig({ ...env, PROD: true }))).toBe(false);
  });
});
