import { Application } from "pixi.js";
import { loadArenaArt } from "./art";

/**
 * Loads everything the arena fetches lazily (Pixi's renderer chunks, the atlas and the backdrops)
 * with a throwaway 1x1 renderer, so the first battle starts at once and a player who loses the
 * network after the page opened can still fight. Best effort: any failure is ignored and the
 * real mount simply loads what it needs.
 */
export const warmArena = async (): Promise<void> => {
  let app: Application | null = null;
  try {
    app = new Application();
    await app.init({
      width: 1,
      height: 1,
      preference: "webgl",
      autoStart: false,
      antialias: false,
    });
    app.ticker.stop();
    const art = await loadArenaArt(app.renderer);
    art.destroy();
  } catch {
    // No WebGL here, or the network is already gone: the arena shows its own message later.
  } finally {
    app?.destroy({ removeView: true }, { children: true });
  }
};
