import { isTurnless } from "@repo/duo-protocol/games";
import { type Choice, manifest, type Roster, type SavedRoster } from "@repo/duo-protocol/party";
import { createRngFromState } from "@web-games/kit";
import { startParty } from "@web-games/two-player-core/games/67-snakes-ladders";
import { defaultRules } from "../../games/127-truco/rules";
import { language } from "../../i18n";
import { observe } from "../metrics";
import { inviteLink } from "../origin";
import { rememberGuest } from "../room";
import { clearResume, ice, provision, storageKey } from "./access";
import { decodeCheckpoint, encodeCheckpoint } from "./checkpoint";
import { Group } from "./group";
import { partyText } from "./messages/party";
import { RoomSocket } from "./roomSocket";
import { SavedRoom } from "./savedRoom";

/** A phone can lose its connection without being told, and a move sent then goes nowhere. */
const ANSWER_MS = 5000;
export class Session extends RoomSocket {
  readonly group = new Group(this);
  metrics: ReturnType<typeof observe>;
  link = "";
  error = "";
  busy = false;
  private loaded = false;
  private generation = 0;
  refresh: () => void;
  constructor(
    public host: boolean,
    refresh: () => void,
    private shortcut = false,
  ) {
    super();
    this.refresh = () => {
      refresh();
      if (this.roster && !this.stopped && !this.saving) {
        this.saving = true;
        queueMicrotask(() => {
          this.saving = false;
          this.save();
        });
      }
    };
  }
  private saving = false;
  private get key() {
    return (this.host ? "host:" : "") + this.room + "." + this.secret;
  }
  private snapshot() {
    return {
      link: this.link,
      roster: this.roster,
      board: this.board,
      generation: this.generation,
      rng: this.rng.state(),
      group: this.group.save(),
    };
  }
  save() {
    if (this.stopped || !this.roster) return;
    try {
      sessionStorage.setItem(
        storageKey + ".state",
        JSON.stringify({ key: this.key, room: this.room, ...this.snapshot() }, encodeCheckpoint),
      );
    } catch {
      this.canResume = false;
    }
  }
  protected share(invite: string) {
    this.link = inviteLink("party", this.room, invite);
  }
  async begin(invite?: string, resume = false) {
    this.busy = true;
    this.metrics = observe(this.host, "unknown", resume);
    this.metrics?.attempt();
    this.refresh();
    try {
      const data = await provision(this.host, invite, resume);
      if (data.modern) {
        this.savedRoom = new SavedRoom((value) => this.send(value));
        this.savedRoom.prepare(data.room, data.secret, this.host, data.invite);
      }
      this.room = data.room;
      this.secret = data.secret;
      if (resume) {
        this.retryingResume = true;
        this.retrying = true;
        try {
          const d: ReturnType<Session["snapshot"]> & { room: string; key?: string } = JSON.parse(
            sessionStorage.getItem(storageKey + ".state") ?? "null",
            decodeCheckpoint,
          );
          if (d?.room === this.room && (d.key ? d.key === this.key : this.host)) {
            if (d.roster && !this.savedRoom) this.roster = d.roster;
            this.link = d.link;
            this.board = d.board;
            this.generation = d.generation;
            this.rng = createRngFromState(d.rng);
            this.group.restore(d.group);
            this.loaded = true;
            this.refresh();
          }
        } catch {
          this.canResume = false;
        }
      }
      if (this.host && data.invite) this.share(data.invite);
      this.connect(this.host ? undefined : data.invite);
    } catch {
      this.fail(this.host && !resume ? partyText.openFailedCode : partyText.openFailed);
    }
  }
  protected sync(r: Roster, ws: WebSocket) {
    if (!this.roster) this.metrics?.admitted(null);
    const last = this.roster;
    if (
      r.coordinated === undefined &&
      !r.table &&
      (r.phase === "paused" || r.phase === "starting") &&
      last?.table &&
      last.table.game === r.selected &&
      last.generation === r.generation &&
      last.you === r.you
    )
      r = { ...r, table: last.table };
    if (this.savedRoom && "sequence" in r) {
      const current = r as SavedRoster;
      const host = current.hostId === current.you;
      if (host !== this.host) {
        this.host = host;
        if (!current.lineup || !current.selected) {
          this.clear();
          this.group.stop();
          this.group.restored = undefined;
        }
        this.link = "";
      }
      this.savedRoom.admit(this.room, this.secret, current, this.retrying);
      if (!last && !host) this.send({ type: "resync" });
    }
    if (last?.selected !== r.selected)
      this.browsing = !!this.savedRoom && !last && r.phase === "result";
    this.roster = r;
    if (this.shortcut && this.host) {
      this.shortcut = false;
      this.choose(manifest.game);
    }
    this.code = "";
    this.retrying = false;
    const me = this.me;
    if (!me) return this.fail(partyText.seatUnavailable);
    try {
      sessionStorage.setItem(storageKey, this.key);
      if (!last) rememberGuest(null);
      sessionStorage.setItem(storageKey + ".version", this.savedRoom ? "party-4" : "party-2");
    } catch {
      this.canResume = false;
    }
    if (this.suspended) {
      this.visibility(true);
      return;
    }
    const game = r.selected;
    const missing =
      this.leader &&
      this.retryingResume &&
      (!this.savedRoom || !!this.savedRoom.roster?.matchId) &&
      game &&
      !this.usesTable(game) &&
      !r.ended &&
      (game === manifest.game
        ? r.phase !== "lobby" && (!this.board || this.generation !== r.generation)
        : !this.loaded ||
          !this.group.restored ||
          this.group.restored.game !== game ||
          (!this.group.restored.match && !!this.group.restored.state));
    if (missing) {
      if (r.coordinated !== undefined) this.act("abort");
      else this.roster = { ...r, ended: true };
      return;
    }
    this.retryingResume = false;
    this.syncLinks(r, me, ws, () => ice(this.room, this.secret));
    if (r.phase === "lobby") this.board = undefined;
    if (r.generation !== this.generation) {
      this.generation = r.generation;
      this.board =
        r.selected === manifest.game &&
        !r.ended &&
        (r.phase === "starting" || (this.host && r.phase === "paused"))
          ? startParty(
              r.members.map((m) => m.seat),
              r.generation,
            )
          : undefined;
    }
    const first = r.members[0];
    if (!this.host && this.future && first) {
      const f = this.future;
      this.future = null;
      this.receive(first.id, f);
    }
    this.ready();
  }
  canResume = true;
  private stamp() {
    return { revision: this.roster?.revision, generation: this.roster?.generation };
  }
  protected ready() {
    const r = this.roster;
    if (!r || this.suspended) return;
    this.recovery.healthy(!!this.connected);
    this.settleMove();
    this.group.sync(r, this.links, this.room, this.secret);
    if (this.host && !r.ended) this.publish();
    this.countdown(r);
    this.refresh();
  }
  protected send(value: unknown) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(value));
  }
  move(action: unknown) {
    const t = this.roster?.table;
    if (
      this.retrying ||
      !t ||
      this.roster?.phase !== "playing" ||
      (isTurnless(t.game) ? this.watching : t.turn !== this.me?.seat) ||
      this.ws?.readyState !== 1
    )
      return false;
    this.sendMove(t.seq, action);
    clearTimeout(this.unanswered?.timer);
    this.unanswered = undefined;
    // Only a turn always answers with a new `seq`.
    if (!isTurnless(t.game)) {
      const ws = this.ws;
      const timer = window.setTimeout(() => {
        if (this.ws === ws && !this.retrying && !this.stopped) this.retry();
      }, ANSWER_MS);
      this.unanswered = { ws, timer, seq: t.seq, generation: this.roster.generation, action };
    }
    return true;
  }
  private unanswered:
    | { ws: WebSocket; timer: number; seq: number; generation: number; action: unknown }
    | undefined;
  private sendMove(seq: number, action: unknown) {
    this.send({
      type: "move",
      matchId: this.savedRoom?.roster?.matchId,
      ...this.stamp(),
      seq,
      action,
    });
  }
  /** Sends a lost move once more on a new connection. Its `seq` keeps it from counting twice. */
  private settleMove() {
    const lost = this.unanswered,
      r = this.roster;
    if (!lost) return;
    const same = r?.table?.seq === lost.seq && r.generation === lost.generation;
    if (same && (this.ws === lost.ws || r.phase !== "playing")) return;
    clearTimeout(lost.timer);
    this.unanswered = undefined;
    if (same) this.sendMove(lost.seq, lost.action);
  }
  choose(game: Choice) {
    if (this.savedRoom?.defer(() => this.choose(game))) return;
    if (!this.host) this.metrics?.suggest(game);
    this.send({
      type: this.host ? "select" : "suggest",
      game,
      ...this.stamp(),
      // The room's secret words start in the language of the host who picks the first word game.
      ...(game === "impostor" || game === "charades" ? { content: language } : {}),
      // Only saved rooms keep the rules; the older ones refuse the field.
      ...(game === "truco" && this.savedRoom ? { truco: defaultRules() } : {}),
    });
  }
  act(type: string, id?: string) {
    if (this.savedRoom?.defer(() => this.act(type, id), type)) return;
    if (this.suspended && ["ready", "start", "ack"].includes(type)) return;
    if (
      type === "ready" &&
      this.savedRoom &&
      this.roster?.phase === "paused" &&
      this.roster.selected === manifest.game
    )
      type = "start";
    if (type === "reset" && this.savedRoom) {
      const matchId = this.savedRoom.roster?.matchId;
      return this.send(
        matchId && this.usesTable(this.roster?.selected)
          ? { type: "abandon", matchId, ...this.stamp() }
          : { type, ...this.stamp() },
      );
    }
    this.send(
      ["ready", "start", "ack", "pause", "result", "abort"].includes(type)
        ? { type, ...this.stamp() }
        : { type, id },
    );
  }
  fail(message: string) {
    this.error = message;
    if (!this.savedRoom) this.forget();
    this.metrics?.end("network");
    this.close();
    this.refresh();
  }
  close() {
    if (this.stopped) return;
    this.stopped = true;
    clearTimeout(this.unanswered?.timer);
    this.group.stop(true);
    this.metrics?.end();
    this.clear();
    this.ws?.close();
    if (this.savedRoom && !this.roster) this.checkRequest();
  }
  back(leave: () => void) {
    if (this.group.pair?.status === "playing") this.group.pair.pause();
    else if (!this.watching && this.roster?.phase === "playing" && !this.roster.table)
      this.act("pause");
    else leave();
  }
  leave() {
    if (!this.savedRoom) this.act("leave");
    if (!this.savedRoom || this.savedRoom.departed) this.forget();
    this.close();
  }
  private forget() {
    try {
      clearResume(this.room, this.secret);
    } catch {
      this.canResume = false;
    }
  }
}
