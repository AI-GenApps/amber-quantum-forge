import { createRng } from "@web-games/kit/rng";
import { housieView, newContest } from "@web-games/two-player-core/room";
import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, test, vi } from "vitest";
import { mountApp } from "../../../test/helpers";
import { ServicesContext } from "../../shell/services";
import { Phone } from "./Phone";

test("new calls tick once, claims need no marks, reduced motion and spectators have no animation", async () => {
  const { host, services, audioPlayed } = await mountApp({ systemReducedMotion: () => true });
  const c = newContest("housie", [1, 2], createRng(4));
  if (c.game !== "housie") throw Error("Wrong game");
  const ticket = c.tickets[0]!.filter(Boolean);
  const send = vi.fn(() => true);
  const show = (seat: number) =>
    act(() => {
      render(
        <ServicesContext.Provider value={services}>
          <Phone
            name={String}
            seat={seat}
            storageKey="test-housie"
            view={housieView(c, seat)}
            send={send}
          />
        </ServicesContext.Provider>,
        host,
      );
    });
  try {
    c.calls = ticket.slice(0, 4);
    show(1);
    expect(audioPlayed).toEqual([]);
    const cell = host.querySelector<HTMLButtonElement>(".hs-ticket [data-called=false]")!;
    cell.animate = vi.fn();
    cell.click();
    expect(cell.animate).not.toHaveBeenCalled();
    expect(cell.getAttribute("aria-pressed")).toBe("false");
    c.calls = ticket.slice(0, 5);
    show(1);
    show(1);
    expect(audioPlayed).toEqual(["tick"]);
    expect(host.querySelector("[aria-pressed=true]")).toBeNull();
    host.querySelector<HTMLButtonElement>(".hs-prizes button")!.click();
    expect(send).toHaveBeenCalledWith(0);
    show(3);
    expect(host.querySelector(".hs-ticket")).toBeNull();
    expect(host.querySelector(".hs-prizes button:enabled")).toBeNull();
  } finally {
    render(null, host);
    host.remove();
  }
});

test("double taps send once and a rival's earlier claim is announced after an intervening call", async () => {
  const { host, services } = await mountApp({});
  const c = newContest("housie", [1, 2], createRng(4));
  if (c.game !== "housie") throw Error("Wrong game");
  c.calls = c.tickets[0]!.filter(Boolean);
  const send = vi.fn(() => true);
  const show = () =>
    act(() => {
      render(
        <ServicesContext.Provider value={services}>
          <Phone name={String} seat={1} storageKey="race" view={housieView(c, 1)} send={send} />
        </ServicesContext.Provider>,
        host,
      );
    });
  try {
    show();
    const buttons = host.querySelectorAll<HTMLButtonElement>(".hs-prizes button");
    buttons[0]!.click();
    buttons[0]!.click();
    expect(send).toHaveBeenCalledTimes(1);
    c.calls.push(c.deck.find((n) => !c.calls.includes(n))!);
    show();
    c.prizes[0] = 2;
    show();
    expect(host.querySelector(".hs-notice")?.textContent).toContain("Early Five was claimed first");
    buttons[1]!.click();
    c.prizes[1] = 1;
    show();
    expect(host.querySelector(".hs-notice")?.textContent).toContain("You claimed Top line");
    c.ended = true;
    c.prizes[4] = 2;
    show();
    expect(host.querySelector(".hs-notice")?.textContent).toBe("Game over");
    expect(host.querySelector(".hs-prizes [data-ready=true]")).toBeNull();
    expect(buttons[2]!.textContent).toContain("Unclaimed");
    expect(buttons[2]!.disabled).toBe(true);
  } finally {
    render(null, host);
    host.remove();
  }
});
