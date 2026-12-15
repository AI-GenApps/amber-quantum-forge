import {
  type Battle,
  type BotKind,
  createBot,
  type Input,
  PLAYING,
} from "@web-games/crowd-cannon-core";
import type { HumanInput } from "../game/input";
import type { BattleRunner } from "../game/runner";
import type { PerfMeter, PerfReport } from "./perf";

/** A small read-out of the running battle, for tests. */
export interface BattleSummary {
  readonly tick: number;
  readonly status: "playing" | "won" | "lost";
  readonly towerHp: number;
  readonly towerMax: number;
  readonly integrity: number;
  readonly charge: number;
  readonly glims: number;
  readonly enemies: number;
  readonly cannonX: number;
  readonly stars: number;
  readonly level: number;
}

/** What a battle screen registers while it is mounted. */
export interface HookControls {
  readonly runner: BattleRunner;
  readonly input: HumanInput;
  readonly perf: PerfMeter;
}

const statusOf = (b: Battle): BattleSummary["status"] =>
  b.status === PLAYING ? "playing" : b.status === 1 ? "won" : "lost";

/**
 * The test hook: tests and the dev stress check read the running battle and drive it
 * deterministically through the same input path a player uses (`window.__cc`, dev builds only). In
 * production (`import.meta.env.DEV` is false) it is never created, so a production page cannot be
 * driven by script.
 */
export class TestHook {
  private controls: HookControls | null = null;
  screen = "boot";
  /** True once the arena's lazy chunks and art were fetched (tests wait for it before going offline). */
  warmed = false;

  attach(controls: HookControls): void {
    this.controls = controls;
  }

  detach(controls: HookControls): void {
    if (this.controls === controls) this.controls = null;
  }

  battle(): BattleSummary | null {
    const b = this.controls?.runner.battle;
    if (!b) return null;
    return {
      tick: b.tick,
      status: statusOf(b),
      towerHp: b.towerHp,
      towerMax: b.towerMax,
      integrity: b.integrity,
      charge: b.charge,
      glims: b.gx.length,
      enemies: b.ex.length,
      cannonX: b.cx / 256,
      stars: b.stars,
      level: b.level.id,
    };
  }

  /** Lets a scripted player (`sweep` or `idle`) play instead of the pointer; `human` hands control back. */
  bot(kind: BotKind | "human"): void {
    const controls = this.controls;
    if (!controls) return;
    if (kind === "human") controls.runner.setReader(controls.input.read);
    else {
      const bot = createBot(kind);
      controls.runner.setReader((b): Input => bot(b));
    }
  }

  /** Runs `ticks` simulation ticks right now (the frame loop keeps drawing). */
  advance(ticks: number): void {
    this.controls?.runner.advance(ticks);
  }

  aim(aimX: number): void {
    this.controls?.input.setAim(aimX);
  }

  champion(): void {
    this.controls?.input.tapChampion();
  }

  swap(): void {
    this.controls?.input.tapSwap();
  }

  perf(): PerfReport | null {
    return this.controls?.perf.report() ?? null;
  }

  resetPerf(): void {
    this.controls?.perf.reset();
  }
}
