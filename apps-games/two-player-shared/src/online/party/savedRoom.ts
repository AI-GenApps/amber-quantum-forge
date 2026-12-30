import type {
  Board,
  Choice,
  LobbyData,
  Result,
  SavedEvent,
  SavedRoster,
} from "@repo/duo-protocol/party";
import { nextChangeId } from "@repo/duo-protocol/party";
import { prepareKey, random } from "./access";
import { ExitFlow } from "./exitFlow";
import { Outbox, type RoomKey, storeSeat } from "./remembered";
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
  readonly exits = new ExitFlow(
    (v) => this.send(v),
    () => this.roster,
  );
  get departed() {
    return this.exits.departed;
  }
  get exiting() {
    return this.exits.pending?.type;
  }
  get staying() {
    return this.exits.staying;
  }
  get exitFailed() {
    return this.exits.failed;
  }
  stay() {
    this.exits.stay();
  }
  retryExit() {
    this.exits.retry();
  }
  verifyExit(secret: string) {
    return this.exits.verifyExit(secret);
  }
  exit(type: "leaveRoom" | "deleteRoom", done: () => void, ask: (closes: boolean) => boolean) {
    if (this.key) this.exits.start(this.key, type, done, ask);
  }
  historyVersion = 0;
  private receipts = new Map<string, string>();
  get unsaved() {
    return this.outbox.unsaved;
  }
  roster?: SavedRoster;
  data?: LobbyData;
  remembered = true;
  private outbox = new Outbox();
  get roomId() {
    return this.key?.room ?? "";
  }
  private requested = false;
  private latest?: { matchId: string; move: number; feed: unknown };
  private lastFinish = "";
  private waitingSince = 0;
  private key?: RoomKey;
  prepare(room: string, secret: string, host: boolean, invite?: string) {
    const { durable, previous } = prepareKey(room, secret, host, invite);
    this.remembered = durable;
    if (previous?.exiting) {
      this.key = previous;
      this.exits.restore(previous, previous.exiting);
    }
  }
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
      this.outbox.ack(this.lastFinish);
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
  private page:
    | undefined
    | {
        requestId: string;
        receive: (page: Extract<SavedEvent, { type: "historyPage" }> | Limit) => void;
      };
  constructor(private send: (value: unknown) => void) {}
  admit(room: string, secret: string, r: SavedRoster, reconnecting: boolean) {
    if (r.selected !== this.roster?.selected) this.requested = false;
    if (
      this.lastFinish &&
      ((!r.selected && !r.matchId) || (r.matchId && r.matchId !== this.lastFinish))
    ) {
      this.lastFinish = "";
      this.next = undefined;
    }
    const initial = !this.roster;
    const resume = reconnecting || this.roster?.phase !== "playing";
    this.roster = r;
    if (this.latest && this.latest.matchId !== r.matchId) delete this.latest;
    if (resume && r.phase === "playing" && this.latest && !this.saving)
      this.send({ type: "progress", ...this.latest });
    if (initial || this.key?.room !== room || this.key.member !== r.you) {
      invalidate(room, r.you);
      this.key = { room, secret, member: r.you };
      this.remembered = storeSeat(this.key) === true;
      this.outbox.open(room, r.you, true);
      if (r.matchId && this.outbox.has(r.matchId)) {
        this.lastFinish = r.matchId;
        this.waitingSince = Date.now();
      }
      reconnecting = true;
    }
    if (reconnecting && !this.exits.connected(this.key))
      this.outbox.flush(this.send, false, this.roster?.matchId);
    this.answer(initial);
  }
  private pending = new Set<string>();
  private answer(initial = false) {
    for (const matchId of this.pending) {
      if (
        !this.roster ||
        this.roster.matchId === matchId ||
        (!initial && this.roster.afterMatchId === matchId)
      )
        continue;
      this.pending.delete(matchId);
      if (this.outbox.absent(matchId)) this.send({ type: "noReport", matchId });
    }
  }
  get current() {
    return this.roster?.sequence === this.data?.sequence ? this.data : undefined;
  }
  settingsReply?: (event: SavedEvent) => void;
  update(value: unknown) {
    this.send(value);
  }
  receive(e: SavedEvent) {
    this.settingsReply?.(e);
    if (e.type === "roomTools") this.tools = e;
    if (
      (e.type === "gameScores" || e.type === "readLimited") &&
      this.scores?.requestId === e.requestId
    ) {
      const { receive } = this.scores;
      this.scores = undefined;
      receive(e);
    }
    if (e.type === "retryFinish") this.outbox.defer(e.matchId);
    if (e.type === "standings") {
      if (this.key && this.data?.sequence !== e.sequence)
        invalidate(this.key.room, this.key.member);
      this.data = e;
    }
    if (e.type === "receipt") {
      if (this.receipts.get(e.matchId) !== e.status) {
        this.historyVersion++;
        this.receipts.set(e.matchId, e.status);
        if (this.receipts.size > 40) this.receipts.delete(this.receipts.keys().next().value!);
      }
      if (e.status === "pending") {
        this.pending.add(e.matchId);
        this.answer();
      } else {
        this.pending.delete(e.matchId);
        this.outbox.ack(e.matchId);
      }
    }
    if (
      (e.type === "historyPage" || e.type === "readLimited") &&
      this.page?.requestId === e.requestId
    ) {
      const page = this.page;
      this.page = undefined;
      page.receive(e);
    }
    this.exits.receive(e);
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
  race(board: Board) {
    const { move, winner } = board;
    const r = this.roster;
    if (r?.selected !== "snakes-ladders") return;
    const matchId = r.matchId ?? r.afterMatchId;
    if (!matchId) return;
    const feed = r.hostId === r.you ? { game: r.selected, board } : undefined;
    if (winner !== null) this.finish(matchId, r.selected, winner, feed);
    else this.progress(matchId, move, feed);
  }
  progress(matchId: string, move: number, feed: unknown) {
    if (move > 0 && (this.latest?.matchId !== matchId || move > this.latest.move)) {
      this.latest = { matchId, move, feed };
      this.send({ type: "progress", move, matchId, feed });
    }
  }
  finish(matchId: string, game: Choice, seat: number | string | null, feed?: unknown) {
    if (
      this.lastFinish === matchId ||
      (this.receipts.has(matchId) && this.receipts.get(matchId) !== "pending")
    )
      return;
    const winner =
      typeof seat !== "number" ? seat : this.roster?.members.find((m) => m.seat === seat)?.id;
    if (winner === undefined) return;
    this.lastFinish = matchId;
    this.waitingSince = Date.now();
    this.outbox.queue(matchId, game, winner, feed);
    this.outbox.flush(this.send, true, matchId);
  }
  retry() {
    if (this.exiting) return;
    if (this.next && !this.saving) this.proceed();
    this.outbox.flush(this.send, false, this.roster?.matchId);
  }
}
