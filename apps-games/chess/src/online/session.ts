import { createSignal } from "../state/signal";
import { clockFromFrame } from "./clock";
import { applyEvent, matchFromWire, type OnlineMatch, otherColor, withClock } from "./match-state";
import type { ChessApi, MatchAction } from "./net/api";
import type { ConnectionDeps, MatchConnection } from "./net/connection";
import {
  createAckWaiter,
  createPerformer,
  fatalFor,
  flagDue,
  nextPending,
  noticeFor,
  type Outcome,
  outcomeOf,
  POLL_MS,
  pollMatch,
  RESYNC_MIN_MS,
  RETRY_MS,
  WATCH_MS,
} from "./session-support";
import type { NoticeKind, OnlineSession, PendingMove, SessionState } from "./session-types";
import type { ChatPhrase, ServerFrame, WireMatch } from "./wire";

export interface SessionDeps {
  readonly api: ChessApi;
  readonly matchId: string;
  readonly connect: (
    handlers: Pick<
      ConnectionDeps,
      "lastSeq" | "onFrame" | "onStatus" | "onFatal" | "onResync" | "isActive"
    >,
  ) => MatchConnection;
  /** A local monotonic reading in ms; only differences are used. */
  readonly now: () => number;
  readonly newId: () => string;
}

export const createOnlineSession = (deps: SessionDeps): OnlineSession => {
  const { api, matchId } = deps;
  const state = createSignal<SessionState>({
    match: null,
    link: "idle",
    opponentOnline: null,
    pending: null,
    fatal: null,
    notice: null,
    nextMatchId: null,
  });
  const waiting = createAckWaiter();
  let conn: MatchConnection | null = null;
  let running = false;
  let noticeId = 0;
  let turnSince = deps.now();
  /** Whether the last move went over the socket; false when it went over HTTP. */
  let moveOverSocket = true;
  let movesInFlight = 0;
  let lastResync = 0;
  let resyncing = false;
  let poll: ReturnType<typeof setInterval> | null = null;
  let watch: ReturnType<typeof setInterval> | null = null;
  let retry: ReturnType<typeof setInterval> | null = null;

  const isActive = (): boolean => state.get().match?.status === "active";
  const patch = (changes: Partial<SessionState>): void => state.set({ ...state.get(), ...changes });
  const notify = (kind: NoticeKind): void => patch({ notice: { id: ++noticeId, kind } });

  /** Installs server state: confirms or drops the pending move and notes when the turn became ours. */
  const adopt = (next: OnlineMatch): void => {
    const { match: previous, pending } = state.get();
    if (next.yourColor !== null && next.turn === next.yourColor && previous?.turn !== next.turn) {
      turnSince = deps.now();
    }
    const filled = pending !== null && next.moves.length > pending.ply;
    // The echo of the client's own move is the one played at its ply (a ply names its colour). Any
    // other move there means the server never took the client's: drop it and say so.
    const echoed = filled && next.moves[pending.ply] === pending.uci;
    const settled = filled ? null : pending;
    patch({
      match: next,
      pending: next.status === "active" ? settled : null,
      nextMatchId: next.rematch.matchId ?? state.get().nextMatchId,
    });
    if (filled && !echoed && next.status === "active") notify("stale");
  };

  const resync = async (): Promise<void> => {
    lastResync = deps.now();
    resyncing = true;
    try {
      const wire = await api.match(matchId);
      adopt(matchFromWire(wire, deps.now(), state.get().match));
      if (state.get().fatal === "unreachable") patch({ fatal: null });
    } catch (error) {
      const fatal = fatalFor(error, state.get().match !== null);
      if (fatal !== null) patch({ fatal });
    } finally {
      resyncing = false;
    }
  };

  const take = (wire: WireMatch | null | undefined): void => {
    if (wire) adopt(matchFromWire(wire, deps.now(), state.get().match));
  };

  const onFrame = (frame: ServerFrame): void => {
    const { match } = state.get();
    switch (frame.t) {
      case "snapshot":
        take(frame.match);
        break;
      case "event": {
        if (match === null) {
          if (!resyncing) void resync(); // ahead of the first snapshot (the relay sends none)
          break;
        }
        const replay = frame.replay === true;
        if (!replay && frame.seq > match.seq + 1) {
          void resync();
          break;
        }
        adopt(applyEvent(match, frame, replay, deps.now()));
        break;
      }
      case "clock":
        if (match !== null) {
          adopt(withClock(match, clockFromFrame(frame, match.clock.timed, deps.now())));
        }
        break;
      case "presence":
        if (match?.yourColor) patch({ opponentOnline: frame[otherColor(match.yourColor)] });
        break;
      case "ack":
      case "error": {
        take(frame.t === "error" ? frame.match : null);
        if (frame.ref !== undefined) waiting.settle(frame.ref, outcomeOf(frame));
        break;
      }
      default:
        break;
    }
  };

  const perform = createPerformer({ connection: () => conn, waiting, take });

  const send = async (
    type: string,
    action: MatchAction,
    extra: Record<string, unknown> = {},
  ): Promise<Outcome> => {
    const outcome = await perform({ t: type, ...extra }, async () => {
      const wire = await api.act(matchId, action);
      return { match: wire, ...(wire.id !== matchId ? { matchId: wire.id } : {}) };
    });
    if (!outcome.ok) notify(noticeFor(outcome.code ?? "error"));
    if (outcome.matchId) patch({ nextMatchId: outcome.matchId });
    return outcome;
  };

  const transmitMove = async (move: PendingMove): Promise<void> => {
    const { match } = state.get();
    if (match === null) return;
    const thinkMs = Math.max(0, Math.round(deps.now() - turnSince));
    const fields = {
      clientMoveId: move.clientMoveId,
      uci: move.uci,
      expectedSeq: match.seq,
      thinkMs,
    };
    movesInFlight += 1;
    const outcome = await perform(
      { t: "move", ...fields },
      async () => {
        const result = await api.move(matchId, fields);
        return { match: result.match };
      },
      (overSocket) => {
        moveOverSocket = overSocket;
      },
    ).finally(() => {
      movesInFlight -= 1;
    });
    if (outcome.ok || state.get().pending?.clientMoveId !== move.clientMoveId) return;
    const code = outcome.code ?? "error";
    if (code === "network_error" || code === "network_timeout") return;
    patch({ pending: null });
    notify(noticeFor(code));
    if (outcome.match === null || outcome.match === undefined) void resync();
  };

  const startPolling = (): void => {
    if (poll !== null) return;
    poll = setInterval(() => void pollOnce(), POLL_MS);
    void pollOnce();
  };
  const stopPolling = (): void => {
    if (poll !== null) clearInterval(poll);
    poll = null;
  };

  const pollOnce = async (): Promise<void> => {
    try {
      adopt(await pollMatch(api, matchId, state.get().match, deps.now()));
    } catch {
      // The next tick tries again; the banner already says the link is down.
    }
  };

  const onStatus: ConnectionDeps["onStatus"] = (status) => {
    patch({ link: status, ...(status === "live" ? {} : { opponentOnline: null }) });
    if (status === "polling") startPolling();
    else stopPolling();
    const { pending } = state.get();
    if (status === "live" && pending !== null) void transmitMove(pending);
  };

  /** Asks the server what became of a clock that reads zero; the server alone decides a flag. */
  const checkFlag = (): void => {
    const now = deps.now();
    if (now - lastResync >= RESYNC_MIN_MS && flagDue(state.get().match, now)) void resync();
  };

  return {
    state,
    start() {
      if (running) return;
      running = true;
      conn = deps.connect({
        lastSeq: () => state.get().match?.seq ?? null,
        onFrame,
        onStatus,
        onFatal: (code) => patch({ fatal: code === 4403 ? "not-a-player" : "not-found" }),
        onResync: () => void resync(),
        isActive,
      });
      conn.start();
      void resync();
      watch = setInterval(checkFlag, WATCH_MS);
      retry = setInterval(() => {
        const { pending, link } = state.get();
        // A live link only proves the socket works. When moves go over HTTP instead (the relay
        // only listens), a move that failed there is sent again whatever the link says; the
        // server answers a repeated `clientMoveId` with the first result.
        if (pending === null || movesInFlight > 0) return;
        if (link !== "live" || !moveOverSocket) void transmitMove(pending);
      }, RETRY_MS);
    },
    stop() {
      running = false;
      conn?.stop();
      conn = null;
      stopPolling();
      if (watch !== null) clearInterval(watch);
      if (retry !== null) clearInterval(retry);
      watch = null;
      retry = null;
      waiting.abortAll();
    },
    resume() {
      conn?.nudge();
      void resync();
    },
    play(uci) {
      const move = nextPending(state.get(), uci, deps.newId());
      if (move === null) return false;
      patch({ pending: move, notice: null });
      void transmitMove(move);
      return true;
    },
    async resign() {
      if (isActive()) await send("resign", "resign");
    },
    async abort() {
      if (isActive()) await send("abort", "abort");
    },
    async offerDraw() {
      if (isActive()) await send("draw_offer", "draw/offer");
    },
    async answerDraw(accept) {
      await send(accept ? "draw_accept" : "draw_decline", accept ? "draw/accept" : "draw/decline");
    },
    async rematch() {
      const { match } = state.get();
      if (match === null || match.status === "active" || match.yourColor === null) return;
      const theirs = match.rematch.offeredBy === otherColor(match.yourColor);
      await send(
        theirs ? "rematch_accept" : "rematch_offer",
        theirs ? "rematch/accept" : "rematch/offer",
      );
    },
    async chat(phrase: ChatPhrase) {
      const outcome = await perform({ t: "chat", phraseId: phrase }, async () => ({
        match: await api.chat(matchId, phrase),
      }));
      if (!outcome.ok) notify(noticeFor(outcome.code ?? "error"));
    },
    clearNotice() {
      patch({ notice: null });
    },
  };
};
