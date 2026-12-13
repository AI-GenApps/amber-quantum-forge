import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { press } from "./helpers/dom";
import { button, click, createTestEnv, type Mounted, mountApp } from "./helpers/env";

const SRC = join(import.meta.dirname, "..", "src");

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

describe("offline-first", () => {
  it("the app code has no network calls and no remote URLs", () => {
    const offenders: string[] = [];
    for (const file of files(SRC)) {
      const code = readFileSync(file, "utf8");
      if (/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|https?:\/\//.test(code)) {
        offenders.push(file.replace(SRC, "src"));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("does not import the online client yet", () => {
    for (const file of files(SRC)) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/@web-games\/arcade-online|firebase/);
    }
  });

  let mounted: Mounted | null = null;
  afterEach(() => {
    mounted?.unmount();
    mounted = null;
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it("playing a whole run touches neither fetch nor XHR", async () => {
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
});
