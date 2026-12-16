import type { OnlineConfig } from "@web-games/arcade-online";
import { createCrazyGamesPortal } from "./crazygames";
import { createItchPortal } from "./itch";
import { createPlaygamaPortal } from "./playgama";
import type { Portal } from "./types";
import { createYouTubePortal } from "./youtube";

export type { BattleInfo, BattlePhase, Portal } from "./types";

/**
 * The portal this build was made for, or null in the default build (the Cloudflare site and the native
 * apps). Which adapter exists is decided when the build is made, so a portal's ZIP holds only its own SDK code.
 */
export const createPortal = (): Portal | null => {
  switch (import.meta.env.PORTAL) {
    case "playgama":
      return createPlaygamaPortal();
    case "crazygames":
      return createCrazyGamesPortal();
    case "youtube":
      return createYouTubePortal();
    case "itch":
      return createItchPortal();
    default:
      return null;
  }
};

/** Portal builds are offline: no backend, no sign-in, whatever the environment says. */
export const OFFLINE_CONFIG: OnlineConfig = { apiBase: "", firebase: null, fakeAuth: false };

/** The `fetch` of a portal build: nothing of ours is called from inside a portal. */
export const offlineFetch = (): Promise<Response> =>
  Promise.reject(new Error("Network calls are off in portal builds"));
