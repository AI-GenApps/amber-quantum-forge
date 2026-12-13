import {
  dailyDeal,
  parseDate,
  type SolitaireSave,
  type VariantId,
  validateSave,
} from "@web-games/solitaire-core";
import { certifiedEntries } from "@web-games/solitaire-core/certified";
import { Hono } from "hono";
import { signAccessToken } from "../../lib/jwt";
import type { SolitaireDailyResultRecord } from "./contracts";
import { InMemorySolitaireStore } from "./memory-store";
import { createSolitaireRoutes } from "./routes";
import { SolitaireService } from "./service";
import type { SolitaireStore } from "./store";

/** 2026-12-13 12:00 UTC: the fake "now" of every Solitaire route test. */
export const NOW = Date.UTC(2026, 11, 13, 12, 0, 0);
export const TODAY = "2026-12-13";
export const YESTERDAY = "2026-12-12";

export const token = (uid: string, provider = "anonymous") =>
  signAccessToken({ sub: uid, uid, email: null, emailVerified: false, provider, admin: false });

export interface Harness {
  store: SolitaireStore;
  memory: InMemorySolitaireStore | null;
  clock: { now: number };
  removed: string[];
  failRemoval: (value: boolean) => void;
  call: (
    uid: string | null,
    method: string,
    path: string,
    body?: unknown,
    options?: { provider?: string; raw?: string; headers?: Record<string, string> },
  ) => Promise<{ status: number; json: Record<string, any> }>;
}

export function build(store: SolitaireStore = new InMemorySolitaireStore()): Harness {
  const clock = { now: NOW };
  const service = new SolitaireService({ store, now: () => clock.now, random: () => 0.1234 });
  const removed: string[] = [];
  let failRemoval = false;
  const app = new Hono();
  app.route(
    "/games/solitaire",
    createSolitaireRoutes({
      service,
      removeIdentity: async (uid) => {
        if (failRemoval) throw new Error("firebase down");
        removed.push(uid);
      },
    }),
  );
  const call: Harness["call"] = async (uid, method, path, body, options = {}) => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...options.headers,
    };
    if (uid) headers.Authorization = `Bearer ${await token(uid, options.provider)}`;
    const payload =
      options.raw ?? (body === undefined || method === "GET" ? undefined : JSON.stringify(body));
    const res = await app.request(`/games/solitaire${path}`, { method, headers, body: payload });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  return {
    store,
    memory: store instanceof InMemorySolitaireStore ? store : null,
    clock,
    removed,
    failRemoval: (value) => {
      failRemoval = value;
    },
    call,
  };
}

/** The certified winning line of the daily deal of `date`, in the compact encoding. */
export function dailySolution(variant: VariantId, date: string): string {
  const parsed = parseDate(date);
  if (parsed === null) throw new Error(`bad date ${date}`);
  const deal = dailyDeal(variant, parsed);
  if (deal === null) throw new Error("no daily deal");
  const entry = certifiedEntries(deal.deal.options).find((e) => e[0] === deal.deal.seed);
  if (!entry) throw new Error("daily deal is not certified");
  return entry[1];
}

export const dailySeed = (variant: VariantId, date: string): number => {
  const parsed = parseDate(date);
  const deal = parsed ? dailyDeal(variant, parsed) : null;
  if (!deal) throw new Error("no daily deal");
  return deal.deal.seed;
};

export const result = (
  uid: string,
  moves: number,
  timeMs: number,
  extra: Partial<SolitaireDailyResultRecord> = {},
): SolitaireDailyResultRecord => ({
  uid,
  date: TODAY,
  variant: "klondike",
  seed: dailySeed("klondike", TODAY),
  moves,
  timeMs,
  score: 100,
  moveList: "AAA",
  createdAt: new Date(NOW),
  ...extra,
});

/** A valid v2 save that is recognisably not the default. */
export const sampleSave = (overrides: Partial<SolitaireSave["settings"]> = {}): SolitaireSave => {
  const base = validateSave({});
  return validateSave({
    ...base,
    onboardingDone: true,
    settings: { ...base.settings, ...overrides },
  });
};
