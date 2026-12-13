import type { SplitTimeControl, TimeControl } from "@web-games/chess-core";
import type { PassRouteOptions } from "../../src/app/routes";
import type { ChessSave } from "../../src/save/types";
import { createTestEnv, type Mounted, mountApp, type TestEnv } from "../helpers/env";

export interface Opened {
  readonly test: TestEnv;
  readonly mounted: Mounted;
  readonly root: HTMLElement;
}

export interface OpenOptions {
  readonly pass?: PassRouteOptions;
  readonly time?: TimeControl | null;
  readonly save?: (base: ChessSave) => ChessSave;
  readonly perSideClock?: SplitTimeControl;
}

/** Opens a Pass and Play game the way the setup screen would, without going through it. */
export const openPass = async (options: OpenOptions = {}): Promise<Opened> => {
  const test = await createTestEnv({
    ...(options.save === undefined ? {} : { save: options.save }),
    route: {
      name: "game",
      params: {
        mode: "pass",
        opponent: null,
        side: "white",
        resume: false,
        time: options.time ?? null,
        pass: {
          ...(options.pass ?? {}),
          ...(options.perSideClock === undefined ? {} : { perSideClock: options.perSideClock }),
        },
      },
    },
  });
  const mounted = await mountApp(test.env);
  return { test, mounted, root: mounted.container };
};

export const bannerText = (root: ParentNode): string =>
  root.querySelector(".ch-banner-text")?.textContent?.trim() ?? "";

export const panelName = (root: ParentNode, side: "white" | "black"): string =>
  root.querySelector(`[data-panel][data-side="${side}"] .ch-panel-name`)?.textContent?.trim() ?? "";

/** Closes the open game and mounts the saved one again, as the app does after a restart. */
export const reopenSaved = async (opened: Opened): Promise<Opened> => {
  const saved = opened.test.env.services.state.save.get();
  opened.mounted.unmount();
  document.body.replaceChildren();
  const test = await createTestEnv({
    save: () => saved,
    route: { name: "game", params: { mode: "pass", opponent: null, side: "white", resume: true } },
  });
  const mounted = await mountApp(test.env);
  return { test, mounted, root: mounted.container };
};
