import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { press } from "./helpers/dom";
import { button, click, createTestEnv, go, type Mounted, mountApp } from "./helpers/env";

const SRC = join(import.meta.dirname, "..", "src");

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

describe("offline-first", () => {
  it("only src/online talks to the network, and no code has a remote URL", () => {
    const offenders: string[] = [];
    for (const file of files(SRC)) {
      if (file.startsWith(join(SRC, "online"))) continue;
      const code = readFileSync(file, "utf8");
      if (/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|https?:\/\//.test(code)) {
        offenders.push(file.replace(SRC, "src"));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("online code holds no remote URL and never reads a secret", () => {
    for (const file of files(join(SRC, "online"))) {
      const code = readFileSync(file, "utf8");
      expect(code, file).not.toMatch(/https?:\/\//);
      expect(code, file).not.toMatch(/apiKey\s*[:=]\s*["'][^"']+["']/);
    }
  });

  it("Firebase is only reached through the shared online client", () => {
    for (const file of files(SRC)) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/from "firebase|@capacitor-firebase/);
    }
  });

  let mounted: Mounted | null = null;
  afterEach(() => {
    mounted?.unmount();
    mounted = null;
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it("playing a whole run without online config touches neither fetch nor XHR", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const test = createTestEnv();
    test.services.meta.update((m) => ({ ...m, onboarded: true }));
    await test.services.flush();
    mounted = await mountApp(test.env);
    await click(button(mounted.container, "New game"));
    for (let i = 0; i < 400 && !test.session.view.get()?.over; i += 1) {
      for (const key of ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"]) await press(key);
    }
    await click(button(mounted.container, "Share result"));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("without online config every online control is absent", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const test = createTestEnv();
    expect(test.online.configured).toBe(false);
    test.services.meta.update((m) => ({ ...m, onboarded: true }));
    await test.services.flush();
    mounted = await mountApp(test.env);
    for (const route of ["home", "daily", "settings", "stats"] as const) {
      await go(test.router, route);
      const root = mounted.container;
      expect(root.querySelector("[data-account-entry]"), route).toBeNull();
      expect(root.querySelector("[data-daily-leaderboard]"), route).toBeNull();
      expect(root.querySelector("[data-sync-badge]"), route).toBeNull();
      expect(root.querySelector('[class*="ao-"]'), route).toBeNull();
      expect(root.textContent, route).not.toMatch(/Sign in|cloud|leaderboard|Account/i);
    }
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
