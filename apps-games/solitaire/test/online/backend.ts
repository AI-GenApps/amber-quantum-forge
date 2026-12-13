import {
  dailyDeal,
  dateFromUtcMs,
  defaultSave,
  formatDate,
  parseDate,
  parseSave,
  replay,
  SAVE_VERSION,
  type SolitaireSave,
  type VariantId,
} from "@web-games/solitaire-core";
import type { AccountLinker, LinkOutcome, SocialProvider } from "../../src/online/account-types";
import type { GuestIdentity } from "../../src/online/net/auth";

export const NOW = Date.UTC(2026, 11, 13, 12, 0, 0);
export const TODAY = "2026-12-13";
export const YESTERDAY = "2026-12-12";

const b64 = (value: unknown): string =>
  btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export const jwtFor = (uid: string, provider = "anonymous"): string =>
  `${b64({ alg: "none" })}.${b64({ sub: uid, provider })}.sig`;

interface SaveRow {
  revision: number;
  schemaVersion: number;
  payload: unknown;
}
interface ResultRow {
  uid: string;
  date: string;
  variant: VariantId;
  moves: number;
  timeMs: number;
  score: number;
  at: number;
}

export interface Call {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
  readonly uid: string | null;
}

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const error = (status: number, code: string, extra: Record<string, unknown> = {}): Response =>
  json(status, { error: { code, message: code, diagnosticId: "d" }, ...extra });

/**
 * A stand-in for `/api/auth/*` and `/api/games/solitaire/*` that follows the M4 contract
 * (docs-internal/architecture/solitaire-online.md): compare-and-set saves with 409 and the server
 * copy, daily results replayed with the core, ranked leaderboard, idempotent deletion.
 */
export class MockBackend {
  /** While true every request fails like a dropped connection. */
  down = false;
  /** Status to answer with once for the next request that is not auth (e.g. 503). */
  failNext: number | null = null;
  /** Runs just before a save write is processed, to model another device writing first. */
  beforePut: (() => void) | null = null;
  readonly calls: Call[] = [];
  readonly saves = new Map<string, SaveRow>();
  readonly names = new Map<string, string>();
  readonly results: ResultRow[] = [];
  readonly deleted: string[] = [];
  /** idToken -> uid and provider, filled by `MockIdentity`. */
  readonly tokens = new Map<string, { uid: string; provider: string }>();
  now = NOW;
  private counter = 0;

  readonly fetch = async (input: string, init?: RequestInit): Promise<Response> => {
    if (this.down) throw new TypeError("Failed to fetch");
    const url = new URL(input);
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : undefined;
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const bearer = headers.Authorization?.replace(/^Bearer /, "") ?? null;
    const uid = bearer === null ? null : this.subject(bearer);
    this.calls.push({ method, path: `${url.pathname}${url.search}`, body, uid });
    if (url.pathname === "/api/auth/exchange") return this.exchange(body);
    if (url.pathname === "/api/auth/refresh") return this.refreshToken(body);
    if (uid === null) return error(401, "solitaire_authentication_required");
    if (this.failNext !== null) {
      const status = this.failNext;
      this.failNext = null;
      return error(status, "solitaire_unavailable");
    }
    return this.route(uid, method, url, body, bearer ?? "");
  };

  private subject(token: string): string | null {
    try {
      const part = token.split(".")[1] ?? "";
      const sub = (JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: string })
        .sub;
      return typeof sub === "string" && !this.deleted.includes(`dead:${token}`) ? sub : null;
    } catch {
      return null;
    }
  }

  private session(uid: string, provider: string): Response {
    this.counter += 1;
    return json(200, {
      accessToken: jwtFor(uid, provider),
      refreshToken: `rt-${uid}-${this.counter}`,
      expiresIn: 21600,
      tokenType: "Bearer",
    });
  }

  private exchange(body: unknown): Response {
    const idToken = (body as { idToken?: string } | undefined)?.idToken ?? "";
    const known = this.tokens.get(idToken);
    return known ? this.session(known.uid, known.provider) : error(401, "bad_token");
  }

  private refreshToken(body: unknown): Response {
    const token = (body as { refreshToken?: string } | undefined)?.refreshToken ?? "";
    const uid = /^rt-(.+)-\d+$/.exec(token)?.[1];
    if (!uid) return error(401, "bad_refresh");
    return this.session(uid, "anonymous");
  }

  private accountKind(token: string): string {
    const part = token.split(".")[1] ?? "";
    const provider = (
      JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as { provider?: string }
    ).provider;
    return provider === "apple.com" ? "apple" : provider === "google.com" ? "google" : "guest";
  }

  private route(uid: string, method: string, url: URL, body: unknown, token: string): Response {
    const path = url.pathname.replace("/api/games/solitaire", "");
    if (path === "/profile") return this.profile(uid, method, body, token);
    if (path === "/save" && method === "GET") return this.getSave(uid);
    if (path === "/save" && method === "PUT") return this.putSave(uid, body);
    if (path === "/daily/result" && method === "POST") return this.daily(uid, body);
    if (path === "/daily/leaderboard") return this.board(uid, url);
    if (path === "/account" && method === "DELETE") {
      this.saves.delete(uid);
      this.names.delete(uid);
      for (let i = this.results.length - 1; i >= 0; i--) {
        if (this.results[i]?.uid === uid) this.results.splice(i, 1);
      }
      this.deleted.push(uid);
      return json(200, { deleted: true });
    }
    return error(404, "not_found");
  }

  private profile(uid: string, method: string, body: unknown, token: string): Response {
    if (!this.names.has(uid))
      this.names.set(uid, `Player${String(this.names.size + 1).padStart(4, "0")}`);
    if (method === "PUT") {
      const name = String((body as { displayName?: unknown }).displayName ?? "").trim();
      if (name.length < 2 || name.length > 20 || !/^[A-Za-z0-9_-]+( [A-Za-z0-9_-]+)*$/.test(name)) {
        return error(400, "solitaire_invalid_display_name");
      }
      this.names.set(uid, name);
    }
    return json(200, {
      profile: { displayName: this.names.get(uid), createdAt: "2026-12-01T00:00:00.000Z" },
      account: { kind: this.accountKind(token) },
    });
  }

  private wire(row: SaveRow | undefined) {
    return row ? { ...row, updatedAt: new Date(this.now).toISOString() } : null;
  }

  private getSave(uid: string): Response {
    return json(200, { save: this.wire(this.saves.get(uid)) });
  }

  private putSave(uid: string, body: unknown): Response {
    const hook = this.beforePut;
    this.beforePut = null;
    hook?.();
    const input = body as { baseRevision: number; schemaVersion: number; payload: unknown };
    const current = this.saves.get(uid);
    if (input.baseRevision !== (current?.revision ?? 0)) {
      return error(409, "solitaire_save_conflict", { server: this.wire(current) });
    }
    const parsed = parseSave(input.payload);
    if (parsed === null) return error(422, "solitaire_invalid_save");
    const row = { revision: input.baseRevision + 1, schemaVersion: SAVE_VERSION, payload: parsed };
    this.saves.set(uid, row);
    return json(200, { save: this.wire(row) });
  }

  private rankOf(date: string, variant: VariantId) {
    return this.results
      .filter((row) => row.date === date && row.variant === variant)
      .sort((a, b) => a.moves - b.moves || a.timeMs - b.timeMs || a.at - b.at);
  }

  private daily(uid: string, body: unknown): Response {
    const input = body as { date: string; variant: VariantId; moves: string; timeMs: number };
    const parsed = parseDate(input.date);
    const age =
      parsed === null
        ? 99
        : Math.floor(this.now / 86_400_000) -
          Math.floor(Date.UTC(parsed.year, parsed.month - 1, parsed.day) / 86_400_000);
    if (parsed === null || age < 0 || age > 1) return error(422, "solitaire_daily_unavailable");
    const deal = dailyDeal(input.variant, parsed);
    if (deal === null) return error(422, "solitaire_daily_unavailable");
    const existing = this.results.find(
      (row) => row.uid === uid && row.date === input.date && row.variant === input.variant,
    );
    const view = (row: ResultRow) => ({
      result: {
        date: row.date,
        variant: row.variant,
        moves: row.moves,
        timeMs: row.timeMs,
        score: row.score,
      },
      rank: this.rankOf(row.date, row.variant).indexOf(row) + 1,
    });
    if (existing) return error(409, "solitaire_daily_already_submitted", view(existing));
    const played = replay(deal.deal, input.moves);
    if (!played.ok || !played.won)
      return error(422, "solitaire_result_rejected", { reason: "illegal" });
    this.counter += 1;
    const row: ResultRow = {
      uid,
      date: input.date,
      variant: input.variant,
      moves: played.moves,
      timeMs: input.timeMs,
      score: played.score,
      at: this.counter,
    };
    this.results.push(row);
    return json(201, { ...view(row), total: this.rankOf(row.date, row.variant).length });
  }

  private board(uid: string, url: URL): Response {
    const variant = url.searchParams.get("variant") as VariantId;
    const date = url.searchParams.get("date") ?? formatDate(dateFromUtcMs(this.now));
    const limit = Number(url.searchParams.get("limit") ?? 20);
    const ordered = this.rankOf(date, variant);
    const entry = (row: ResultRow, index: number) => ({
      rank: index + 1,
      displayName: this.names.get(row.uid) ?? "Player",
      moves: row.moves,
      timeMs: row.timeMs,
      score: row.score,
      you: row.uid === uid,
    });
    const entries = ordered.slice(0, limit).map(entry);
    const index = ordered.findIndex((row) => row.uid === uid);
    return json(200, {
      date,
      variant,
      total: ordered.length,
      entries,
      you: index >= 0 ? entry(ordered[index] as ResultRow, index) : null,
    });
  }

  /** Writes a save straight into the cloud, as another device would. */
  seed(uid: string, save: SolitaireSave, revision = 1): void {
    this.saves.set(uid, { revision, schemaVersion: SAVE_VERSION, payload: save });
  }
}

/** The Firebase side: a signed-in user whose uid survives linking. */
export class MockIdentity implements GuestIdentity, AccountLinker {
  uid: string;
  provider = "anonymous";
  readonly signedOut: boolean[] = [];
  /** Set to make the next `link` find the credential on another account. */
  conflictWith: { uid: string; provider: string } | null = null;
  cancel = false;
  providers: SocialProvider[] = [];

  constructor(
    private readonly backend: MockBackend,
    uid: string,
  ) {
    this.uid = uid;
  }

  async idToken(): Promise<string> {
    const token = `fb.${this.uid}.${this.provider}.${this.backend.calls.length}`;
    this.backend.tokens.set(token, { uid: this.uid, provider: this.provider });
    return token;
  }

  async link(provider: SocialProvider): Promise<LinkOutcome> {
    if (this.cancel) return { status: "cancelled" };
    if (this.conflictWith !== null) {
      const other = this.conflictWith;
      return {
        status: "conflict",
        switchToSaved: async () => {
          this.uid = other.uid;
          this.provider = other.provider;
          this.providers = [provider];
        },
      };
    }
    // The first login stays the one the token names; later ones are only listed.
    if (this.provider === "anonymous") {
      this.provider = provider === "apple" ? "apple.com" : "google.com";
    }
    this.providers.push(provider);
    return { status: "linked" };
  }

  async signIn(provider: SocialProvider) {
    if (this.cancel) return { status: "cancelled" as const };
    this.provider = provider === "apple" ? "apple.com" : "google.com";
    this.providers = [provider];
    return { status: "signedIn" as const };
  }

  async signOut(): Promise<void> {
    this.signedOut.push(true);
    this.uid = `guest-${this.signedOut.length}`;
    this.provider = "anonymous";
    this.providers = [];
  }

  async currentProviders(): Promise<SocialProvider[]> {
    return this.providers;
  }

  async currentEmails() {
    return [];
  }
}

export const emptySave = (): SolitaireSave => defaultSave();
