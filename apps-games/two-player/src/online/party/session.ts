import {
  type Board,
  event,
  type Frame,
  manifest,
  parse,
  type Roster,
  root,
  support,
} from "@repo/duo-protocol/party";
import { partyRoll, startParty } from "@web-games/two-player-core/games/67-snakes-ladders";
import { makeGameRng, newMatchSeed } from "../../loop";
import { ice, provision, saved, storageKey } from "./access";
import { Link } from "./link";
export class Session {
  roster?: Roster;
  board: Board | undefined;
  code = "";
  link = "";
  error = "";
  busy = false;
  retrying = false;
  private stopped = false;
  private secret = "";
  private room = "";
  private ws?: WebSocket;
  private links = new Map<string, Link>();
  private rng = makeGameRng(newMatchSeed());
  private servers?: Promise<RTCIceServer[]>;
  private seq = 0;
  private future: Frame | null = null;
  private ack = "";
  private generation = 0;
  private reconnectUntil = 0;
  private refresh: () => void;
  constructor(
    readonly host: boolean,
    refresh: () => void,
  ) {
    this.refresh = refresh;
  }
  get me() {
    return this.roster?.members.find((m) => m.id === this.roster?.you);
  }
  get connected() {
    const r = this.roster;
    return (
      r &&
      r.members.every((m) => m.online) &&
      this.links.size === (this.host ? r.members.length - 1 : 1) &&
      [...this.links.values()].every((l) => l.ready)
    );
  }
  private share(invite: string) {
    this.link = location.origin + "/#party=" + this.room + "." + invite;
  }
  async begin(invite?: string, resume = false) {
    this.busy = true;
    this.refresh();
    try {
      const data = await provision(this.host, invite, resume);
      this.room = data.room;
      this.secret = data.secret;
      if (this.host && data.invite) this.share(data.invite);
      this.connect(this.host ? undefined : data.invite);
    } catch {
      this.fail("Couldn’t open the party. Try a new code.");
    }
  }
  private connect(invite?: string) {
    if (this.stopped) return;
    const ws = new WebSocket(
      location.origin.replace(/^http/, "ws") + root + "/" + this.room + "/signal",
    );
    this.ws = ws;
    ws.onopen = () =>
      ws.send(JSON.stringify({ type: "auth", ...support, secret: this.secret, invite }));
    let tail = Promise.resolve();
    ws.onmessage = (e) => {
      const msg = parse(event, e.data, 50000);
      if (!msg) return this.fail("The party changed. Try a new code.");
      tail = tail
        .then(async () => {
          if (ws !== this.ws || this.stopped) return;
          if (msg.type === "pending") this.code = msg.code;
          if (msg.type === "invite") this.share(msg.invite);
          if (msg.type === "roster") await this.sync(msg, ws);
          if (msg.type === "signal") {
            const link = this.links.get(msg.peer);
            if (link?.epoch === msg.epoch) await link.negotiate(msg);
          }
          this.refresh();
        })
        .catch(() => this.fail("Couldn’t connect the phones. Start a new party."));
    };
    ws.onclose = (e) => {
      if (this.stopped || ws !== this.ws) return;
      if (e.code === 4001) return this.fail("Host left. Start a new party.");
      if (e.code === 4002) return this.fail("Party full.");
      if (e.code === 4004) return this.fail("Game already started.");
      if (this.host || !this.roster || e.code === 4003)
        return this.fail("Party unavailable. Ask for a new code.");
      this.retrying = true;
      this.clear();
      this.future = null;
      this.reconnectUntil ||= Date.now() + 30000;
      if (Date.now() > this.reconnectUntil) return this.fail("Time’s up. Ask for a new code.");
      this.refresh();
      window.setTimeout(() => this.connect(), 650);
    };
  }
  private async sync(r: Roster, ws: WebSocket) {
    this.servers ??= ice(this.room, this.secret);
    const servers = await this.servers;
    if (this.stopped || ws !== this.ws) return;
    this.roster = r;
    this.code = "";
    this.retrying = false;
    this.reconnectUntil = 0;
    const me = this.me;
    if (!me) return this.fail("Your seat is unavailable.");
    if (!this.host) {
      try {
        sessionStorage.setItem(storageKey, this.room + "." + this.secret);
      } catch {
        this.canResume = false;
      }
    }
    const peers = r.members.filter(
      (m) => m.online && m.id !== r.you && (this.host || m.seat === 1),
    );
    for (const [id, link] of this.links) {
      if (!peers.some((p) => p.id === id && (this.host ? p : me).epoch === link.epoch)) {
        link.close();
        this.links.delete(id);
      }
    }
    for (const p of peers) {
      if (this.links.has(p.id)) continue;
      const link = new Link(
        p.id,
        (this.host ? p : me).epoch,
        servers,
        (msg) => this.send(msg),
        () => this.ready(),
        (f) => this.receive(p.id, f),
        () => {
          if (this.host) {
            this.send({ type: "pause", ...this.stamp() });
            this.refresh();
          } else
            window.setTimeout(() => {
              if (this.ws === ws && !this.stopped) this.ws.close();
            }, 350);
        },
      );
      this.links.set(p.id, link);
      if (this.host) void link.negotiate();
    }
    if (r.phase === "lobby") this.board = undefined;
    if (r.generation !== this.generation) {
      this.generation = r.generation;
      this.board =
        this.host && r.phase !== "lobby"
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
  private ready() {
    const r = this.roster;
    if (!r) return;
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
  private send(value: unknown) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(value));
  }
  act(type: string, id?: string) {
    this.send(
      ["ready", "start", "ack", "pause", "result"].includes(type)
        ? { type, ...this.stamp() }
        : { type, id },
    );
  }
  private publish(only?: string) {
    const r = this.roster;
    if (!r || !this.board) return;
    for (const m of r.members) {
      if (only && only !== m.id) continue;
      const l = this.links.get(m.id);
      if (l?.ready)
        l.send({
          type: this.board.winner ? "result" : "snapshot",
          game: manifest.game,
          revision: r.revision,
          generation: r.generation,
          epoch: l.epoch,
          seq: ++l.outgoing,
          board: this.board,
          you: m.seat,
          ack: l.incoming,
        });
    }
  }
  private receive(id: string, f: Frame) {
    const r = this.roster;
    const player = r?.members.find((m) => m.id === id);
    if (
      !this.host &&
      r &&
      player &&
      f.type !== "roll" &&
      (f.generation > r.generation || f.revision > r.revision)
    ) {
      this.future = f;
      return;
    }
    if (!r || !player || f.generation !== r.generation || f.revision !== r.revision) return;
    if (!this.host) {
      if (
        f.type === "roll" ||
        f.you !== this.me?.seat ||
        f.board.seats.join() !== r.members.map((m) => m.seat).join() ||
        f.board.move < (this.board?.move ?? 0)
      )
        return;
      this.board = f.board;
    } else if (f.type === "roll" && this.board && r.phase === "playing" && this.connected) {
      const previous = this.board;
      this.board = partyRoll(previous, player.seat, f.move, this.rng);
      this.publish(this.board === previous ? id : undefined);
      if (this.board !== previous && this.board.winner) this.act("result");
    }
    this.refresh();
  }
  roll() {
    const r = this.roster,
      m = this.me;
    if (!r || !m || !this.board || r.phase !== "playing" || !this.connected) return;
    const f: Frame = {
      type: "roll",
      game: manifest.game,
      revision: r.revision,
      generation: r.generation,
      epoch: m.epoch,
      seq: ++this.seq,
      move: this.board.move,
    };
    if (this.host) this.receive(m.id, f);
    else this.links.get(r.members[0]?.id ?? "")?.send(f);
  }
  private clear() {
    for (const l of this.links.values()) l.close();
    this.links.clear();
  }
  fail(message: string) {
    this.error = message;
    this.close();
    this.refresh();
  }
  close() {
    if (this.stopped) return;
    this.stopped = true;
    this.clear();
    this.ws?.close();
  }
  leave() {
    this.act("leave");
    if (!this.host && saved() === this.room + "." + this.secret) {
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        this.canResume = false;
      }
    }
    this.close();
  }
}
