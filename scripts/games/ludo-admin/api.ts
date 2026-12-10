import type { toWireMatchState } from "../../../packages/api/src/games/ludo/wire";
import type { PlayerAuth } from "./auth";
import type { Ctx, LudoEnv } from "./context";
import { LudoApiError, requestJson } from "./http";

/** Wire shape of `GET /matches/:id` -> `match_state` (derived from the server's own serializer). */
export type WireMatchState = ReturnType<typeof toWireMatchState>;

export interface WireRoom {
  room_code: string;
  mode: "classic" | "quick";
  seat_target: number;
  status: "waiting" | "matched" | "expired";
  match_id: string | null;
  coin_tier: string | null;
  expires_at: string;
}

export interface WireTicket {
  ticket_id: string;
  status: "searching" | "matched" | "cancelled" | "expired";
  matched_match_id: string | null;
}

export type LudoMode = "classic" | "quick";
export type CoinTier = "low" | "mid" | "high";

export type MatchCommand =
  | { type: "roll_dice" }
  | { type: "move_token"; tokenId: number }
  | { type: "claim_timeout" }
  | { type: "surrender" };

/** Maps a stake like `500` (or `low|mid|high`) onto the server's tier names. */
export function parseCoinTier(value: string): CoinTier {
  const byAmount: Record<string, CoinTier> = { "500": "low", "2000": "mid", "10000": "high" };
  if (value === "low" || value === "mid" || value === "high") return value;
  const tier = byAmount[value];
  if (!tier) throw new Error(`Unknown coin tier '${value}' (use low|mid|high or 500|2000|10000)`);
  return tier;
}

export function newIdempotencyKey(ctx: Ctx, prefix = "cli"): string {
  return `${prefix}-${ctx.now().toString(36)}-${Math.floor(ctx.rng() * 36 ** 8).toString(36)}`;
}

/** Client for one player against `/api/games/ludo/:env` — the same public routes the app calls. */
export class LudoApi {
  constructor(
    private readonly ctx: Ctx,
    readonly auth: PlayerAuth,
    readonly env: LudoEnv = ctx.env,
  ) {}

  get subject(): string {
    return this.auth.subject;
  }

  private url(path: string): string {
    return `${this.ctx.baseUrl}/api/games/ludo/${this.env}${path}`;
  }

  /** Authenticated game-token call; re-authenticates once on 401 (expired/rotated token). */
  private async call(
    method: string,
    path: string,
    body: unknown,
    label: string,
    retries = 0,
  ): Promise<unknown> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await this.auth.gameToken(this.env);
      try {
        return await requestJson(this.ctx, this.url(path), label, {
          method,
          body,
          headers: { authorization: `Bearer ${token}` },
          retries,
        });
      } catch (cause) {
        if (cause instanceof LudoApiError && cause.status === 401 && attempt === 0) {
          this.auth.invalidate();
          continue;
        }
        throw cause;
      }
    }
    throw new Error(`${label} failed: authentication`);
  }

  async createMatch(mode: LudoMode, seats: number): Promise<WireMatchState> {
    const json = (await this.call(
      "POST",
      "/matches",
      { type: "create_match", mode, seats, idempotency_key: newIdempotencyKey(this.ctx) },
      "POST /matches",
    )) as { match_state: WireMatchState };
    return json.match_state;
  }

  async getMatch(matchId: string): Promise<WireMatchState> {
    const json = (await this.call(
      "GET",
      `/matches/${matchId}`,
      undefined,
      "GET /matches/:id",
      2,
    )) as { match_state: WireMatchState };
    return json.match_state;
  }

  /** Commands carry a fixed idempotency key, so retrying a 5xx/network blip is safe. */
  async command(matchId: string, command: MatchCommand): Promise<WireMatchState> {
    const body: Record<string, unknown> = {
      type: command.type,
      match_id: matchId,
      idempotency_key: newIdempotencyKey(this.ctx),
    };
    if (command.type === "move_token") body.token_id = command.tokenId;
    const json = (await this.call(
      "POST",
      `/matches/${matchId}/commands`,
      body,
      `POST /matches/:id/commands (${command.type})`,
      2,
    )) as { match_state: WireMatchState };
    return json.match_state;
  }

  async createTicket(mode: LudoMode, seatTarget: number, coinTier?: CoinTier): Promise<WireTicket> {
    const json = (await this.call(
      "POST",
      "/matchmaking/tickets",
      {
        mode,
        seat_target: seatTarget,
        idempotency_key: newIdempotencyKey(this.ctx, "queue"),
        ...(coinTier ? { coin_tier: coinTier } : {}),
      },
      "POST /matchmaking/tickets",
    )) as { ticket: WireTicket };
    return json.ticket;
  }

  async getTicket(ticketId: string): Promise<WireTicket> {
    const json = (await this.call(
      "GET",
      `/matchmaking/tickets/${ticketId}`,
      undefined,
      "GET /matchmaking/tickets/:id",
      2,
    )) as { ticket: WireTicket };
    return json.ticket;
  }

  async cancelTicket(ticketId: string): Promise<void> {
    await this.call(
      "DELETE",
      `/matchmaking/tickets/${ticketId}`,
      undefined,
      "DELETE /matchmaking/tickets/:id",
    );
  }

  async createRoom(
    mode: LudoMode,
    seatTarget: number,
    coinTier?: CoinTier,
  ): Promise<{ room: WireRoom; invite_link: string }> {
    return (await this.call(
      "POST",
      "/rooms",
      {
        mode,
        seat_target: seatTarget,
        idempotency_key: newIdempotencyKey(this.ctx, "room"),
        ...(coinTier ? { coin_tier: coinTier } : {}),
      },
      "POST /rooms",
    )) as { room: WireRoom; invite_link: string };
  }

  async getRoom(code: string): Promise<WireRoom> {
    const json = (await this.call("GET", `/rooms/${code}`, undefined, "GET /rooms/:code", 2)) as {
      room: WireRoom;
    };
    return json.room;
  }

  async joinRoom(code: string): Promise<{ room: WireRoom; match_state: WireMatchState }> {
    return (await this.call(
      "POST",
      `/rooms/${code}/join`,
      { idempotency_key: newIdempotencyKey(this.ctx, "join") },
      "POST /rooms/:code/join",
    )) as { room: WireRoom; match_state: WireMatchState };
  }

  async wallet(): Promise<{ coins: number; diamonds: number }> {
    return (await this.call("GET", "/wallet", undefined, "GET /wallet", 2)) as {
      coins: number;
      diamonds: number;
    };
  }

  async profile(): Promise<{ level: number; xp: number; xpRequiredForNextLevel: number }> {
    return (await this.call("GET", "/profile", undefined, "GET /profile", 2)) as {
      level: number;
      xp: number;
      xpRequiredForNextLevel: number;
    };
  }

  async inventory(): Promise<unknown> {
    return this.call("GET", "/inventory", undefined, "GET /inventory", 2);
  }

  async dailyReward(): Promise<unknown> {
    return this.call("GET", "/daily-reward", undefined, "GET /daily-reward", 2);
  }

  /**
   * Debug admin endpoints (M2b): authenticated with the admin player's API
   * access token, not a game token. 404 = production env, 403 = not admin.
   */
  async admin(path: string, body: unknown): Promise<unknown> {
    const token = await this.auth.apiAccessToken();
    return requestJson(this.ctx, this.url(`/admin${path}`), `POST admin/${path.split("/")[1]}`, {
      method: "POST",
      body,
      headers: { authorization: `Bearer ${token}` },
    });
  }

  /** Read-only GET on the debug admin surface (same auth as `admin()`). */
  async adminGet(path: string): Promise<unknown> {
    const token = await this.auth.apiAccessToken();
    return requestJson(this.ctx, this.url(`/admin${path}`), `GET admin/${path.split("/")[1]}`, {
      method: "GET",
      headers: { authorization: `Bearer ${token}` },
      retries: 2,
    });
  }
}
