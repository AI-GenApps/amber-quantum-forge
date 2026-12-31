import {
  accepts,
  action,
  type Frame,
  type Game,
  isMotionAction,
  type Seat,
  type Send,
  type Snapshot,
  validateView,
  views,
} from "@repo/duo-protocol";
import { createRngFromState } from "@web-games/kit";
import { createMatchRunner, type MatchRunner } from "@web-games/two-player-core";
import type { HockeyView } from "@web-games/two-player-core/games/73-air-hockey";
import type { GameModule } from "../catalog";
import { makeGameRng, newMatchSeed } from "../loop";
import { pendingChoice, privateInputs } from "./choices";
import { releaseHeld } from "./held";
import { GuestMotion, interpolate, PaddleStream } from "./motion";
import { TapQueue } from "./timing";

type Input = Extract<Frame, { type: "input" }>;
export type SavedMatch = NonNullable<ReturnType<Match["save"]>>;

export class Match {
  private seed = newMatchSeed();
  private beforePick?:
    | {
        checkpoint: ReturnType<MatchRunner<unknown, unknown, unknown>["checkpoint"]>;
        phase: unknown;
      }
    | undefined;
  private phase() {
    const game = this.runner?.state().game;
    return game && typeof game === "object" && "phase" in game ? game.phase : null;
  }
  private waitingForChoice() {
    const state = this.runner?.state();
    return (
      state?.match.phase === "playing" &&
      pendingChoice(this.slug, state.game, this.beforePick?.phase)
    );
  }
  save() {
    if (this.beforePick && this.waitingForChoice())
      return { seed: this.seed, checkpoint: this.beforePick.checkpoint };
    this.beforePick = undefined;
    if (this.runner) return { seed: this.seed, checkpoint: this.runner.checkpoint() };
  }
  readonly game: GameModule;
  private runner?: MatchRunner<unknown, unknown, unknown>;
  state: Snapshot | null = null;
  private taps = new TapQueue();
  offset = 0;
  private motion = new GuestMotion();
  private paddle = new PaddleStream();
  private blend: { a: HockeyView; b: HockeyView; at: number } | null = null;
  private drawGuest = (now: number) => {
    this.motion.flush(now, (sample) => this.transmit(sample));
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
  private suspended = false;
  constructor(
    readonly slug: Game,
    readonly seat: Seat,
    public generation: number,
    private send: Send,
    private change: () => void,
    game: GameModule,
    saved?: SavedMatch,
  ) {
    this.game = game;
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
        this.clearControls();
      } else this.runner.begin();
    }
  }
  private clearControls() {
    if (this.runner?.state().match.phase !== "playing") return;
    releaseHeld(this.slug, this.runner, "p1");
    releaseHeld(this.slug, this.runner, "p2");
  }
  suspend() {
    this.suspended = true;
    this.stop();
    this.taps.clear();
    this.clearControls();
    this.pending = 0;
    this.carry = 0;
  }
  resume(generation: number) {
    this.generation = generation;
    this.revision = this.state?.revision ?? 0;
    this.incoming = this.outgoing = this.pending = 0;
  }
  rematch(generation: number) {
    this.resume(generation);
    if (this.runner) this.state = null;
    this.carry = this.revision = 0;
    this.beforePick = undefined;
    this.runner?.rematch();
  }
  start() {
    this.suspended = false;
    if (this.game.core.kind === "realtime" && !this.runner)
      this.raf = requestAnimationFrame(this.drawGuest);
    if (!this.runner) return;
    this.publish();
    this.previous = performance.now();
    this.raf = requestAnimationFrame(this.animate);
  }
  private animate = (now: number) => {
    if (!this.runner) return;
    if (this.paddle.expired(now) && this.slug !== "cash-grab")
      releaseHeld(this.slug, this.runner, "p2");
    this.carry += Math.min(100, Math.max(0, now - this.previous));
    this.previous = now;
    while (this.carry >= 1000 / 60) {
      this.carry -= 1000 / 60;
      const before = this.runner.state().match;
      const runner = this.runner;
      this.taps.flush(now - this.carry, (seat) => runner.submit(seat, { type: "tap" }));
      this.runner.tick();
      if (this.beforePick && !this.waitingForChoice()) this.beforePick = undefined;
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
    this.motion.clear();
    this.paddle.clear();
    this.blend = null;
    cancelAnimationFrame(this.raf);
  }
  secondView() {
    return this.runner?.view("p2");
  }
  private project(seat: Seat): Snapshot {
    const runner = this.runner;
    if (!runner) throw new Error("Only the host projects a view");
    const { match, tick } = runner.state();
    const { phase, round, countdown, scores, winner } = match;
    const parsed = validateView(this.slug, runner.view(seat), views);
    if (!parsed.success) throw new Error(`Invalid seat view for ${this.slug}`);
    const revision = this.revision;
    const view = parsed.data;
    return { phase, round, countdown, scores: { ...scores }, winner, tick, revision, view };
  }
  restoreResult(state: Snapshot) {
    const view = validateView(this.slug, state.view, views);
    if (view.success && state.phase === "match-end" && view.data.you === "p2")
      this.state = { ...state, view: view.data };
  }
  replay(generation: number) {
    if (!this.runner || !this.state) return;
    const state = this.project("p2");
    this.send({
      type: "state",
      generation,
      seq: ++this.outgoing,
      state: { ...state, tick: this.state.tick, revision: this.state.revision },
    });
  }
  private publish(motion = false) {
    this.state = this.project("p1");
    const state = this.project("p2");
    this.send({ type: "state", generation: this.generation, state, seq: ++this.outgoing }, motion);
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
    const pending =
      seat === "p2" && !this.beforePick && privateInputs.has(this.slug)
        ? { checkpoint: this.runner.checkpoint(), phase: this.phase() }
        : undefined;
    if (!this.runner.submit(seat, msg.action)) return false;
    if (pending) this.beforePick = pending;
    if (this.beforePick && !this.waitingForChoice()) this.beforePick = undefined;
    this.revision++;
    if (this.game.core.kind === "turn") this.publish();
    return true;
  }
  submit = (value: unknown) => {
    if (this.suspended) return false;
    const parsed = action.safeParse(value);
    if (
      !parsed.success ||
      !this.state ||
      this.state.phase !== "playing" ||
      this.pending ||
      !accepts(this.slug, parsed.data)
    )
      return false;
    if (!this.runner && this.game.core.kind === "realtime") {
      const moving = isMotionAction(parsed.data);
      this.motion.update(this.slug, parsed.data, moving);
      if (moving) return true;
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
    this.send(msg, isMotionAction(msg.action));
    return true;
  }
  receive(msg: Frame, motion: boolean) {
    if (this.suspended || msg.generation !== this.generation) return;
    if (msg.type === "ack" && !this.runner && msg.seq === this.pending) this.pending = 0;
    if (msg.type === "input" && this.runner && msg.seq > this.incoming) {
      const move = isMotionAction(msg.action);
      if (move !== motion) return;
      this.incoming = msg.seq;
      const ok = this.apply("p2", msg);
      if (ok && this.game.core.kind === "realtime") this.paddle.received(performance.now(), move);
      if (!move) this.send({ type: "ack", ok, seq: msg.seq, generation: this.generation });
      if (!ok && this.game.core.kind === "turn") this.publish();
    }
    if (msg.type === "state" && !this.runner && msg.seq > this.incoming) {
      if (motion && (this.game.core.kind === "turn" || msg.state.phase !== "playing")) return;
      const view = validateView(this.slug, msg.state.view, views);
      if (
        !view.success ||
        view.data.you !== "p2" ||
        (this.incoming > 0 && this.state?.phase === "match-end")
      )
        return;
      this.incoming = msg.seq;
      if (this.slug === "air-hockey") {
        const a = views["air-hockey"].safeParse(this.state?.view);
        const b = views["air-hockey"].parse(view.data);
        this.blend =
          a.success && this.state?.round === msg.state.round && msg.state.phase === "playing"
            ? { a: a.data, b, at: performance.now() }
            : null;
      }
      if (msg.state.phase !== "playing") this.motion.clear();
      this.state = { ...msg.state, view: this.blend?.a ?? view.data };
      this.change();
    }
  }
}
