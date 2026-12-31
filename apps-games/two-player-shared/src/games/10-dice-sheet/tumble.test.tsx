import { createRng } from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, it, vi } from "vitest";
import { createParticleSystem, createShake } from "../../feel";
import { game as shapes } from "../89-dice-sheet-2";
import { game as classic } from "./index";

for (const { core, Seat } of [classic, shapes]) {
  it(`${core.id} disables dice on the first render of each roll`, () => {
    const rng = createRng(42);
    const root = document.createElement("div");
    const feel = {
      emit: vi.fn(),
      setLayout: vi.fn(),
      particles: createParticleSystem(),
      shake: createShake(),
    };
    let state = core.init({
      firstSeat: "p1",
      mode: "friend",
      level: null,
      options: {},
      rng,
      seed: 42,
    });
    const draw = (reducedMotion = false) =>
      render(
        <Seat
          online
          seat="p1"
          size={{ width: 390, height: 572 }}
          mode="friend"
          phase="playing"
          scores={{ p1: 0, p2: 0 }}
          view={core.view(state, "p1")}
          submit={() => true}
          feel={feel}
          isBot={false}
          reducedMotion={reducedMotion}
        />,
        root,
      );
    vi.useFakeTimers();
    try {
      void act(() => draw());
      for (let roll = 0; roll < 2; roll++) {
        state = core.apply(state, "p1", { type: "roll" }, { rng });
        void act(() => {
          draw();
          expect(root.querySelectorAll(".ds-die--tumble:disabled")).toHaveLength(5);
          expect(root.querySelector(".ds-roll:disabled")).not.toBeNull();
        });
        void act(() => {
          vi.advanceTimersByTime(599);
        });
        expect(root.querySelectorAll(".ds-die--tumble:disabled")).toHaveLength(5);
        void act(() => {
          vi.advanceTimersByTime(1);
        });
        expect(root.querySelectorAll(".ds-die:not([disabled])")).toHaveLength(5);
      }
      state = core.apply(state, "p1", { type: "roll" }, { rng });
      draw(true);
      expect(root.querySelector(".ds-die--tumble")).toBeNull();
    } finally {
      render(null, root);
      vi.useRealTimers();
    }
  });
}
