import { type Frame, type Game, type Session, version } from "@repo/duo-protocol";
import { enabled } from "./flags";
import { Peer } from "./peer";
export class Lobby {
  peer: Peer;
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
      receive: (msg) => this.receive(msg),
      interrupted: () => this.pairing(),
      pairing: () => this.pairing(),
      fail: (reason) => this.fail(reason),
    });
    if (!this.host) this.pairing();
    void this.peer.listen();
  }
  private pairing() {
    this.status = "pairing";
    this.deadline = Date.now() + 30000;
    this.change();
  }
  fail(reason: string) {
    this.error = reason;
    this.status = "error";
    this.peer.close();
    this.change();
  }
  tick() {
    if ((this.status === "invite" || this.status === "pairing") && Date.now() > this.deadline)
      this.fail("Connection timed out. Ask for a new code.");
  }
  private receive(msg: Frame) {
    if (this.status === "error") return;
    if (msg.type === "hello") {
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
    if (msg.type === "leave") return this.fail("Your friend left.");
    if (msg.type === "ready" && this.status === "lobby") {
      this.theirs = true;
      this.checkReady();
    }
  }
  select(game: Game) {
    if (this.status !== "lobby" || !this.games.includes(game)) return;
    this.generation++;
    this.game = game;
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
    if (this.mine && this.theirs) this.status = "playing";
    this.change();
  }
  close() {
    this.peer.send({ type: "leave", generation: this.generation });
    this.peer.close();
  }
}
