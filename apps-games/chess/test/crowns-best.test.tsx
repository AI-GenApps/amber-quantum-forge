import { afterEach, describe, expect, it } from "vitest";
import { PLATINUM_CROWN } from "../src/game/crowns";
import { tapMove } from "./helpers/board";
import { resumeButton } from "./helpers/clock";
import { click, createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";
import { clickSheetButton, clickTool } from "./helpers/play";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.head.querySelector("#ch-crown-styles")?.remove();
  document.body.replaceChildren();
});

const MATE_IN_ONE = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";
const block = () => document.querySelector<HTMLElement>("[data-result-crowns]");

const openGame = async (crowns: Record<string, unknown> = {}) => {
  const game = gameFrom(MATE_IN_ONE, { mode: "ai", opponent: "pip" });
  const test = await createTestEnv({
    save: (base) => ({ ...withGame(game)(base), crowns }),
    route: resumeRoute(game),
  });
  mounted = await mountApp(test.env);
  await flush(6);
  const root = mounted.container;
  if (resumeButton(root) !== null) await click(resumeButton(root));
  const mate = async (): Promise<void> => {
    await tapMove(root, "a1", "a8");
    await flush(6);
  };
  return { test, root, mate };
};

describe("best crown on the result sheet", () => {
  it("shows the stored best after a win that did not beat it", async () => {
    const { mate } = await openGame({ pip: PLATINUM_CROWN });
    await mate();
    expect(document.querySelector("[data-new-best]")).toBeNull();
    const best = document.querySelector("[data-best-crown]");
    expect(best?.getAttribute("data-best-crown")).toBe("platinum");
    expect(best?.textContent).toContain("Best crown against Pip Marlowe: Platinum crown");
  });

  it("shows the stored best after a loss and hides it when this game set a new best", async () => {
    const lost = await openGame({ pip: PLATINUM_CROWN });
    await clickTool(lost.root, "resign");
    await clickSheetButton("Resign");
    expect(block()).toBeNull();
    expect(document.querySelector("[data-best-crown]")?.textContent).toContain(
      "Best crown against Pip Marlowe: Platinum crown",
    );
    mounted?.unmount();
    document.body.replaceChildren();
    const fresh = await openGame();
    await fresh.mate();
    expect(document.querySelector("[data-new-best]")).not.toBeNull();
    expect(document.querySelector("[data-best-crown]")).toBeNull();
  });
});
