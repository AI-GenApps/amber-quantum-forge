import type {
  Choice,
  LobbyData,
  Result,
  SavedEvent,
  SavedRoster,
  Summary,
} from "@repo/duo-protocol/party";
import { random } from "./access";
import { forgetRoom, Outbox, remember } from "./remembered";
import { invalidate } from "./roomList";

export class SavedRoom {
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
  private skipped = "";
  private next: (() => void) | undefined;
  get saving() {
    return (
      this.skipped !== this.lastFinish &&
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
    this.skipped = this.lastFinish;
    const next = this.next;
    this.next = undefined;
    next?.();
  }
  async prepareLeave() {
    if (!this.outstanding) return;
    this.outbox.flush(this.send, true);
    await new Promise((resolve) => setTimeout(resolve, 750));
  }
  private pending: undefined | { requestId: string; done: () => void };
  private page:
    | undefined
    | { requestId: string; receive: (page: Extract<SavedEvent, { type: "historyPage" }>) => void };
  constructor(private send: (value: unknown) => void) {}
  admit(room: string, secret: string, r: SavedRoster, reconnecting: boolean) {
    if (r.selected !== this.roster?.selected) this.requested = false;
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
    if (reconnecting) this.outbox.flush(this.send);
  }
  get current() {
    return this.roster?.sequence === this.data?.sequence ? this.data : undefined;
  }
  receive(e: SavedEvent) {
    if (e.type === "standings") this.data = e;
    if (e.type === "receipt") {
      if (this.receipts.get(e.matchId) !== e.status) {
        this.historyVersion++;
        this.receipts.set(e.matchId, e.status);
        if (this.receipts.size > 40) this.receipts.delete(this.receipts.keys().next().value!);
      }
      if (e.status !== "pending") this.outbox.ack(e.matchId);
    }
    if (e.type === "historyPage" && this.page?.requestId === e.requestId) {
      const page = this.page;
      this.page = undefined;
      page.receive(e);
    }
    if ((e.type === "deleted" || e.type === "left") && this.pending?.requestId === e.requestId) {
      this.departed = true;
      forgetRoom(this.room, this.member);
      const { done } = this.pending;
      this.pending = undefined;
      done();
    }
  }
  history(
    scope: "pair" | "room",
    game: Choice | undefined,
    before: number | undefined,
    receive: (page: { results: Result[]; nextBefore: number | null }) => void,
  ) {
    const requestId = random();
    this.page = { requestId, receive };
    this.send({ type: "history", scope, game, before, requestId });
  }
  exit(type: "leaveRoom" | "deleteRoom", done: () => void) {
    const requestId = random();
    this.pending = { requestId, done };
    this.send({ type, requestId, revision: this.roster?.revision });
  }
  authorize() {
    const r = this.roster;
    if (!r?.selected) return false;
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
