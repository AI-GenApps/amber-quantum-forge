import { type Frame, type Game, type Session, version } from "@repo/duo-protocol";
import { enabled } from "./flags";
import { Match } from "./match";
import { Peer } from "./peer";
export class Lobby {
  peer: Peer;
  match: Match | null = null;
  result = "";
  paused = false;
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
  game: Game;
  generation = 0;
  mine = false;
  theirs = false;
  status: "invite" | "pairing" | "lobby" | "playing" | "error" = "invite";
  error = "";
  deadline = Date.now() + 120000;
  get host() {
    return this.session.seat === "p1";
  }
  constructor(
    readonly session: Session,
    readonly change: () => void,
  ) {
    this.game = session.game;
    this.peer = new Peer(session, {
      open: () =>
        this.peer.send({
          type: "hello",
          version,
          generation: this.generation,
          games: session.games.filter((g) => enabled(g)),
        }),
      receive: (msg, motion) => this.receive(msg, motion),
      interrupted: () => this.pairing(),
      pairing: () => this.pairing(),
      fail: (reason) => this.fail(reason),
    });
    if (!this.host) this.pairing();
    void this.peer.listen();
  }
  private pairing() {
    this.pause(false);
    if (this.status === "error") return;
    this.status = "pairing";
    if (!this.paused) this.deadline = Date.now() + 30000;
    this.change();
  }
  fail(reason: string) {
    this.match?.stop();
    this.error = reason;
    this.status = "error";
    this.peer.close();
    this.change();
  }
  tick() {
    if (this.status === "error") return;
    if (Date.now() > this.expires || (this.paused && Date.now() > this.deadline))
      return this.fail("Session ended without a winner.");
    if (this.status === "lobby" || this.status === "playing") {
      const now = performance.now();
      if (now - this.lastSeen > 5000) {
        this.peer.restart();
        return;
      }
      this.peer.send({ type: "ping", generation: this.generation, at: now, remote: 0 });
    }
    if ((this.status === "invite" || this.status === "pairing") && Date.now() > this.deadline)
      this.fail("Connection timed out. Ask for a new code.");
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
    if (msg.type === "hello") {
      if (this.status !== "pairing" || msg.generation !== this.generation)
        return this.fail("Session changed. Start another game.");
      this.games = this.session.games.filter((g) => enabled(g) && msg.games.includes(g));
      if (!this.games.includes(this.game))
        return this.fail("No compatible game. Update both devices.");
      this.status = "lobby";
      this.mine = this.theirs = false;
      this.change();
      return;
    }
    if (
      msg.type === "select" &&
      !this.host &&
      this.status === "lobby" &&
      this.games.includes(msg.game) &&
      msg.generation === this.generation + 1
    ) {
      this.select(msg.game);
      return;
    }
    if (msg.generation !== this.generation) return;
    if (msg.type === "pause") return this.pause(false);
    if (msg.type === "leave") return this.fail("Your friend left.");
    if (this.status === "playing") this.match?.receive(msg, motion);
    if (msg.type === "ready" && this.status === "lobby") {
      this.theirs = true;
      this.checkReady();
    }
  }
  select(game: Game) {
    if (this.paused || this.status !== "lobby" || !this.games.includes(game)) return;
    this.generation++;
    this.game = game;
    this.result = "";
    this.match = null;
    this.mine = this.theirs = false;
    if (this.host) this.peer.send({ type: "select", game, generation: this.generation });
    this.change();
  }
  ready() {
    if (this.mine || this.status !== "lobby") return;
    this.mine = true;
    this.peer.send({ type: "ready", generation: this.generation });
    this.checkReady();
  }
  private checkReady() {
    if (this.mine && this.theirs) {
      this.status = "playing";
      if (this.paused && this.match) {
        this.paused = false;
        this.match.generation = ++this.generation;
      } else if (this.match) this.match.rematch(this.generation);
      else
        this.match = new Match(
          this.game,
          this.session.seat,
          this.generation,
          this.peer.send,
          () => {
            const state = this.match?.state;
            if (state?.phase === "match-end") {
              this.result =
                (state.winner === "draw"
                  ? "Draw"
                  : state.winner === "p1"
                    ? "Red wins"
                    : "Blue wins") +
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
        );
      this.match.start();
    }
    this.change();
  }
  close() {
    this.match?.stop();
    this.peer.send({ type: "leave", generation: this.generation });
    this.peer.close();
  }
}
