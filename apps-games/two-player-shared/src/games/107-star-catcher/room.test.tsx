import { createRng } from "@web-games/kit";
import { core } from "@web-games/two-player-core/games/107-star-catcher";
import { render } from "preact";
import { expect, it, vi } from "vitest";
import { mountApp, settle } from "../../../test/helpers";
import { SeatZone } from "../../input";
import { StarSeat } from "./StarSeat";

it.each([
  "p1",
  "p2",
] as const)("keeps both comets, hides side totals and steers upright for %s", async (seat) => {
  const { services } = await mountApp();
  const root = document.createElement("div");
  const state = core.init({
    firstSeat: "p1",
    seed: 123,
    rng: createRng(123),
    mode: "friend",
    level: null,
    options: {},
  });
  const submit = vi.fn(() => true);
  render(
    <SeatZone seat="p1">
      <StarSeat
        online
        view={core.view(state, seat)}
        seat={seat}
        phase="playing"
        mode="friend"
        isBot={false}
        scores={{ p1: 0, p2: 0 }}
        submit={submit}
        size={{ width: 320, height: 476 }}
        feel={services.feel}
        reducedMotion
      />
    </SeatZone>,
    root,
  );
  await settle();
  expect(root.querySelector(".stars__pips")).toBeNull();
  expect(root.querySelectorAll('[data-testid^="star-comet-"]')).toHaveLength(2);
  const zone = root.querySelector<HTMLElement>(".duo-zone");
  if (!zone) throw Error("missing touch zone");
  zone.getBoundingClientRect = () => new DOMRect(0, 46, 320, 476);
  const touch = (type: string, clientY: number) =>
    zone.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        clientX: 160,
        clientY,
      }),
    );
  touch("pointerdown", 250);
  touch("pointermove", 214);
  expect(submit).toHaveBeenLastCalledWith({ type: "steer", x: 0, y: 1 });
  touch("pointerup", 214);
  expect(submit).toHaveBeenLastCalledWith({ type: "release" });
  render(null, root);
});
