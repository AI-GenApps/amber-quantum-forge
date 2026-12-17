import { createInertPortal } from "./inert";
import type { Portal } from "./types";

/**
 * itch.io has no SDK: the ZIP is a plain HTML5 page that runs in an iframe. The portal object still
 * exists so the build is a portal build (no service worker, offline play, no outside links).
 */
export const createItchPortal = (): Portal => createInertPortal("itch");
