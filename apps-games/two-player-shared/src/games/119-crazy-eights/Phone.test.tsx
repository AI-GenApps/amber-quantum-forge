import { createRng } from "@web-games/kit/rng";
import { eightsView, newContest } from "@web-games/two-player-core/room";
import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, test, vi } from "vitest";
import { mountApp } from "../../../test/helpers";
import { ServicesContext } from "../../shell/services";
import { Phone } from "./Phone";

test("large hands, suit cancellation, double taps, draw lock and watching", async () => {
  const { host, services, audioPlayed } = await mountApp({ systemReducedMotion: () => true });
  const c = newContest("crazy-eights", [1, 2], createRng(7));
  if (c.game !== "crazy-eights") throw Error("Wrong game");
  c.rows[0]!.cards = Array.from({ length: 20 }, (_, i) => 19 - i);
  const send = vi.fn(() => true);
  const show = (seq: number, seat = 1) =>
    act(() =>
      render(
        <ServicesContext.Provider value={services}>
          <Phone
            message="Your turn"
            seq={seq}
            view={eightsView(c, seat)}
            name={String}
            send={send}
          />
        </ServicesContext.Provider>,
        host,
      ),
    );
  const find = (selector: string) => host.querySelector<HTMLButtonElement>(selector)!;
  try {
    show(0);
    expect(host.querySelectorAll(".ce-hand button")).toHaveLength(20);
    act(() => find('[data-card="6"]').click());
    act(() => find(".ce-picker button:last-child").click());
    expect(send).not.toHaveBeenCalled();
    act(() => find('[data-card="6"]').click());
    act(() => {
      const b = find(".ce-picker button");
      b.click();
      b.click();
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ type: "play", card: 6, suit: 0 });
    c.last = { seat: 1, type: "draw" };
    c.drawn = 19;
    show(1);
    show(1);
    expect(audioPlayed).toEqual(["tap"]);
    expect(host.querySelectorAll(".ce-hand button:not([disabled])")).toHaveLength(1);
    expect(find(".ce-hand button:not([disabled])").dataset.card).toBe("19");
    show(1, 3);
    expect(host.querySelectorAll("button")).toHaveLength(0);
  } finally {
    render(null, host);
    host.remove();
  }
});

test("Back dismisses the picker and a refused draw stays actionable", async () => {
  const { host, services } = await mountApp();
  const c = newContest("crazy-eights", [1, 2], createRng(7));
  if (c.game !== "crazy-eights") throw Error("Wrong game");
  c.rows[0]!.cards = [6, 8];
  const board = document.createElement("div");
  host.append(board);
  const send = vi.fn(() => false);
  try {
    act(() =>
      render(
        <ServicesContext.Provider value={services}>
          <Phone message="Your turn" seq={0} view={eightsView(c, 1)} name={String} send={send} />
        </ServicesContext.Provider>,
        board,
      ),
    );
    act(() => board.querySelector<HTMLButtonElement>('[data-card="6"]')!.click());
    expect(board.querySelector(".ce-picker")).toBeTruthy();
    act(() => {
      services.guard!();
    });
    expect(board.querySelector(".ce-picker")).toBeNull();
    const draw = board.querySelector<HTMLButtonElement>(".ce-actions button")!;
    act(() => draw.click());
    expect(board.querySelector('[role="status"]')?.textContent).toContain("Try again");
    act(() => draw.click());
    expect(send).toHaveBeenCalledTimes(2);
  } finally {
    render(null, board);
    render(null, host);
    host.remove();
  }
});
