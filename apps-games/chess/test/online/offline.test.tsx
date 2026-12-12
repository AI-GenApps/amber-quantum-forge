import { PUZZLES } from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SocketPort } from "../../src/online/net/connection";
import { createOnline } from "../../src/online/service";
import { tapMove } from "../helpers/board";
import {
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
  TODAY_KEY,
} from "../helpers/env";

let mounted: Mounted | null = null;
const calls: string[] = [];

/** Every way a page can reach the network; any call is recorded. */
const spy = (name: string) =>
  vi.fn((...args: unknown[]) => {
    calls.push(`${name}(${String(args[0])})`);
    throw new Error(`offline mode touched the network: ${name}`);
  });

beforeEach(() => {
  calls.length = 0;
  vi.stubGlobal("fetch", spy("fetch"));
  vi.stubGlobal("WebSocket", spy("WebSocket"));
  vi.stubGlobal("XMLHttpRequest", spy("XMLHttpRequest"));
  vi.stubGlobal("EventSource", spy("EventSource"));
  Object.defineProperty(globalThis.navigator, "sendBeacon", {
    value: spy("sendBeacon"),
    configurable: true,
  });
});

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const visit = async (route: RouteSpec) => {
  const adapter = createMemoryAdapter();
  // A fully configured online service, so the only thing keeping offline screens off the network
  // is that they never ask it for anything.
  const online = createOnline({
    config: { apiBase: "https://api.test", firebase: null, fakeAuth: true },
    storage: adapter,
    fetch: (...args) => globalThis.fetch(...args),
    socket: (url) => new globalThis.WebSocket(url) as unknown as SocketPort,
    now: () => 0,
    newId: () => "id",
  });
  const test = await createTestEnv({
    route,
    adapter,
    online,
    save: (base) => ({ ...base, onboardingDone: true }),
  });
  mounted = await mountApp(test.env);
  await flush(8);
  const root = mounted.container;
  return { test, root };
};

describe("offline modes make no network calls", () => {
  const screens: RouteSpec[] = [
    { name: "home" },
    { name: "setup", params: { mode: "ai" } },
    { name: "setup", params: { mode: "pass" } },
    { name: "chapters" },
    { name: "daily" },
    { name: "archive" },
    { name: "stats" },
    { name: "history" },
    { name: "settings" },
    { name: "settingsSection", params: { section: "appearance" } },
    { name: "settingsSection", params: { section: "board" } },
    { name: "settingsSection", params: { section: "sound" } },
    { name: "settingsSection", params: { section: "profile" } },
    { name: "settingsSection", params: { section: "help" } },
    { name: "howto", params: { page: "board" } },
    { name: "about" },
  ];
  for (const route of screens) {
    it(`opens ${route.name}${"params" in route ? ` (${JSON.stringify(route.params)})` : ""}`, async () => {
      await visit(route);
      expect(calls).toEqual([]);
    });
  }

  it("plays a move against the computer", async () => {
    const { root, test } = await visit({
      name: "game",
      params: { mode: "ai", opponent: "pip", side: "white", resume: false },
    });
    await tapMove(root, "e2", "e4");
    await flush(8);
    expect(test.env.services.state.save.get().game?.moves.length).toBeGreaterThanOrEqual(1);
    expect(calls).toEqual([]);
  });

  it("plays pass and play with a clock", async () => {
    const { root } = await visit({
      name: "game",
      params: {
        mode: "pass",
        opponent: null,
        side: "white",
        resume: false,
        time: { baseMs: 60_000, incMs: 0 },
      },
    });
    await tapMove(root, "e2", "e4");
    await tapMove(root, "e7", "e5");
    expect(calls).toEqual([]);
  });

  it("opens a puzzle and today's daily puzzle", async () => {
    const puzzle = PUZZLES[0];
    if (puzzle === undefined) throw new Error("no puzzles");
    await visit({ name: "puzzle", params: { id: puzzle.id } });
    expect(calls).toEqual([]);
    mounted?.unmount();
    await visit({ name: "dailyPlay", params: { date: TODAY_KEY } });
    expect(calls).toEqual([]);
  });

  it("keeps a configured online service idle until the lobby is opened", async () => {
    const { test } = await visit({ name: "home" });
    expect(test.env.online.configured).toBe(true);
    expect(calls).toEqual([]);
  });
});
