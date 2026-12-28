import {
  accepts,
  action,
  type Frame,
  type Game,
  type Seat,
  type Send,
  type Snapshot,
  views,
} from "@repo/duo-protocol";
import { createRngFromState } from "@web-games/kit";
import { createMatchRunner, type MatchRunner } from "@web-games/two-player-core";
import type { HockeyView } from "@web-games/two-player-core/games/73-air-hockey";
import type { GameModule } from "../catalog";
import { game as superGrid } from "../games/9-super-tic-tac-toe";
import { game as grid } from "../games/33-tic-tac-toe";
import { game as palm } from "../games/34-palm-slap";
import { game as nim } from "../games/55-bubble-nim";
import { game as mancala } from "../games/58-mancala";
import { game as hockey } from "../games/73-air-hockey";
import { game as dots } from "../games/84-dots-and-boxes";
import { game as reversi } from "../games/90-reversi";
import { game as four } from "../games/103-four-in-a-row";
import { makeGameRng, newMatchSeed } from "../loop";
import { interpolate, PaddleStream } from "./motion";
import { TapQueue } from "./timing";

const modules: Record<Game, GameModule> = {
  "tic-tac-toe": grid,
  "super-tic-tac-toe": superGrid,
  mancala,
  "dots-and-boxes": dots,
  "bubble-nim": nim,
  "four-in-a-row": four,
  reversi,
  "palm-slap": palm,
  "air-hockey": hockey,
};
type Input = Extract<Frame, { type: "input" }>;
export type SavedMatch = NonNullable<ReturnType<Match["save"]>>;
export class Match {
  private seed = newMatchSeed();
  save() {
    if (this.runner) return { seed: this.seed, checkpoint: this.runner.checkpoint() };
  }
  readonly game: GameModule;
  private runner?: MatchRunner<unknown, unknown, unknown>;
  state: Snapshot | null = null;
  private taps = new TapQueue();
  offset = 0;
  private paddle = new PaddleStream();
  private blend: { a: HockeyView; b: HockeyView; at: number } | null = null;
  private drawGuest = (now: number) => {
    const sample = this.paddle.sample(now);
    if (sample) this.transmit(sample);
    if (this.blend && this.state) {
      const { a, b, at } = this.blend;
      this.state = { ...this.state, view: interpolate(a, b, now - at) };
      if (now - at >= 50) this.blend = null;
      this.change();
    }
    this.raf = requestAnimationFrame(this.drawGuest);
  };
  private revision = 0;
  private outgoing = 0;
  private incoming = 0;
  private pending = 0;
  private previous = 0;
  private carry = 0;
  private raf = 0;
  constructor(
    readonly slug: Game,
    readonly seat: Seat,
    public generation: number,
    private send: Send,
    private change: () => void,
    saved?: SavedMatch,
  ) {
    this.game = modules[slug];
    if (seat === "p1") {
      this.seed = saved?.seed ?? this.seed;
      this.runner = createMatchRunner({
        core: this.game.core,
        mode: "friend",
        seed: this.seed,
        makeRng: makeGameRng,
      });
      if (saved) {
        this.runner.restore(saved.checkpoint, createRngFromState);
        this.runner.resume();
      } else this.runner.begin();
    }
  }
  suspend() {
    this.stop();
    this.taps.clear();
    if (this.slug === "air-hockey") {
      this.runner?.submit("p1", { type: "release" });
      this.runner?.submit("p2", { type: "release" });
    }
    this.pending = 0;
    this.carry = 0;
  }
  resume(generation: number) {
    this.generation = generation;
    this.incoming = this.outgoing = this.pending = 0;
  }
  rematch(generation: number) {
    this.generation = generation;
    this.state = null;
    this.pending = this.carry = this.revision = 0;
    this.runner?.rematch();
  }
  start() {
    if (this.slug === "air-hockey" && !this.runner)
      this.raf = requestAnimationFrame(this.drawGuest);
    if (!this.runner) return;
    this.publish();
    this.previous = performance.now();
    this.raf = requestAnimationFrame(this.animate);
  }
  private animate = (now: number) => {
    if (!this.runner) return;
    if (this.paddle.expired(now)) this.runner.submit("p2", { type: "release" });
    this.carry += Math.min(100, Math.max(0, now - this.previous));
    this.previous = now;
    while (this.carry >= 1000 / 60) {
      this.carry -= 1000 / 60;
      const before = this.runner.state().match;
      const runner = this.runner;
      this.taps.flush(now - this.carry, (seat) => runner.submit(seat, { type: "tap" }));
      this.runner.tick();
      const { match, tick } = this.runner.state();
      if (
        match.phase !== before.phase ||
        Math.ceil(match.countdown / 60) !== Math.ceil(before.countdown / 60)
      )
        this.publish();
      else if (this.game.core.kind === "realtime" && match.phase === "playing" && tick % 3 === 0)
        this.publish(tick % 60 !== 0);
    }
    if (this.runner.state().match.phase !== "match-end")
      this.raf = requestAnimationFrame(this.animate);
  };
  stop() {
    this.paddle.clear();
    this.blend = null;
    cancelAnimationFrame(this.raf);
  }
  private project(seat: Seat): Snapshot {
    const runner = this.runner;
    if (!runner) throw new Error("Only the host projects a view");
    const { match, tick } = runner.state();
    const { phase, round, countdown, scores, winner } = match;
    return {
      phase,
      round,
      countdown,
      scores: { ...scores },
      winner,
      tick,
      revision: this.revision,
      view: views[this.slug].parse(runner.view(seat)),
    };
  }
  private publish(motion = false) {
    this.state = this.project("p1");
    this.send(
      {
        type: "state",
        generation: this.generation,
        state: this.project("p2"),
        seq: ++this.outgoing,
      },
      motion,
    );
    this.change();
  }
  private apply(seat: Seat, msg: Input) {
    if (
      !this.runner ||
      !this.state ||
      msg.round !== this.state.round ||
      !accepts(this.slug, msg.action)
    )
      return false;
    if (this.game.core.kind === "turn" && msg.revision !== this.revision) return false;
    if (this.slug === "palm-slap") {
      const view = views["palm-slap"].parse(this.runner.view(seat));
      if (!view.canAct) return false;
      return this.taps.enqueue(seat, msg.at, performance.now());
    }
    if (!this.runner.submit(seat, msg.action)) return false;
    this.revision++;
    if (this.game.core.kind === "turn") this.publish();
    return true;
  }
  submit = (value: unknown) => {
    const parsed = action.safeParse(value);
    if (
      !parsed.success ||
      !this.state ||
      this.state.phase !== "playing" ||
      this.pending ||
      !accepts(this.slug, parsed.data)
    )
      return false;
    if (!this.runner && this.slug === "air-hockey" && "type" in parsed.data) {
      if (parsed.data.type === "move") {
        this.paddle.hold(parsed.data);
        return true;
      }
      this.paddle.clear();
    }
    return this.transmit(parsed.data);
  };
  private transmit(value: Input["action"]) {
    if (this.state?.phase !== "playing") return false;
    const msg: Input = {
      type: "input",
      action: value,
      round: this.state.round,
      revision: this.state.revision,
      seq: ++this.outgoing,
      generation: this.generation,
      at: performance.now() + this.offset,
    };
    if (this.runner) return this.apply("p1", msg);
    if (this.game.core.kind === "turn") this.pending = msg.seq;
    this.send(msg, "type" in msg.action && msg.action.type === "move");
    return true;
  }
  receive(msg: Frame, motion: boolean) {
    if (msg.generation !== this.generation) return;
    if (msg.type === "ack" && !this.runner && msg.seq === this.pending) this.pending = 0;
    if (msg.type === "input" && this.runner && msg.seq > this.incoming) {
      const move = "type" in msg.action && msg.action.type === "move";
      if (move !== motion) return;
      this.incoming = msg.seq;
      const ok = this.apply("p2", msg);
      if (ok && this.slug === "air-hockey") this.paddle.received(performance.now(), move);
      if (!move) this.send({ type: "ack", ok, seq: msg.seq, generation: this.generation });
      if (!ok && this.game.core.kind === "turn") this.publish();
    }
    if (msg.type === "state" && !this.runner && msg.seq > this.incoming) {
      if (motion && (this.game.core.kind === "turn" || msg.state.phase !== "playing")) return;
      const view = views[this.slug].safeParse(msg.state.view);
      if (!view.success || view.data.you !== "p2" || this.state?.phase === "match-end") return;
      this.incoming = msg.seq;
      if (this.slug === "air-hockey") {
        const a = views["air-hockey"].safeParse(this.state?.view);
        const b = views["air-hockey"].parse(view.data);
        this.blend =
          a.success && this.state?.round === msg.state.round && msg.state.phase === "playing"
            ? { a: a.data, b, at: performance.now() }
            : null;
        if (msg.state.phase !== "playing") this.paddle.clear();
      }
      this.state = { ...msg.state, view: this.blend?.a ?? view.data };
      this.change();
    }
  }
}
