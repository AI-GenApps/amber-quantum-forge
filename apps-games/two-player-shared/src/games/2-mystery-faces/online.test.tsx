import { createRng } from "@web-games/kit";
import { otherSeat, type Seat } from "@web-games/two-player-core";
import { core as faces } from "@web-games/two-player-core/games/2-mystery-faces";
import { core as fleet, randomFleet } from "@web-games/two-player-core/games/96-fleet-hunt";
import { core as animals, ROSTER } from "@web-games/two-player-core/games/97-animal-quiz";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import type { GameModule } from "../../catalog";
import { createParticleSystem, createShake } from "../../feel";
import { SeatZone } from "../../input";
import { game as ships } from "../96-fleet-hunt";
import { game as quiz } from "../97-animal-quiz";
import { game as mystery } from "./index";

const host = document.createElement("div");
afterEach(() => render(null, host));
const size = { width: 844, height: 298 };
const init = (firstSeat: Seat) => ({
  firstSeat,
  seed: 42,
  rng: createRng(42),
  mode: "friend" as const,
  level: null,
  options: {},
  round: 1,
});
function table(game: GameModule, seat: Seat) {
  const submit = vi.fn(() => true);
  const feel = {
    emit: vi.fn(),
    setLayout: vi.fn(),
    particles: createParticleSystem(),
    shake: createShake(),
  };
  const draw = (state: unknown) => {
    void act(() =>
      render(
        <SeatZone seat="p1">
          <game.Seat
            online
            seat={seat}
            size={size}
            mode="friend"
            phase="playing"
            scores={{ p1: 0, p2: 0 }}
            view={game.core.view(state, seat)}
            submit={submit}
            feel={feel}
            isBot={false}
            reducedMotion
          />
        </SeatZone>,
        host,
      ),
    );
    expect(host.textContent).not.toMatch(/Look away|Bot/);
    return host.innerHTML;
  };
  return { draw, submit };
}
function element(selector: string) {
  const el = host.querySelector<HTMLElement>(selector);
  if (!el) throw Error(selector);
  return el;
}
function tap(x: number, y: number) {
  const zone = element(".duo-zone");
  zone.getBoundingClientRect = () => new DOMRect(0, 46, size.width, size.height);
  for (const type of ["pointerdown", "pointerup"])
    void act(() => {
      zone.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y + 46 }),
      );
    });
}
const px = (value: string) => Number.parseFloat(value);

for (const seat of ["p1", "p2"] as const) {
  const rival = otherSeat(seat);
  for (const [core, game, prefix, count] of [
    [faces, mystery, "mf", 30],
    [animals, quiz, "aq", 24],
  ] as const) {
    it(`${prefix} ${seat} keeps a private read-only grid independent of the rival pick`, () => {
      const { draw, submit } = table(game, seat);
      const initial = core.init(init(rival));
      const waiting = (face: number) => {
        const first = core.apply(initial, rival, { kind: "pick", face }, init(rival));
        return core.apply(first, seat, { kind: "pick", face: 4 }, init(rival));
      };
      expect(draw(waiting(7))).toEqual(draw(waiting(9)));
      expect(host.querySelectorAll(`.${prefix}-card`)).toHaveLength(count);
      const badge = element(`[data-testid="${prefix}-secret-${seat}"]`);
      if (prefix === "mf") expect(badge.dataset.face).toBe("4");
      else expect(badge.dataset.animal).toBe(ROSTER[4]?.name);
      expect(host.querySelector("button:not(:disabled)")).toBeNull();
      expect(submit).not.toHaveBeenCalled();
    });
    it(`${prefix} ${seat} confirms the tapped card in the last landscape row`, () => {
      const { draw, submit } = table(game, seat);
      const state = core.init(init(seat));
      draw(state);
      const card = element(`.${prefix}-card:last-child`);
      if (prefix === "mf") void act(() => card.click());
      else
        tap(
          px(card.style.left) + px(card.style.width) / 2,
          px(card.style.top) + px(card.style.height) / 2,
        );
      void act(() =>
        element(
          `[data-testid="${prefix === "mf" ? "mf-confirm" : "aq-confirm-pick"}-${seat}"]`,
        ).click(),
      );
      expect(submit).toHaveBeenCalledWith({ kind: "pick", face: state.layout[count - 1] });
    });
  }
  it(`fleet ${seat} only shows its own ships and aims at the drawn cell`, () => {
    const { draw, submit } = table(ships, seat);
    const first = fleet.apply(
      fleet.init(init(rival)),
      rival,
      { kind: "fleet", ships: randomFleet(createRng(8)) },
      init(rival),
    );
    const state = fleet.apply(
      first,
      seat,
      { kind: "fleet", ships: randomFleet(createRng(45)) },
      init(rival),
    );
    expect(draw(state)).toEqual(
      draw({ ...state, fleets: { ...state.fleets, [rival]: randomFleet(createRng(91)) } }),
    );
    expect(host.querySelectorAll(".fh-sea--own .fh-ship")).toHaveLength(4);
    expect(host.querySelector(".fh-sea--target .fh-ship")).toBeNull();
    expect(element(".fh-btn").hasAttribute("disabled")).toBe(true);
    draw({ ...state, turn: seat });
    const sea = element(".fh-sea--target");
    const box = element(".fh-shoot .fh__abs");
    const cell = Number(sea.getAttribute("width")) / 8;
    tap(px(box.style.left) + 3.5 * cell, px(box.style.top) + 5.5 * cell);
    void act(() => element(".fh-btn").click());
    expect(submit).toHaveBeenCalledWith({ kind: "fire", cell: 43 });
  });
}
