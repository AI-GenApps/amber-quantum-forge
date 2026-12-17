import { createLifecycle } from "@web-games/kit";
import type { Portal, PortalId } from "./types";

/**
 * A portal with no SDK to talk to: itch.io has none, and the other portals fall back to this when
 * their SDK script did not load. The page lifecycle and the device storage stay in charge, and every
 * portal call does nothing, so the game plays exactly as a plain web page would.
 */
export const createInertPortal = (id: PortalId): Portal => {
  const lifecycle = createLifecycle();
  return {
    id,
    lifecycle,
    storage: null,
    init: async () => undefined,
    loading: () => undefined,
    ready: () => undefined,
    battle: () => undefined,
    attachAudio: () => () => undefined,
    dispose: () => lifecycle.dispose(),
  };
};
