import { Application } from "pixi.js";
import { PALETTE } from "../brand";
import { loadArenaArt } from "./art";
import { makeEffectTextures } from "./effects";
import { ArenaScene } from "./scene";
import type { ArenaConfig, MountArena } from "./types";

const hex = (css: string): number => Number.parseInt(css.slice(1), 16);

/** Resolution steps the renderer may fall back to when frames run long (fill-rate bound devices). */
const RESOLUTION_STEPS = [2, 1.5, 1.25, 1] as const;
/** Average frame time over a window that triggers a step down, ms. */
const SLOW_FRAME_MS = 22;
const WINDOW_FRAMES = 60;
/** A frame this long is a pause or a tab switch, not a measurement. */
const IGNORE_FRAME_MS = 100;

/**
 * Watches frame times and says when to lower the render resolution one step. Unit tested.
 * It never raises the resolution again within a battle (that would make the picture flicker).
 */
export class ResolutionGovernor {
  private sum = 0;
  private count = 0;
  private step: number;

  constructor(private readonly start: number) {
    const first = RESOLUTION_STEPS.findIndex((r) => r <= start);
    this.step = first === -1 ? RESOLUTION_STEPS.length - 1 : first;
  }

  get resolution(): number {
    return Math.min(this.start, RESOLUTION_STEPS[this.step] ?? 1);
  }

  /** Feeds one frame; returns the new resolution when it changed, else null. */
  frame(ms: number): number | null {
    if (ms <= 0 || ms >= IGNORE_FRAME_MS) return null;
    this.sum += ms;
    this.count += 1;
    if (this.count < WINDOW_FRAMES) return null;
    const average = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (average <= SLOW_FRAME_MS || this.step >= RESOLUTION_STEPS.length - 1) return null;
    this.step += 1;
    return this.resolution;
  }
}

/**
 * Mounts the Pixi arena into `host`. Pixi's own ticker is stopped: the caller drives `draw` from
 * its frame loop (simulate, then render), so the picture never runs ahead of the state.
 */
export const mountPixiArena: MountArena = async (host: HTMLElement, config: ArenaConfig) => {
  const app = new Application();
  const start = Math.min(globalThis.devicePixelRatio || 1, 2);
  const governor = new ResolutionGovernor(start);
  await app.init({
    resizeTo: host,
    background: hex(PALETTE.night),
    antialias: false,
    autoDensity: true,
    resolution: start,
    preference: "webgl",
    autoStart: false,
  });
  app.ticker.stop();
  host.appendChild(app.canvas);
  const art = await loadArenaArt(app.renderer);
  const textures = makeEffectTextures(app.renderer);
  const scene = new ArenaScene(art, textures, config);
  app.stage.addChild(scene.world, scene.overlay);
  const refit = (): void => scene.resize(app.screen.width, app.screen.height);
  refit();
  app.renderer.on("resize", refit);
  return {
    canvas: app.canvas,
    configure: (patch) => scene.configure(patch),
    begin: (battle) => {
      refit();
      scene.begin(battle);
    },
    events: (events, battle) => scene.events(events, battle),
    draw: (frame) => {
      scene.draw(frame);
      app.renderer.render(app.stage);
      const lower = governor.frame(frame.dtMs);
      if (lower !== null) app.renderer.resolution = lower;
    },
    stats: () => scene.stats(),
    destroy: () => {
      art.destroy();
      app.destroy({ removeView: true }, { children: true });
    },
  };
};
