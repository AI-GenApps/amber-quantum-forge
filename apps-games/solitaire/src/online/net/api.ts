import type { VariantId } from "@web-games/solitaire-core";
import {
  type AccountKind,
  KINDS,
  type WireLeaderboard,
  type WireProfile,
  type WireSave,
  type WireSubmitted,
} from "../wire";
import { ApiError, type Http } from "./http";

const BASE = "/api/games/solitaire";

export interface SaveBody {
  readonly baseRevision: number;
  readonly schemaVersion: number;
  readonly payload: unknown;
}

export type PutSaveOutcome =
  | { readonly ok: true; readonly save: WireSave }
  /** 409: someone else wrote first; `server` is the current cloud copy (null when none). */
  | { readonly ok: false; readonly server: WireSave | null };

export interface DailyBody {
  readonly date: string;
  readonly variant: VariantId;
  /** The compact encoded winning move list. */
  readonly moves: string;
  readonly timeMs: number;
}

export type SubmitOutcome =
  | { readonly status: "accepted"; readonly answer: WireSubmitted }
  /** 409: a result for this date and variant already exists. */
  | { readonly status: "duplicate"; readonly answer: WireSubmitted | null }
  /** 422 or 400: the server will never take this result (too old, illegal moves, bad time). */
  | { readonly status: "rejected"; readonly code: string };

export interface SolitaireApi {
  profile(): Promise<WireProfile>;
  setDisplayName(displayName: string): Promise<WireProfile>;
  getSave(): Promise<WireSave | null>;
  putSave(body: SaveBody): Promise<PutSaveOutcome>;
  submitDaily(body: DailyBody): Promise<SubmitOutcome>;
  leaderboard(variant: VariantId, date: string, limit: number): Promise<WireLeaderboard>;
  /** Removes the server side of the account (idempotent). */
  deleteAccount(): Promise<void>;
}

const asSave = (value: unknown): WireSave | null => {
  if (typeof value !== "object" || value === null) return null;
  const { revision, schemaVersion, payload, updatedAt } = value as Record<string, unknown>;
  return typeof revision === "number" && typeof schemaVersion === "number"
    ? {
        revision,
        schemaVersion,
        payload,
        updatedAt: typeof updatedAt === "string" ? updatedAt : "",
      }
    : null;
};

const asSubmitted = (body: Readonly<Record<string, unknown>>): WireSubmitted | null => {
  const result = body.result;
  if (typeof result !== "object" || result === null) return null;
  const rank = typeof body.rank === "number" ? body.rank : null;
  const total = typeof body.total === "number" ? { total: body.total } : {};
  return { result: result as WireSubmitted["result"], rank, ...total };
};

/** The API answers `{ profile: {displayName, createdAt}, account: {kind} }`; the client keeps it flat. */
const asProfile = (answer: ProfileAnswer): WireProfile => {
  const kind = answer.account?.kind;
  return {
    displayName: String(answer.profile?.displayName ?? ""),
    createdAt: String(answer.profile?.createdAt ?? ""),
    account: { kind: KINDS.includes(kind as AccountKind) ? (kind as AccountKind) : "guest" },
  };
};

interface ProfileAnswer {
  readonly profile?: { readonly displayName?: unknown; readonly createdAt?: unknown };
  readonly account?: { readonly kind?: unknown };
}

export const createSolitaireApi = (http: Http): SolitaireApi => ({
  async profile() {
    return asProfile(await http.request<ProfileAnswer>("GET", `${BASE}/profile`));
  },
  async setDisplayName(displayName) {
    return asProfile(await http.request<ProfileAnswer>("PUT", `${BASE}/profile`, { displayName }));
  },
  async getSave() {
    const answer = await http.request<{ save: unknown }>("GET", `${BASE}/save`);
    return asSave(answer.save);
  },
  async putSave(body) {
    try {
      const answer = await http.request<{ save: unknown }>("PUT", `${BASE}/save`, body);
      const save = asSave(answer.save);
      if (save === null) throw new ApiError(502, "bad_answer", "The save answer was malformed");
      return { ok: true, save };
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        return { ok: false, server: asSave(error.body.server) };
      }
      throw error;
    }
  },
  async submitDaily(body) {
    try {
      const answer = await http.request<WireSubmitted>("POST", `${BASE}/daily/result`, body);
      return { status: "accepted", answer };
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.status === 409) return { status: "duplicate", answer: asSubmitted(error.body) };
      if (error.status === 400 || error.status === 422) {
        return { status: "rejected", code: error.code };
      }
      throw error;
    }
  },
  leaderboard: (variant, date, limit) =>
    http.request<WireLeaderboard>(
      "GET",
      `${BASE}/daily/leaderboard?variant=${variant}&date=${date}&limit=${limit}`,
    ),
  async deleteAccount() {
    await http.request("DELETE", `${BASE}/account`);
  },
});
