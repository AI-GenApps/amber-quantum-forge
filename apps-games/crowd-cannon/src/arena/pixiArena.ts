import { ARENA_HEIGHT, ARENA_WIDTH, CANNON_Y } from "@web-games/crowd-cannon-core";
import { Application, Container, Graphics } from "pixi.js";
import { PALETTE } from "../brand";
import { fitArena } from "./layout";

export interface ArenaHandle {
  readonly canvas: HTMLCanvasElement;
  destroy(): void;
}

/** Mounts the arena into `host`. The real implementation is Pixi; tests inject a stub. */
export type MountArena = (host: HTMLElement) => Promise<ArenaHandle>;

const hex = (css: string): number => Number.parseInt(css.slice(1), 16);

/** An empty arena: backdrop, cannon line and a marker where the cannon will stand. */
const drawEmptyArena = (world: Container): void => {
  const floor = new Graphics()
    .roundRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT, 28)
    .fill({ color: hex(PALETTE.nightRaised) })
    .stroke({ color: hex(PALETTE.murk), width: 6, alpha: 0.6 });
  const line = new Graphics()
    .moveTo(40, CANNON_Y)
    .lineTo(ARENA_WIDTH - 40, CANNON_Y)
    .stroke({ color: hex(PALETTE.warm), width: 4, alpha: 0.35 });
  const cannon = new Graphics()
    .poly([
      ARENA_WIDTH / 2 - 44,
      CANNON_Y + 70,
      ARENA_WIDTH / 2,
      CANNON_Y - 20,
      ARENA_WIDTH / 2 + 44,
      CANNON_Y + 70,
    ])
    .fill({ color: hex(PALETTE.warm) });
  world.addChild(floor, line, cannon);
};

export const mountPixiArena: MountArena = async (host) => {
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: hex(PALETTE.night),
    antialias: true,
    autoDensity: true,
    resolution: Math.min(globalThis.devicePixelRatio || 1, 2),
    preference: "webgl",
  });
  host.appendChild(app.canvas);
  const world = new Container();
  app.stage.addChild(world);
  drawEmptyArena(world);
  const layout = (): void => {
    const { scale, offsetX, offsetY } = fitArena(app.screen.width, app.screen.height);
    world.scale.set(scale);
    world.position.set(offsetX, offsetY);
  };
  layout();
  app.renderer.on("resize", layout);
  return {
    canvas: app.canvas,
    destroy: () => app.destroy({ removeView: true }, { children: true }),
  };
};
