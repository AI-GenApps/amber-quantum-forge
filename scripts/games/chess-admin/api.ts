import type {
  ChessMatchWire,
  ChessProfileWire,
  ChessRoomWire,
} from "../../../packages/api/src/games/chess/contracts";
import { playerAccessToken } from "./auth";
import type { Ctx } from "./context";
import { ChessApiError, requestJson } from "./http";

export type { ChessMatchWire, ChessRoomWire };

export interface TimeControl {
  baseSeconds: number;
  incrementSeconds: number;
}

/** The chess HTTP API as one test player; re-authenticates once after a 401. */
export class ChessClient {
  constructor(
    private readonly ctx: Ctx,
    readonly handle: string,
  ) {}

  private async call(
    method: string,
    path: string,
    label: string,
    body?: unknown,
  ): Promise<Record<string, unknown>> {
    const url = `${this.ctx.baseUrl}/api/games/chess${path}`;
    const run = async (force: boolean) =>
      requestJson(this.ctx, url, label, {
        method,
        body,
        token: await playerAccessToken(this.ctx, this.handle, force),
      });
    try {
      return await run(false);
    } catch (cause) {
      if (cause instanceof ChessApiError && cause.status === 401) return run(true);
      throw cause;
    }
  }

  async profile(): Promise<ChessProfileWire> {
    return (await this.call("GET", "/profile", "GET profile")).profile as ChessProfileWire;
  }

  /** Deletes this test player's chess account (idempotent on the server). */
  async deleteAccount(): Promise<boolean> {
    return (await this.call("DELETE", "/account", "DELETE account")).deleted === true;
  }

  async createRoom(
    control: TimeControl,
    options: { rated: boolean; color: "white" | "black" | "random" },
  ): Promise<ChessRoomWire> {
    const body = { ...control, rated: options.rated, color: options.color };
    return (await this.call("POST", "/rooms", "POST rooms", body)).room as ChessRoomWire;
  }

  async getRoom(code: string): Promise<ChessRoomWire> {
    return (await this.call("GET", `/rooms/${encodeURIComponent(code)}`, "GET room"))
      .room as ChessRoomWire;
  }

  async joinRoom(code: string): Promise<{ room: ChessRoomWire; match: ChessMatchWire }> {
    return (await this.call("POST", `/rooms/${encodeURIComponent(code)}/join`, "POST join")) as {
      room: ChessRoomWire;
      match: ChessMatchWire;
    };
  }

  async match(id: string): Promise<ChessMatchWire> {
    return (await this.call("GET", `/matches/${encodeURIComponent(id)}`, "GET match"))
      .match as ChessMatchWire;
  }

  async active(): Promise<ChessMatchWire[]> {
    return (await this.call("GET", "/matches/active", "GET active matches"))
      .matches as ChessMatchWire[];
  }

  /** HTTP twin of the socket `move` frame. */
  async move(
    id: string,
    move: { clientMoveId: string; uci: string; expectedSeq: number; thinkMs?: number },
  ): Promise<ChessMatchWire> {
    return (await this.call("POST", `/matches/${encodeURIComponent(id)}/move`, "POST move", move))
      .match as ChessMatchWire;
  }

  /** Current access token, for the WebSocket handshake. */
  token(): Promise<string> {
    return playerAccessToken(this.ctx, this.handle);
  }
}
