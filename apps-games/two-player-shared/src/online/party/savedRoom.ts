import type {
  Choice,
  LobbyData,
  Result,
  SavedEvent,
  SavedRoster,
  Summary,
} from "@repo/duo-protocol/party";
import { nextChangeId } from "@repo/duo-protocol/party";
import { random, summary } from "./access";
import { forgetRoom, Outbox, remember } from "./remembered";
import { invalidate } from "./roomList";

type Limit = Extract<SavedEvent, { type: "readLimited" }>;
export type GameScores = Extract<SavedEvent, { type: "gameScores" }>;
export class SavedRoom {
  tools: Extract<SavedEvent, { type: "roomTools" }> | undefined;
  get change() {
    return this.tools?.matchId === this.roster?.matchId ? this.tools?.change : null;
  }
  requestChange() {
    const r = this.roster;
    if (!this.tools?.hostReady || !r?.matchId || r.matchId !== this.tools.matchId) return;
    const host = r.hostId === r.you;
    if (host !== !!(this.change && !this.change.declined)) return;
    this.send({
      type: host ? "keepPlaying" : "askChange",
      requestId: host ? this.change?.requestId : nextChangeId(this.change?.requestId),
      matchId: r.matchId,
      revision: r.revision,
      generation: r.generation,
    });
  }
  private scores: undefined | { requestId: string; receive: (scores: GameScores | Limit) => void };
  byGame(scope: "room" | "pair", receive: (scores: GameScores | Limit) => void) {
    if (!this.tools) return;
    const requestId = random();
    this.scores = { requestId, receive };
    this.send({ type: "gameScores", scope, requestId });
  }
  departed = false;
  historyVersion = 0;
  private receipts = new Map<string, string>();
  get unsaved() {
    return this.outbox.unsaved;
  }
  roster?: SavedRoster;
  data?: LobbyData;
  remembered = true;
  private outbox = new Outbox();
  private room = "";
  get roomId() {
    return this.room;
  }
  private member = "";
  private requested = false;
  private raceMove = "";
  private lastFinish = "";
  private waitingSince = 0;
  private skipping = false;
  private next: (() => void) | undefined;
  get saving() {
    return (
      !!this.lastFinish &&
      (!this.receipts.has(this.lastFinish) || this.roster?.matchId === this.lastFinish)
    );
  }
  get canSkip() {
    return this.saving && Date.now() - this.waitingSince >= 10000;
  }
  get outstanding() {
    return this.outbox.outstanding;
  }
  defer(action: () => void, type = "select") {
    if (!["ready", "start", "reset", "approve", "select"].includes(type)) return false;
    if (!this.saving) return false;
    this.next ??= action;
    return true;
  }
  proceed() {
    const r = this.roster;
    if (this.saving && r) {
      if (!this.canSkip) return;
      this.next = undefined;
      this.skipping = true;
      this.send({ type: "abort", revision: r.revision, generation: r.generation });
      return;
    }
    this.lastFinish = "";
    const next = this.next;
    this.next = undefined;
    next?.();
  }
  async prepareLeave() {
    if (!this.outstanding) return;
    this.outbox.flush(this.send, true);
    await new Promise((resolve) => setTimeout(resolve, 750));
  }
  private pending:
    | undefined
    | { type: "leaveRoom" | "deleteRoom"; requestId: string; done: () => void; until: number };
  get exiting() {
    return this.pending?.type;
  }
  get exitFailed() {
    return !!this.pending && this.pending.until <= Date.now();
  }
  stay() {
    this.pending = undefined;
  }
  retryExit() {
    if (!this.pending) return;
    this.pending.until = Date.now() + 8000;
    this.sendExit();
  }
  private sendExit() {
    if (!this.pending || this.exitFailed) return;
    const { type, requestId } = this.pending;
    this.send({ type, requestId, revision: this.roster?.revision });
  }
  private completeExit() {
    if (!this.pending) return;
    this.departed = true;
    forgetRoom(this.room, this.member);
    const { done } = this.pending;
    this.pending = undefined;
    done();
  }
  async verifyExit(secret: string) {
    const pending = this.pending;
    if (!pending) return;
    const response = await summary(this.room, secret, AbortSignal.timeout(3000)).catch(() => null);
    if (this.pending !== pending) return;
    if (response?.status === 410 || (response?.status === 403 && pending.type === "leaveRoom"))
      this.completeExit();
    else pending.until = 0;
  }
  private page:
    | undefined
    | {
        requestId: string;
        receive: (page: Extract<SavedEvent, { type: "historyPage" }> | Limit) => void;
      };
  constructor(private send: (value: unknown) => void) {}
  admit(room: string, secret: string, r: SavedRoster, reconnecting: boolean) {
    if (r.selected !== this.roster?.selected) this.requested = false;
    if (this.lastFinish && !r.selected && !r.matchId) {
      if (this.skipping || !this.receipts.has(this.lastFinish)) this.outbox.ack(this.lastFinish);
      this.skipping = false;
      this.lastFinish = "";
      this.next = undefined;
    }
    this.roster = r;
    if (this.room !== room || this.member !== r.you) {
      invalidate(room, r.you);
      this.room = room;
      this.member = r.you;
      this.remembered = remember({ room, secret, member: r.you });
      this.outbox.open(room, r.you);
      if (r.matchId && r.matchId === this.outbox.latest) {
        this.lastFinish = r.matchId;
        this.waitingSince = Date.now();
      }
      reconnecting = true;
    }
    if (reconnecting && this.pending) this.sendExit();
    else if (reconnecting) this.outbox.flush(this.send);
  }
  get current() {
    return this.roster?.sequence === this.data?.sequence ? this.data : undefined;
  }
  receive(e: SavedEvent) {
    if (e.type === "roomTools") this.tools = e;
    if (
      (e.type === "gameScores" || e.type === "readLimited") &&
      this.scores?.requestId === e.requestId
    ) {
      const { receive } = this.scores;
      this.scores = undefined;
      receive(e);
    }
    if (e.type === "standings") this.data = e;
    if (e.type === "receipt") {
      if (this.receipts.get(e.matchId) !== e.status) {
        this.historyVersion++;
        this.receipts.set(e.matchId, e.status);
        if (this.receipts.size > 40) this.receipts.delete(this.receipts.keys().next().value!);
      }
      if (e.status !== "pending") this.outbox.ack(e.matchId);
    }
    if (
      (e.type === "historyPage" || e.type === "readLimited") &&
      this.page?.requestId === e.requestId
    ) {
      const page = this.page;
      this.page = undefined;
      page.receive(e);
    }
    if (
      (e.type === "deleted" || e.type === "left") &&
      this.pending?.requestId === e.requestId &&
      e.type === (this.pending.type === "deleteRoom" ? "deleted" : "left")
    )
      this.completeExit();
  }
  history(
    scope: "pair" | "room",
    game: Choice | undefined,
    before: number | undefined,
    receive: (page: { results: Result[]; nextBefore: number | null } | Limit) => void,
  ) {
    const requestId = random();
    this.page = { requestId, receive };
    this.send({ type: "history", scope, game, before, requestId });
  }
  exit(type: "leaveRoom" | "deleteRoom", done: () => void) {
    const requestId = random();
    this.pending = { type, requestId, done, until: 0 };
    this.retryExit();
  }
  authorize() {
    const r = this.roster;
    if (!r?.selected || this.saving) return false;
    if (r.phase === "playing" && r.matchId) {
      this.requested = false;
      return true;
    }
    if (!r.members.find((m) => m.id === r.you)?.ready) {
      this.requested = true;
      this.send({
        type: "pairReady",
        revision: r.revision,
        game: r.selected,
        afterMatchId: r.afterMatchId,
      });
    }
    return false;
  }
  get awaiting() {
    return this.requested;
  }
  race(move: number, winner: number | null) {
    const r = this.roster;
    if (r?.selected !== "snakes-ladders") return;
    const matchId = r.matchId ?? r.afterMatchId;
    if (!matchId) return;
    if (winner !== null) this.finish(matchId, r.selected, winner);
    else if (move > 0 && this.raceMove !== matchId + move) {
      this.raceMove = matchId + move;
      this.send({ type: "progress", move, matchId });
    }
  }
  finish(matchId: string, game: Choice, seat: number | null) {
    if (
      this.lastFinish === matchId ||
      (this.receipts.has(matchId) && this.receipts.get(matchId) !== "pending")
    )
      return;

    const winner = seat === null ? null : this.roster?.members.find((m) => m.seat === seat)?.id;
    if (winner === undefined) return;
    this.lastFinish = matchId;
    this.waitingSince = Date.now();
    this.outbox.queue(matchId, game, winner);
    this.outbox.flush(this.send, true);
  }
  retry() {
    if (this.pending) return;
    if (this.next && !this.saving) this.proceed();
    this.outbox.flush(this.send);
  }
  summary(data: LobbyData): Summary {
    return {
      cards: data.players.map(({ seat, profile, totals }) => ({ seat, profile, ...totals })),
      recent: data.recent
        .filter((r) => r.source === "confirmed" || r.source === "table")
        .map((r) => ({
          game: r.game,
          winner: data.players.find((p) => p.id === r.winnerId)?.seat ?? null,
        })),
    };
  }
}
