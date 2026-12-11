import { createSignal, type Signal } from "../state/signal";
import type { ChessApi } from "./net/api";
import { ApiError } from "./net/http";
import type { WireRoom, WireTicket, WireTimeControl } from "./wire";

export type SearchPhase = "idle" | "searching" | "matched" | "expired" | "error";

export interface SearchState {
  readonly phase: SearchPhase;
  readonly ticket: WireTicket | null;
  readonly matchId: string | null;
  readonly errorCode: string | null;
}

export interface Search {
  readonly state: Signal<SearchState>;
  start(control: WireTimeControl, rated: boolean): Promise<void>;
  cancel(): Promise<void>;
  dispose(): void;
}

export const SEARCH_POLL_MS = 1500;
const IDLE: SearchState = { phase: "idle", ticket: null, matchId: null, errorCode: null };

/** Quick match: one ticket, polled until it pairs (each poll also tries to pair on the server). */
export const createSearch = (api: ChessApi): Search => {
  const state = createSignal<SearchState>(IDLE);
  let timer: ReturnType<typeof setInterval> | null = null;
  let generation = 0;

  const stop = (): void => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };

  const settle = (ticket: WireTicket): boolean => {
    if (ticket.status === "matched" && ticket.matchId !== null) {
      state.set({ phase: "matched", ticket, matchId: ticket.matchId, errorCode: null });
      return true;
    }
    if (ticket.status === "expired" || ticket.status === "cancelled") {
      state.set({ ...IDLE, phase: ticket.status === "expired" ? "expired" : "idle", ticket });
      return true;
    }
    state.set({ phase: "searching", ticket, matchId: null, errorCode: null });
    return false;
  };

  const fail = (error: unknown): void => {
    stop();
    state.set({
      ...IDLE,
      phase: "error",
      errorCode: error instanceof ApiError ? error.code : "network_error",
    });
  };

  return {
    state,
    async start(control, rated) {
      stop();
      const mine = ++generation;
      state.set({ ...IDLE, phase: "searching" });
      try {
        const ticket = await api.createTicket(control, rated);
        if (mine !== generation) {
          void api.cancelTicket(ticket.id).catch(() => undefined);
          return;
        }
        if (settle(ticket)) return;
        timer = setInterval(async () => {
          const current = state.get().ticket;
          if (current === null) return;
          try {
            const next = await api.getTicket(current.id);
            if (mine === generation && settle(next)) stop();
          } catch (error) {
            if (error instanceof ApiError && error.isNetwork) return;
            if (mine === generation) fail(error);
          }
        }, SEARCH_POLL_MS);
      } catch (error) {
        if (mine === generation) fail(error);
      }
    },
    async cancel() {
      generation += 1;
      stop();
      const { ticket, phase } = state.get();
      state.set(IDLE);
      if (ticket === null || phase !== "searching") return;
      try {
        const done = await api.cancelTicket(ticket.id);
        if (done.status === "matched" && done.matchId !== null) settle(done);
      } catch (error) {
        // 409: it paired while the player was cancelling; take the game.
        if (error instanceof ApiError && error.code === "chess_ticket_not_cancellable") {
          const matched = await api.getTicket(ticket.id).catch(() => null);
          if (matched !== null) settle(matched);
        }
      }
    },
    dispose() {
      generation += 1;
      stop();
    },
  };
};

export interface RoomState {
  readonly room: WireRoom | null;
  readonly matchId: string | null;
  readonly closed: "cancelled" | "expired" | null;
  readonly errorCode: string | null;
}

export interface RoomHost {
  readonly state: Signal<RoomState>;
  create(control: WireTimeControl, rated: boolean): Promise<void>;
  cancel(): Promise<void>;
  dispose(): void;
}

export const ROOM_POLL_MS = 2000;

/** A private room: create it, then watch until a guest joins (or it is cancelled or expires). */
export const createRoomHost = (api: ChessApi): RoomHost => {
  const state = createSignal<RoomState>({
    room: null,
    matchId: null,
    closed: null,
    errorCode: null,
  });
  let timer: ReturnType<typeof setInterval> | null = null;
  const stop = (): void => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  const adopt = (room: WireRoom): void => {
    state.set({
      room,
      matchId: room.status === "matched" ? room.matchId : null,
      closed: room.status === "cancelled" || room.status === "expired" ? room.status : null,
      errorCode: null,
    });
    if (room.status !== "open") stop();
  };
  return {
    state,
    async create(control, rated) {
      stop();
      state.set({ room: null, matchId: null, closed: null, errorCode: null });
      try {
        const room = await api.createRoom(control, rated);
        adopt(room);
        timer = setInterval(async () => {
          try {
            adopt(await api.getRoom(room.code));
          } catch {
            // Keep watching; a dropped request is not the end of the room.
          }
        }, ROOM_POLL_MS);
      } catch (error) {
        state.set({
          room: null,
          matchId: null,
          closed: null,
          errorCode: error instanceof ApiError ? error.code : "network_error",
        });
      }
    },
    async cancel() {
      stop();
      const { room } = state.get();
      if (room === null || room.status !== "open") return;
      try {
        adopt(await api.cancelRoom(room.code));
      } catch {
        // Already matched or expired: the next read tells.
      }
    },
    dispose: stop,
  };
};

/** The text and link that invite a friend to a room. */
export const inviteContent = (
  room: Pick<WireRoom, "code" | "invite">,
  origin: string | null,
  title: string,
  text: string,
): { title: string; text: string; url?: string } => {
  const url = room.invite.url ?? (origin === null ? null : `${origin}/?room=${room.code}`);
  return { title, text, ...(url === null ? {} : { url }) };
};

/** Pulls a room code out of what a player typed or pasted (a bare code or an invite link). */
export const parseRoomCode = (input: string): string | null => {
  const trimmed = input.trim();
  const fromLink = /[?&]room=([A-Za-z0-9]{6})\b/.exec(trimmed);
  const candidate = (fromLink?.[1] ?? trimmed).toUpperCase().replace(/[\s-]/g, "");
  return /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(candidate) ? candidate : null;
};
