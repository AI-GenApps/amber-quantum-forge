import type { Frame, Game, Session } from "@repo/duo-protocol";
import type { Failure } from "@repo/duo-protocol/metrics";
import { grace } from "@repo/duo-protocol/party";
import { handshake, lobbyListener, restoreLobby } from "./handshake";
import { cachedGame, formatResult, preloadGame } from "./loader";
import { Match, type SavedMatch } from "./match";
import type { Metrics } from "./metrics";
import { type Listener, Peer } from "./peer";
import { Room, type saveLobby } from "./room";
import { selectGame } from "./selection";
import { Timing } from "./timing";
export type Transport = Pick<Peer, "send" | "close" | "listen" | "restart" | "diagnostics">;
export type Recovery = ReturnType<typeof saveLobby>;
export class Lobby {
  restored: SavedMatch | undefined;
  readonly room = new Room();
  peer: Transport;
  match: Match | null = null;
  result = "";
  paused = false;
  pausedBy: "p1" | "p2" | undefined;
  readonly party: boolean;
  get countdown() {
    return this.paused && this.acknowledged
      ? Math.max(0, Math.ceil((this.scheduled - performance.now()) / 1000))
      : 0;
  }
  get timed() {
    return this.game === "palm-slap" || (this.coordinated && this.paused);
  }
  timing = new Timing();
  private scheduled = 0;
  private firstState: Extract<Frame, { type: "state" }> | undefined;
  private acknowledged = false;
  cancelStart() {
    this.firstState = undefined;
    this.scheduled = 0;
    this.acknowledged = false;
  }
  private schedule() {
    if (!this.host || this.scheduled || !this.timing.synced) return;
    if (this.game === "palm-slap" && this.timing.best.rtt > 180)
      return this.fail("Connection too slow for reaction play.", "latency");
    this.scheduled = performance.now() + (this.paused && this.coordinated ? 3000 : 750);
    this.peer.send({ type: "start", generation: this.generation, at: this.scheduled });
  }
  private lastSeen = performance.now();
  private expires = performance.now() + 7200000;
  pause(notify = true) {
    if (this.status !== "playing" || !this.match) return;
    this.paused = true;
    this.pausedBy = notify ? this.session.seat : undefined;
    this.match.suspend();
    this.mine = this.theirs = false;
    this.status = "lobby";
    this.deadline = performance.now() + grace;
    if (notify) this.peer.send({ type: "pause", generation: this.generation });
    this.change();
  }
  games: Game[] = [];
  game: Game | null;
  generation = 0;
  mine = false;
  theirs = false;
  status: "invite" | "pairing" | "lobby" | "playing" | "error" = "invite";
  error = "";
  deadline = performance.now() + 120000;
  get host() {
    return this.session.seat === "p1";
  }
  readonly listener: Listener;
  constructor(
    readonly session: Session,
    readonly change: () => void,
    readonly metrics?: Metrics,
    transport?: (listener: Listener) => Transport,
    saved?: Recovery,
    public coordinated = false,
    readonly stale?: () => void,
  ) {
    this.party = !!transport;
    this.game = saved ? saved.game : session.game;
    if (this.game) void preloadGame(this.game);
    if (saved) restoreLobby(this, saved);
    const listener = lobbyListener(
      this,
      (msg, motion) => this.receive(msg, motion),
      () => this.pairing(),
    );
    this.listener = listener;
    this.peer = transport
      ? transport(listener)
      : new Peer(session, listener, undefined, metrics, saved?.epoch);
    if (transport || !this.host || saved?.epoch) this.pairing(!transport);
    void this.peer.listen();
  }
  private retryAt = 0;
  private pairing(notify = true) {
    if (notify) this.metrics?.pairing();
    this.cancelStart();
    this.pause(false);
    if (this.status === "error" || this.status === "pairing") return;
    this.timing = new Timing();
    this.retryAt = performance.now() + 8000;
    this.status = "pairing";
    this.deadline = performance.now() + grace;
    this.change();
  }
  fail(reason: string, category: Failure = "network") {
    this.metrics?.end(category);
    this.match?.stop();
    this.error = reason;
    this.status = "error";
    this.peer.close();
    this.change();
  }
  tick() {
    if (this.status === "error") return;
    if (!this.party && performance.now() > this.expires)
      return this.fail("Session ended without a winner.", "timeout");
    if (this.status === "lobby" || this.status === "playing") {
      const now = performance.now();
      if (this.game === "palm-slap" && this.status === "playing" && this.timing.best.rtt > 180) {
        this.pause();
        return;
      }
      if (this.host && this.scheduled && now >= this.scheduled && !this.acknowledged) {
        this.cancelStart();
        this.schedule();
      }
      if (now - this.lastSeen > 5000) {
        this.peer.restart();
        return;
      }
      this.peer.send({ type: "ping", generation: this.generation, at: now, remote: 0 });
    }
    if (this.party || (this.status !== "invite" && this.status !== "pairing")) return;
    if (performance.now() > this.deadline) {
      const reason = this.room.friend
        ? "Your friend disconnected."
        : "Connection timed out. Ask for a new code.";
      return this.fail(reason, "timeout");
    }
    if (this.status === "pairing" && this.host && performance.now() >= this.retryAt) {
      this.retryAt = performance.now() + 8000;
      this.peer.restart();
    }
  }
  private receive(msg: Frame, motion: boolean) {
    if (this.status === "error") return;
    this.lastSeen = performance.now();
    if (msg.type === "ping")
      return this.peer.send({
        type: "pong",
        generation: this.generation,
        at: msg.at,
        remote: this.lastSeen,
      });
    if (
      !this.host &&
      this.acknowledged &&
      this.paused &&
      msg.type === "state" &&
      msg.generation === this.generation + 1 &&
      !motion
    ) {
      this.firstState = msg;
      return;
    }
    if (motion && this.status !== "playing") return;
    if (handshake(this, msg)) return;
    if (msg.generation !== this.generation) return;
    if (msg.type === "pong") {
      this.metrics?.latency(this.lastSeen - msg.at);
      this.timing.record(msg.at, msg.remote, this.lastSeen);
      if (this.status === "lobby" && this.mine && this.theirs && this.timed) this.schedule();
      if (this.match && !this.host) this.match.offset = this.timing.best.offset;
      return;
    }
    if (this.status === "lobby" && this.timed && this.mine && this.theirs) this.scheduledStart(msg);
    if (msg.type === "pause") {
      this.pause(false);
      this.pausedBy = this.host ? "p2" : "p1";
      return;
    }
    if (msg.type === "leave") return this.fail("Your friend left.", "left");
    if (this.status === "playing") this.match?.receive(msg, motion);
    if (msg.type === "ready" && this.status === "lobby") {
      this.theirs = true;
      if (this.party && this.paused && !this.mine) return this.ready();
      this.checkReady();
    }
  }
  private scheduledStart(msg: Frame) {
    if (msg.type === "start" && !this.host && this.timing.synced) {
      const local = msg.at - this.timing.best.offset;
      if (local > performance.now() + 50 && local < performance.now() + 4000) {
        this.peer.send({ type: "ackStart", generation: this.generation });
        this.scheduled = local;
      }
    } else if (msg.type === "ackStart" && this.host && this.scheduled > performance.now() + 40) {
      this.peer.send({ type: "resume", generation: this.generation });
      this.startAtDeadline();
    } else if (msg.type === "resume" && !this.host && this.scheduled) this.startAtDeadline();
  }
  browse() {
    if (!this.host) return this.peer.send({ type: "finishMatch", generation: this.generation });
    this.select(null);
  }
  select(game: Game | null) {
    selectGame(this, game);
  }
  authorize?: () => boolean;
  finished?: (winner: "p1" | "p2" | "draw") => void;
  ready() {
    if (!this.game || this.mine || this.status !== "lobby" || this.authorize?.() === false) return;
    if (this.result) this.metrics?.rematch();
    this.mine = true;
    this.peer.send({ type: "ready", generation: this.generation });
    this.checkReady();
  }
  private startAtDeadline() {
    const at = this.scheduled;
    this.acknowledged = true;
    window.setTimeout(
      () => {
        if (this.scheduled !== at || this.status !== "lobby") return;
        const early = this.firstState;
        this.cancelStart();
        this.checkReady(true);
        if (early) this.match?.receive(early, false);
      },
      Math.max(0, at - performance.now()),
    );
  }
  private checkReady(synced = false) {
    if (!this.game || !this.mine || !this.theirs) return this.change();
    const slug = this.game;
    const mod = cachedGame(slug);
    if (!mod) {
      void preloadGame(slug).then((loaded) => {
        if (loaded && this.game === slug && this.status === "lobby") this.checkReady(synced);
      });
      return;
    }
    this.metrics?.bothReady();
    if (this.timed && !synced) {
      this.schedule();
      return this.change();
    }
    if (!this.paused) {
      this.result = "";
      this.metrics?.start();
    }
    this.status = "playing";
    const resuming = this.paused;
    this.pausedBy = undefined;
    this.paused = false;
    if (resuming) this.generation++;
    if (resuming && this.match) this.match.resume(this.generation);
    else if (this.match) this.match.rematch(this.generation);
    else this.match = this.createMatch(slug, mod);
    this.restored = undefined;
    this.match.offset = this.host ? 0 : this.timing.best.offset;
    this.match.start();
    this.change();
  }
  createMatch(slug: Game, mod: NonNullable<ReturnType<typeof cachedGame>>) {
    return new Match(
      slug,
      this.session.seat,
      this.generation,
      (message, motion) => this.peer.send(message, motion),
      () => this.onMatchChange(),
      mod,
      this.restored,
    );
  }
  private onMatchChange() {
    const state = this.match?.state;
    if (state) this.metrics?.state(state);
    if (state?.phase === "match-end") {
      if (state.winner && this.finished) this.finished(state.winner);
      else if (state.winner && this.game) this.room.record(this.game, state.winner);
      this.result = formatResult(state);
      this.status = "lobby";
      this.mine = this.theirs = false;
      this.generation++;
      this.match?.stop();
    }
    this.change();
  }
  close() {
    this.metrics?.end();
    this.cancelStart();
    this.match?.stop();
    this.peer.send({ type: "leave", generation: this.generation });
    this.peer.close();
  }
}
