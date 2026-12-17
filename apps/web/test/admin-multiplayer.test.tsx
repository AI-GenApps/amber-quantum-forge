/// <reference types="bun-types" />
import { beforeAll, beforeEach, describe, expect, it, mock } from "bun:test";
import { getMatchInsights } from "@repo/api/match-insights";
import { renderToStaticMarkup } from "react-dom/server";
import { emptySource, NOW, representativeSource } from "./multiplayer-test-support";

// The cookie `getAdminSession` reads: the tests set it per case. Mocked before the app modules
// are imported, since `next/headers` only works inside a Next request.
const cookieJar = new Map<string, string>();
mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
  }),
}));

process.env.ADMIN_SESSION_SECRET = "test-secret-test-secret-test-secret-123";

let signAdminSession: typeof import("../lib/admin-session").signAdminSession;
let ADMIN_COOKIE: string;
let MultiplayerPage: typeof import("../app/admin/multiplayer/page").default;
let loadMultiplayerInsights: typeof import("../app/admin/multiplayer/data").loadMultiplayerInsights;
let MultiplayerView: typeof import("../app/admin/multiplayer/components/MultiplayerView").MultiplayerView;

beforeAll(async () => {
  ({ signAdminSession, ADMIN_COOKIE } = await import("../lib/admin-session"));
  ({ default: MultiplayerPage } = await import("../app/admin/multiplayer/page"));
  ({ loadMultiplayerInsights } = await import("../app/admin/multiplayer/data"));
  ({ MultiplayerView } = await import("../app/admin/multiplayer/components/MultiplayerView"));
});

beforeEach(() => cookieJar.clear());

async function signIn() {
  cookieJar.set(ADMIN_COOKIE, await signAdminSession({ uid: "admin-1", email: "a@example.com" }));
}

describe("admin gating", () => {
  it("redirects a visitor without a session to the sign-in page, before reading any figure", async () => {
    const error = await MultiplayerPage({ searchParams: Promise.resolve({}) }).catch(
      (caught: unknown) => caught,
    );
    expect((error as { digest?: string }).digest).toContain("NEXT_REDIRECT");
    expect((error as { digest?: string }).digest).toContain(
      "/admin/sign-in?next=/admin/multiplayer",
    );
  });

  it("treats a forged or garbled session cookie as no session", async () => {
    cookieJar.set(ADMIN_COOKIE, "not-a-jwt");
    const error = await MultiplayerPage({ searchParams: Promise.resolve({}) }).catch(
      (caught: unknown) => caught,
    );
    expect((error as { digest?: string }).digest).toContain("NEXT_REDIRECT");
  });

  it("refuses to load figures without an admin session and never touches the source", async () => {
    let reads = 0;
    const source = {
      ...emptySource,
      eventCounts: async () => {
        reads += 1;
        return [];
      },
    };
    await expect(loadMultiplayerInsights("24h", source)).rejects.toThrow("Unauthorized");
    expect(reads).toBe(0);
  });

  it("loads the figures for an admin session", async () => {
    await signIn();
    const insights = await loadMultiplayerInsights("1h", emptySource);
    expect(insights.range).toBe("1h");
    expect(insights.games.map((game) => game.gameId)).toEqual(["ludo", "chess"]);
  });
});

describe("MultiplayerView", () => {
  const view = async (source = representativeSource) =>
    renderToStaticMarkup(
      <MultiplayerView
        range="24h"
        insights={await getMatchInsights(source, { range: "24h", nowMs: NOW })}
      />,
    );

  it("shows every game, the live split, rates and relay health from representative data", async () => {
    const html = await view();
    for (const text of [
      "Multiplayer",
      "Ludo",
      "Chess",
      "Dice Duel",
      "Relay health",
      "5 humans only, 2 with bots",
      "6 with humans, 2 bot-filled", // matched split
      "25%", // bot-fill rate 2 of 8, and cron share 10 of 40
      "AFK takeovers",
      "takeover", // bot outcome row of a taken-over match
      "relay-a",
      "Leader",
      "Stale", // relay-b missed its heartbeats
      "Degraded",
      "Advances: 30 relay, 10 cron (25% cron)",
    ]) {
      expect(html).toContain(text);
    }
    // The selected range is marked, the others link to their own range.
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain("/admin/multiplayer?range=7d");
  });

  it("renders no data without NaN, Infinity or undefined: zero matches, zero divisions", async () => {
    const html = await view(emptySource);
    for (const bad of ["NaN", "Infinity", "undefined", "null"]) expect(html).not.toContain(bad);
    expect(html).toContain("No finished matches with a bot in this range.");
    expect(html).toContain("No relay instance has reported.");
    expect(html).toContain("Not reporting");
    expect(html).toContain("0 humans only, 0 with bots");
  });

  it("renders a game that has tickets but no matches without dividing by zero", async () => {
    const html = await view({
      ...emptySource,
      eventCounts: async () => [
        {
          gameId: "ludo",
          event: "ticket_created",
          reason: null,
          withBots: false,
          count: 3,
          distinctMatches: 0,
          valueSumMs: 0,
          valueCount: 0,
        },
      ],
    });
    for (const bad of ["NaN", "Infinity", "undefined"]) expect(html).not.toContain(bad);
    expect(html).toContain("Tickets created");
  });
});
