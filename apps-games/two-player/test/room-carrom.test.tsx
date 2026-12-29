import { createRng } from "@web-games/kit";
import { core } from "@web-games/two-player-core/games/86-carrom";
import { render } from "preact";
import { expect, it } from "vitest";
import { CarromSeat } from "../../two-player-shared/src/games/86-carrom/CarromSeat";
import { mountApp } from "../../two-player-shared/test/helpers";

it("keeps counting both players' strikes after the thirtieth shot in a room", async () => {
  const app = await mountApp();
  const root = document.createElement("div");
  const state = core.init({
    firstSeat: "p1",
    seed: 1,
    rng: createRng(1),
    options: {},
    mode: "friend",
    level: null,
  });
  try {
    for (const seat of ["p1", "p2"] as const) {
      const view = core.view({ ...state, strikes: { p1: 16, p2: 15 } }, seat);
      render(
        <CarromSeat
          online
          seat={seat}
          phase="playing"
          view={view}
          mode="friend"
          isBot={false}
          submit={() => false}
          scores={{ p1: 0, p2: 0 }}
          size={{ width: 390, height: 752 }}
          feel={app.services.feel}
          reducedMotion
        />,
        root,
      );
      expect(root.querySelector(".cr-strikes")?.textContent).toBe("32/60");
    }
  } finally {
    render(null, root);
    render(null, app.host);
    app.host.remove();
  }
});
