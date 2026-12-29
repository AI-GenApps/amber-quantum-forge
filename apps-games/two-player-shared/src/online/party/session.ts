import { isTable } from "@repo/duo-protocol/games";
import {
  type Choice,
  event,
  manifest,
  parse,
  type Roster,
  root,
  support,
} from "@repo/duo-protocol/party";
import { createRngFromState } from "@web-games/kit";
import { startParty } from "@web-games/two-player-core/games/67-snakes-ladders";
import { observe } from "../metrics";
import { inviteLink, publicOrigin } from "../origin";
import { ice, provision, saved, storageKey } from "./access";
import { Group } from "./group";
import { Network } from "./network";

export class Session extends Network {
  readonly group = new Group(this);
  metrics: ReturnType<typeof observe>;
  waiting = false;
  code = "";
  link = "";
  error = "";
  busy = false;
  retrying = false;
  private stopped = false;
  private secret = "";
  private room = "";
  protected ws?: WebSocket;

  private ack = "";
  private generation = 0;
  private reconnectUntil = 0;
  refresh: () => void;
  constructor(
    readonly host: boolean,
    refresh: () => void,
    private shortcut = false,
  ) {
    super();
    this.refresh = refresh;
  }
  private get key() {
    return (this.host ? "host:" : "") + this.room + "." + this.secret;
  }
  private snapshot() {
    return {
      link: this.link,
      board: this.board,
      generation: this.generation,
      rng: this.rng.state(),
      group: this.group.save(),
    };
  }
  save() {
    if (!this.host || this.stopped || !this.roster) return;
    try {
      sessionStorage.setItem(
        storageKey + ".state",
        JSON.stringify({ room: this.room, ...this.snapshot() }),
      );
    } catch {
      this.forget();
    }
  }
  private share(invite: string) {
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
      if (resume && this.host) {
        const d: ReturnType<Session["snapshot"]> & { room: string } = JSON.parse(
          sessionStorage.getItem(storageKey + ".state") ?? "null",
        );
        if (d.room !== this.room) throw Error("Expired");
        this.link = d.link;
        this.board = d.board;
        this.generation = d.generation;
        this.rng = createRngFromState(d.rng);
        this.group.restore(d.group);
      }
      if (this.host && data.invite) this.share(data.invite);
      this.connect(this.host ? undefined : data.invite);
    } catch {
      this.fail("Couldn’t open the room. Try a new code.");
    }
  }
  private connect(invite?: string) {
    if (this.stopped) return;
    const ws = new WebSocket(
      publicOrigin().replace(/^http/, "ws") + root + "/" + this.room + "/signal",
    );
    this.ws = ws;
    ws.onopen = () =>
      ws.send(JSON.stringify({ type: "auth", ...support, secret: this.secret, invite }));

    ws.onmessage = (e) => {
      if (ws !== this.ws || this.stopped) return;
      const msg = parse(event, e.data, 50000);
      if (!msg) return this.fail("The room changed. Try a new code.");
      if (msg.type === "pending") {
        this.code = msg.code;
        this.waiting = msg.waiting;
      }
      if (msg.type === "invite") this.share(msg.invite);
      if (msg.type === "roster") this.sync(msg, ws);
      if (msg.type === "signal") {
        const link = this.links.get(msg.peer);
        if (link?.epoch === msg.epoch) void link.negotiate(msg);
      }
      this.refresh();
    };
    ws.onclose = (e) => {
      if (this.stopped || ws !== this.ws) return;
      if (e.code === 4001) return this.fail("Host left. Start a new room.");
      if (e.code === 4002) return this.fail("Room full.");
      if (e.code === 4004) return this.fail("Game already started.");
      if (!this.roster || e.code === 4003)
        return this.fail("Room unavailable. Ask for a new code.");
      this.group.pair?.listener.interrupted();
      this.retrying = true;
      this.clear();
      this.future = null;
      this.reconnectUntil ||= Date.now() + 30000;
      if (Date.now() > this.reconnectUntil) return this.fail("Time’s up. Ask for a new code.");
      this.refresh();
      window.setTimeout(() => this.connect(), 650);
    };
  }
  get available() {
    return (
      !this.retrying && this.ws?.readyState === 1 && this.roster?.members.every((m) => m.online)
    );
  }
  override get connected() {
    return this.available && (isTable(this.roster?.selected) || super.connected);
  }
  private sync(r: Roster, ws: WebSocket) {
    if (!this.roster) this.metrics?.admitted(null);
    this.roster = r;
    if (this.shortcut && this.host) {
      this.shortcut = false;
      this.choose(manifest.game);
    }
    this.code = "";
    this.retrying = false;
    this.reconnectUntil = 0;
    const me = this.me;
    if (!me) return this.fail("Your seat is unavailable.");
    try {
      sessionStorage.setItem(storageKey, this.key);
    } catch {
      this.canResume = false;
    }
    this.syncLinks(r, me, ws, () => ice(this.room, this.secret));
    if (r.phase === "lobby") this.board = undefined;
    if (r.generation !== this.generation) {
      this.generation = r.generation;
      this.board =
        this.host && r.selected === manifest.game && r.phase !== "lobby"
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
    if (!r) return;
    this.group.sync(r, this.links, this.room, this.secret);
    if (this.host) this.publish();
    const key = r.generation + "." + r.revision;
    if (r.phase === "starting" && this.connected && this.ack !== key) {
      this.ack = key;
      window.setTimeout(() => {
        if (this.roster?.phase === "starting" && this.ack === key && this.connected)
          this.act("ack");
      }, 1000);
    }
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
    this.send(
      ["ready", "start", "ack", "pause", "result"].includes(type)
        ? { type, ...this.stamp() }
        : { type, id },
    );
  }
  private clear() {
    for (const l of this.links.values()) l.close();
    this.links.clear();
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
    this.group.stop();
    this.metrics?.end();
    this.clear();
    this.ws?.close();
  }
  back(leave: () => void) {
    if (this.group.pair?.status === "playing") this.group.pair.pause();
    else if (this.roster?.phase === "playing") this.act("pause");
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
