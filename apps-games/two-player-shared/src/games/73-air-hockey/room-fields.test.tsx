import { createRng } from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, it, vi } from "vitest";
import { createParticleSystem, createShake } from "../../feel";
import { SeatZone } from "../../input";
import { OnlineHud } from "../../layout/Hud";
import { game as fleet } from "../41-shield-fleet";
import { game as volley } from "../46-crab-volley";
import { game as tennis } from "../102-table-tennis";
import { game as blade } from "../113-blade-toss";
import { game as hockey } from "./index";

const fields = [
  { game: hockey, near: "paddle-own", far: "paddle-rival", top: -6, bottom: 196 },
  { game: tennis, near: "racket-own", far: "racket-rival", top: -19, bottom: 179 },
  { game: blade, near: "hand-own", far: "hand-rival", top: 0, bottom: 190 },
  { game: fleet, near: "sf-boat", far: "sf-boat", top: -14, bottom: 174 },
  { game: volley, near: "cv-crab", far: "cv-crab", top: -10, bottom: 200 },
];

for (const { game, near, far, top, bottom } of fields) {
  for (const seat of ["p1", "p2"] as const) {
    it.each([
      [320, 476],
      [390, 572],
      [390, 752],
      [844, 298],
    ])(`${game.core.id} ${seat} fits both ends and maps local touches at %i by %i`, (width, height) => {
      const { Seat, core } = game;
      const state = core.init({
        firstSeat: "p1",
        seed: 1,
        rng: createRng(1),
        mode: "friend",
        level: null,
        options: {},
      });
      const host = document.createElement("div");
      const submit = vi.fn(() => true);
      const scores = { p1: 0, p2: 0 };
      const feel = {
        emit: vi.fn(),
        setLayout: vi.fn(),
        particles: createParticleSystem(),
        shake: createShake(),
      };
      act(() =>
        render(
          <SeatZone seat="p1">
            <OnlineHud.Provider value={{ turn: null, scores }}>
              <Seat
                online
                seat={seat}
                phase="playing"
                mode="friend"
                view={core.view(state, seat)}
                size={{ width, height }}
                isBot={false}
                feel={feel}
                reducedMotion
                scores={scores}
                submit={submit}
              />
            </OnlineHud.Provider>
          </SeatZone>,
          host,
        ),
      );
      const rival = seat === "p1" ? "p2" : "p1";
      const find = (id: string) => host.querySelector(`[data-testid="${id}"]`);
      expect(find(`${near}-${seat}`)).toBeTruthy();
      const away = find(`${far}-${near === far ? rival : seat}`);
      expect(away).toBeTruthy();
      expect(away?.getAttribute("opacity")).not.toBe("0.00");
      expect(host.querySelector(".duo-hud__value")).toBeNull();
      if (game === fleet) {
        expect(find(`sf-shield-${rival}`)).toBeTruthy();
        expect(host.textContent?.match(/Blocks/g)).toHaveLength(2);
      }
      if (game === volley) expect(find(`cv-ball-${seat}`)).toBeTruthy();
      const svg = host.querySelector("svg");
      const zone = host.querySelector<HTMLElement>(".duo-zone");
      if (!svg || !zone) throw Error("Missing room field");
      const [x, y, w] = svg.getAttribute("viewBox")?.split(" ").map(Number) ?? [];
      let scale = width / Number(w),
        left = -Number(x) * scale,
        origin = -Number(y) * scale;
      if (game === volley || game === fleet) {
        const transform = svg.firstElementChild?.getAttribute("transform") ?? "";
        const [tx, ty, k, dx, dy] = transform.match(/-?[\d.]+/g)?.map(Number) ?? [];
        scale = Number(k);
        left = Number(tx) + (dx ?? 0) * scale;
        origin = Number(ty) + (dy ?? 0) * scale;
      }
      expect(origin + top * scale).toBeGreaterThanOrEqual(0);
      expect(origin + bottom * scale).toBeLessThanOrEqual(height);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left + 100 * scale).toBeLessThanOrEqual(width);
      zone.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
      const down = (id: number, worldY: number) =>
        zone.dispatchEvent(
          new PointerEvent("pointerdown", {
            pointerId: id,
            clientX: left + 32 * scale,
            clientY: origin + worldY * scale,
            bubbles: true,
          }),
        );
      down(1, 35);
      expect(submit).not.toHaveBeenCalled();
      down(2, 135);
      expect(submit).toHaveBeenCalledWith({
        type: game === fleet ? "slide" : "move",
        x: expect.closeTo(game === blade ? 0.25 : 32, 5),
        ...(game === blade || game === fleet ? {} : { y: expect.closeTo(135, 5) }),
      });
      act(() => render(null, host));
    });
  }
}
