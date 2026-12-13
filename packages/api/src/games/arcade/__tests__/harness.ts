import "./env";
import { Hono } from "hono";
import { signAccessToken } from "../../../lib/jwt";
import { InMemoryArcadeStore } from "../memory-store";
import { createArcadeRegistry } from "../registry";
import { createArcadeRoutes } from "../routes";
import { FAKE_GAME_ID, fakeCore } from "./fake-core";

export const T0 = Date.UTC(2026, 11, 13, 12, 0, 0);
export const TODAY = "2026-12-13";
export const YESTERDAY = "2026-12-12";

export const tokenFor = (uid: string, provider = "anonymous") =>
  signAccessToken({ sub: uid, uid, email: null, emailVerified: false, provider, admin: false });

export interface HarnessOptions {
  dailySubmitsPerMinute?: number;
  failIdentityRemoval?: boolean;
}

/** The arcade routes on an in-memory store, a fixed clock and the fake core under `fake-game`. */
export function harness(options: HarnessOptions = {}) {
  const store = new InMemoryArcadeStore();
  const clock = { now: T0 };
  const removed: string[] = [];
  const fail = { identity: options.failIdentityRemoval ?? false };
  const app = new Hono();
  app.route(
    "/games/arcade",
    createArcadeRoutes({
      store,
      registry: createArcadeRegistry([
        { gameId: FAKE_GAME_ID, core: fakeCore, dailyRequiresFinish: true },
        {
          gameId: "fake-open",
          core: { ...fakeCore, gameId: "fake-open" },
          dailyRequiresFinish: false,
        },
      ]),
      now: () => new Date(clock.now),
      removeIdentity: async (uid) => {
        if (fail.identity) throw new Error("firebase down");
        removed.push(uid);
      },
      dailySubmitsPerMinute: options.dailySubmitsPerMinute,
    }),
  );
  const call = async (
    uid: string | null,
    method: string,
    path: string,
    body?: unknown,
    init: { provider?: string; raw?: string; headers?: Record<string, string> } = {},
  ) => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...init.headers,
    };
    if (uid) headers.Authorization = `Bearer ${await tokenFor(uid, init.provider)}`;
    const res = await app.request(`/games/arcade${path}`, {
      method,
      headers,
      body:
        init.raw ??
        (body === undefined || method === "GET" || method === "DELETE"
          ? undefined
          : JSON.stringify(body)),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  return { app, store, clock, removed, fail, call };
}
