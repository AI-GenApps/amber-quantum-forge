import { type Frame, type Game, type Session, version } from "@repo/duo-protocol";
import type { Failure } from "@repo/duo-protocol/metrics";
import { seatName } from "../shell/seats";
import { enabled } from "./flags";
import { handshake } from "./handshake";
import { Match, type SavedMatch } from "./match";
import type { Metrics } from "./metrics";
import { type Listener, Peer } from "./peer";
import { Room, type saveLobby } from "./room";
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
  timing = new Timing();
  private scheduled = 0;
  private acknowledged = false;
  private cancelStart() {
    this.scheduled = 0;
    this.acknowledged = false;
  }
  private schedule() {
    if (!this.host || this.scheduled || !this.timing.synced) return;
    if (this.timing.best.rtt > 180)
      return this.fail("Connection too slow for reaction play.", "latency");
    this.scheduled = performance.now() + 750;
    this.peer.send({ type: "start", generation: this.generation, at: this.scheduled });
  }
  private lastSeen = performance.now();
  private expires = Date.now() + 7200000;
  pause(notify = true) {
    if (this.status !== "playing" || !this.match) return;
    this.paused = true;
    this.match.suspend();
    this.mine = this.theirs = false;
    this.status = "lobby";
    this.deadline = Date.now() + 30000;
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
  deadline = Date.now() + 120000;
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
  ) {
    this.game = saved ? saved.game : session.game;
    if (saved && this.host) {
      this.generation = saved.generation;
      this.room.standings = saved.standings;
      this.restored = saved.match;
      this.paused = !!saved.match;
    }
    const listener: Listener = {
      open: () =>
        this.peer.send({
          type: "hello",
          version,
          profile: this.room.me,
          room: this.host
            ? { game: this.game, paused: this.paused, standings: this.room.standings }
            : undefined,
          generation: this.generation,
          games: session.games.filter((g) => enabled(g)),
        }),
      receive: (msg, motion) => this.receive(msg, motion),
      interrupted: () => this.pairing(),
      pairing: () => this.pairing(),
      fail: (reason, category) => this.fail(reason, category),
    };
    this.listener = listener;
    this.peer = transport
      ? transport(listener)
      : new Peer(session, listener, undefined, metrics, saved?.epoch);
    if (transport || !this.host || saved?.epoch) this.pairing();
    void this.peer.listen();
  }
  private retryAt = 0;
  private pairing() {
    this.metrics?.pairing();
    this.cancelStart();
    this.pause(false);
    if (this.status === "error") return;
    this.retryAt = Date.now() + 8000;
    if (this.status === "pairing") return;
    this.status = "pairing";
    this.deadline = Date.now() + 30000;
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
    if (Date.now() > this.expires) return this.fail("Session ended without a winner.", "timeout");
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
    if (
      this.status === "pairing" &&
      this.host &&
      this.peer instanceof Peer &&
      Date.now() >= this.retryAt &&
      Date.now() < this.deadline
    ) {
      this.retryAt = Date.now() + 8000;
      this.peer.restart();
    }
    if ((this.status === "invite" || this.status === "pairing") && Date.now() > this.deadline)
      this.fail(
        this.room.friend
          ? "Your friend disconnected."
          : "Connection timed out. Ask for a new code.",
        "timeout",
      );
  }
  private receive(msg: Frame, motion: boolean) {
    if (this.status === "error") return;
    this.lastSeen = performance.now();
    if (msg.type === "ping") {
      this.peer.send({
        type: "pong",
        generation: this.generation,
        at: msg.at,
        remote: this.lastSeen,
      });
      return;
    }
    if (handshake(this, msg)) return;
    if (msg.generation !== this.generation) return;
    if (msg.type === "pong") {
      this.metrics?.latency(this.lastSeen - msg.at);
      this.timing.record(msg.at, msg.remote, this.lastSeen);
      if (this.status === "lobby" && this.mine && this.theirs && this.game === "palm-slap")
        this.schedule();
      if (this.match && !this.host) this.match.offset = this.timing.best.offset;
      return;
    }
    if (this.status === "lobby" && this.game === "palm-slap" && this.mine && this.theirs) {
      if (msg.type === "start" && !this.host && this.timing.synced) {
        const local = msg.at - this.timing.best.offset;
        if (local > performance.now() + 50 && local < performance.now() + 2000) {
          this.peer.send({ type: "ackStart", generation: this.generation });
          this.scheduled = local;
        }
      }
      if (msg.type === "ackStart" && this.host && this.scheduled > performance.now() + 40) {
        this.peer.send({ type: "resume", generation: this.generation });
        this.startAtDeadline();
      }
      if (msg.type === "resume" && !this.host && this.scheduled) this.startAtDeadline();
    }
    if (msg.type === "pause") return this.pause(false);
    if (msg.type === "leave") return this.fail("Your friend left.", "left");
    if (this.status === "playing") this.match?.receive(msg, motion);
    if (msg.type === "ready" && this.status === "lobby") {
      this.theirs = true;
      this.checkReady();
    }
  }
  browse() {
    if (!this.host) {
      this.peer.send({ type: "finishMatch", generation: this.generation });
      return;
    }
    this.select(null);
  }
  select(game: Game | null) {
    if (
      (this.status !== "lobby" && this.status !== "playing") ||
      (game && !this.games.includes(game))
    )
      return;
    this.match?.stop();
    this.paused = false;
    this.status = "lobby";
    this.room.suggested = undefined;
    this.metrics?.abandon();
    this.generation++;
    this.cancelStart();
    if (game) this.metrics?.switch(game);
    this.game = game;
    this.result = "";
    this.match = null;
    this.restored = undefined;
    this.mine = this.theirs = false;
    if (this.host) this.peer.send({ type: "select", game, generation: this.generation });
    this.change();
  }
  ready() {
    if (!this.game || this.mine || this.status !== "lobby") return;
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
        this.cancelStart();
        this.checkReady(true);
      },
      Math.max(0, at - performance.now()),
    );
  }
  private checkReady(synced = false) {
    if (this.game && this.mine && this.theirs) {
      this.metrics?.bothReady();
      if (this.game === "palm-slap" && !synced) {
        this.schedule();
        this.change();
        return;
      }
      if (!this.paused) {
        this.result = "";
        this.metrics?.start();
      }
      this.status = "playing";
      const resuming = this.paused;
      this.paused = false;
      if (resuming) this.generation++;
      if (resuming && this.match) this.match.resume(this.generation);
      else if (this.match) this.match.rematch(this.generation);
      else
        this.match = new Match(
          this.game,
          this.session.seat,
          this.generation,
          (message, motion) => this.peer.send(message, motion),
          () => {
            const state = this.match?.state;
            if (state) this.metrics?.state(state);
            if (state?.phase === "match-end") {
              if (state.winner && this.game) this.room.record(this.game, state.winner);
              this.result =
                (state.winner === "draw"
                  ? "Draw"
                  : state.winner === "p1"
                    ? seatName("p1") + " wins"
                    : seatName("p2") + " wins") +
                " · " +
                state.scores.p1 +
                "–" +
                state.scores.p2;
              this.status = "lobby";
              this.mine = this.theirs = false;
              this.generation++;
              this.match?.stop();
            }
            this.change();
          },
          this.restored,
        );
      this.restored = undefined;
      this.match.offset = this.host ? 0 : this.timing.best.offset;
      this.match.start();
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
