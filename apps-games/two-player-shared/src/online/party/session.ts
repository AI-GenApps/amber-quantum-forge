import { isTable } from "@repo/duo-protocol/games";
import { type Choice, manifest, type Roster } from "@repo/duo-protocol/party";
import { createRngFromState } from "@web-games/kit";
import { startParty } from "@web-games/two-player-core/games/67-snakes-ladders";
import { observe } from "../metrics";
import { inviteLink } from "../origin";
import { ice, provision, saved, storageKey } from "./access";
import { decodeCheckpoint, encodeCheckpoint } from "./checkpoint";
import { Group } from "./group";
import { RoomSocket } from "./roomSocket";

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
    readonly host: boolean,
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
            if (d.roster) this.roster = d.roster;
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
      this.fail("Couldn’t open the room. Try a new code.");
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
    this.roster = r;
    if (this.shortcut && this.host) {
      this.shortcut = false;
      this.choose(manifest.game);
    }
    this.code = "";
    this.retrying = false;
    const me = this.me;
    if (!me) return this.fail("Your seat is unavailable.");
    try {
      sessionStorage.setItem(storageKey, this.key);
    } catch {
      this.canResume = false;
    }
    if (this.suspended) {
      this.visibility(true);
      return;
    }
    const game = r.selected;
    const missing =
      this.host &&
      this.retryingResume &&
      game &&
      !isTable(game) &&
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
      t.turn !== this.me?.seat ||
      this.ws?.readyState !== 1
    )
      return false;
    this.send({ type: "move", ...this.stamp(), seq: t.seq, action });
    return true;
  }
  choose(game: Choice) {
    if (!this.host) this.metrics?.suggest(game);
    this.send({ type: this.host ? "select" : "suggest", game, ...this.stamp() });
  }
  act(type: string, id?: string) {
    if (this.suspended && ["ready", "start", "ack"].includes(type)) return;
    this.send(
      ["ready", "start", "ack", "pause", "result", "abort"].includes(type)
        ? { type, ...this.stamp() }
        : { type, id },
    );
  }
  fail(message: string) {
    this.error = message;
    this.forget();
    this.metrics?.end("network");
    this.close();
    this.refresh();
  }
  close() {
    if (this.stopped) return;
    this.stopped = true;
    this.group.stop(true);
    this.metrics?.end();
    this.clear();
    this.ws?.close();
  }
  back(leave: () => void) {
    if (this.group.pair?.status === "playing") this.group.pair.pause();
    else if (this.roster?.phase === "playing" && !this.roster.table) this.act("pause");
    else leave();
  }
  leave() {
    this.act("leave");
    this.forget();
    this.close();
  }
  private forget() {
    if (saved() === this.key) {
      try {
        sessionStorage.removeItem(storageKey);
        sessionStorage.removeItem(storageKey + ".state");
      } catch {
        this.canResume = false;
      }
    }
  }
}
