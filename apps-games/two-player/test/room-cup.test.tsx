import { createRng } from "@web-games/kit";
import { core } from "@web-games/two-player-core/games/11-cup-toss";
import { render } from "preact";
import { expect, it } from "vitest";
import { CupSeat } from "../../two-player-shared/src/games/11-cup-toss/CupSeat";
import { SeatZone } from "../../two-player-shared/src/input";
import { mountApp, settle } from "../../two-player-shared/test/helpers";

it("drops the previous Cup Toss retry instruction before a room rematch", async () => {
  const app = await mountApp();
  const root = document.createElement("div");
  document.body.append(root);
  const state = core.init({
    firstSeat: "p2",
    seed: 1,
    rng: createRng(1),
    options: {},
    mode: "friend",
    level: null,
  });
  const view = core.view(state, "p2");
  const show = async (phase: "playing" | "match-end" | "countdown", tick: number) => {
    render(
      <SeatZone seat="p1">
        <CupSeat
          online
          seat="p2"
          phase={phase}
          view={{ ...view, tick }}
          mode="friend"
          isBot={false}
          submit={() => false}
          scores={{ p1: 0, p2: 0 }}
          size={{ width: 390, height: 752 }}
          feel={app.services.feel}
          reducedMotion
        />
      </SeatZone>,
      root,
    );
    await settle();
  };
  try {
    await show("playing", 900);
    const zone = root.querySelector<HTMLElement>(".duo-zone");
    if (!zone) throw Error("Missing touch surface");
    zone.getBoundingClientRect = () => new DOMRect(0, 0, 390, 752);
    for (const type of ["pointerdown", "pointerup"])
      zone.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: 195, clientY: 670 }),
      );
    await settle();
    expect(root.textContent).toContain("Swipe up, longer and quicker");
    await show("match-end", 1700);
    await show("countdown", 0);
    await show("playing", 10);
    expect(root.textContent).toContain("Ball 1 of 2");
  } finally {
    render(null, root);
    root.remove();
    render(null, app.host);
    app.host.remove();
  }
});
