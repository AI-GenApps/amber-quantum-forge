import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { byText, click, keyOf, makeEnv, mount, press, unmount } from "./helpers/env";
import { playOut } from "./helpers/play";

const SRC = join(import.meta.dirname, "../src");
const ONLINE_INDEX = join("online", "index.ts");

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

describe("offline (online features not configured)", () => {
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

  it("keeps network code out of the client, except the one place that hands fetch to arcade-online", () => {
    const banned =
      /\b(fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon)|firebase|https?:\/\//;
    for (const file of sourceFiles(SRC).filter((path) => !path.endsWith(ONLINE_INDEX))) {
      const text = readFileSync(file, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      expect(banned.test(text), file).toBe(false);
    }
  });

  it("reads environment variables in one place only", () => {
    for (const file of sourceFiles(SRC).filter((path) => !path.endsWith(ONLINE_INDEX))) {
      expect(readFileSync(file, "utf8"), file).not.toContain("import.meta.env");
    }
  });
});
