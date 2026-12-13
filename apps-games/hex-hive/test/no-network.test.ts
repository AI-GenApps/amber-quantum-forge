import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { byText, click, keyOf, makeEnv, mount, press, unmount } from "./helpers/env";
import { playOut } from "./helpers/play";

const SRC = join(import.meta.dirname, "../src");

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

describe("offline", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("makes no network call across a whole session: onboarding, play, daily, settings, reset", async () => {
    const calls: string[] = [];
    const spy =
      (name: string) =>
      (...args: unknown[]) => {
        calls.push(`${name} ${String(args[0])}`);
        throw new Error(`${name} is not allowed offline`);
      };
    vi.stubGlobal("fetch", spy("fetch"));
    vi.stubGlobal("XMLHttpRequest", spy("XMLHttpRequest"));
    vi.stubGlobal("WebSocket", spy("WebSocket"));
    vi.stubGlobal("EventSource", spy("EventSource"));
    Object.defineProperty(navigator, "sendBeacon", {
      value: spy("sendBeacon"),
      configurable: true,
    });

    const test = makeEnv({ seeds: [8] });
    await mount(test);
    await click(byText(test.host, "Skip"));
    await click(byText(test.host, "New game"));
    await press(keyOf(0));
    playOut(test.env.session);
    await test.env.profile.flush();
    test.env.session.startDaily();
    await click(byText(test.host, "Home"));
    unmount(test);
    expect(calls).toEqual([]);
  });

  it("keeps network code out of the offline client", () => {
    const banned =
      /\b(fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon)|@web-games\/arcade-online|firebase|https?:\/\//;
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      expect(banned.test(text), file).toBe(false);
    }
  });

  it("needs no environment variables", () => {
    for (const file of sourceFiles(SRC)) {
      expect(readFileSync(file, "utf8"), file).not.toContain("import.meta.env");
    }
  });
});
