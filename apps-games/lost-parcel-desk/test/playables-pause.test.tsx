import { createPlayablesRuntime, type PlayablesApi } from "@web-games/kit";
import { afterEach, describe, expect, it } from "vitest";
import { mountApp, q, type Rig } from "./helpers";

let rig: Rig | null = null;
let dispose: (() => void) | null = null;

afterEach(() => {
  rig?.unmount();
  rig = null;
  dispose?.();
  dispose = null;
  document.body.replaceChildren();
});

describe("Lost Parcel Desk Playables pause state", () => {
  it("keeps a newly mounted route inert when navigation happens while paused", async () => {
    let pause: (() => void) | undefined;
    let resume: (() => void) | undefined;
    const api: PlayablesApi = {
      IN_PLAYABLES_ENV: true,
      game: {
        loadData: async () =>
          JSON.stringify({
            format: "web-games-playables",
            version: 1,
            gameId: "lost-parcel-desk",
            entries: {},
          }),
        saveData: async () => undefined,
        firstFrameReady: () => undefined,
        gameReady: () => undefined,
      },
      system: {
        isAudioEnabled: () => false,
        onAudioEnabledChange: () => () => undefined,
        onPause: (listener) => {
          pause = listener;
          return () => {
            pause = undefined;
          };
        },
        onResume: (listener) => {
          resume = listener;
          return () => {
            resume = undefined;
          };
        },
      },
    };
    const playables = createPlayablesRuntime({ gameId: "lost-parcel-desk", api });
    await playables.adapter.ready();
    playables.firstFrameReady();
    rig = await mountApp({ playables });
    await rig.flush();
    expect(q(rig.container, ".lp-app").inert).toBe(false);

    pause?.();
    await rig.flush();
    const oldRoot = q(rig.container, ".lp-app");
    expect(oldRoot.inert).toBe(true);

    rig.app.router.push("settings");
    await rig.flush();
    const newRoot = q(rig.container, ".lp-app");
    expect(newRoot).not.toBe(oldRoot);
    expect(newRoot.inert).toBe(true);

    resume?.();
    await rig.flush();
    expect(newRoot.inert).toBe(false);
    dispose = playables.dispose;
  });
});
