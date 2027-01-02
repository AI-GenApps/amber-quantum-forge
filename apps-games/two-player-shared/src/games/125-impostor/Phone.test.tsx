import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, test, vi } from "vitest";
import { mountApp } from "../../../test/helpers";
import { ServicesContext } from "../../shell/services";
import { type ImpostorView, Phone } from "./Phone";

const view: ImpostorView = {
  game: "impostor",
  seats: [1, 2, 3],
  turn: null,
  winner: null,
  attempt: 0,
  order: [1, 2, 3],
  phase: "look",
  round: 1,
  rounds: 4,
  category: "tools",
  duration: 30000,
  remaining: 30000,
  speaker: null,
  lap: null,
  outcome: null,
  impostor: null,
  word: null,
  rows: [1, 2, 3].map((seat) => ({
    seat,
    points: 0,
    gain: 0,
    seen: false,
    voted: false,
    vote: null,
  })),
  card: { word: "Umbrella" },
  mine: null,
  options: [],
};

test("the impostor's screen matches the others until the card is held; watchers only look", async () => {
  const { host, services } = await mountApp({ systemReducedMotion: () => true });
  document.body.append(host);
  vi.useFakeTimers();
  const send = vi.fn(() => true);
  let key = 0;
  const show = (next: Partial<ImpostorView>, seat = 1, fresh = true) => {
    if (fresh) key++;
    act(() =>
      render(
        <ServicesContext.Provider value={services}>
          <Phone key={key} view={{ ...view, ...next }} name={String} seat={seat} send={send} />
        </ServicesContext.Provider>,
        host,
      ),
    );
  };
  const hold = () =>
    act(
      () =>
        void host
          .querySelector(".hold-card button")!
          .dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })),
    );
  try {
    for (const next of [
      { phase: "look" },
      { phase: "clues", speaker: 2, lap: 1 },
      { phase: "vote" },
    ] as const) {
      const pages = ["Umbrella", null].map((word) => {
        show({ ...next, card: { word } });
        const rest = host.innerHTML;
        hold();
        return { rest, held: host.innerHTML, line: host.querySelector(".hold-line")!.textContent! };
      });
      const [player, impostor] = pages;
      expect(impostor!.rest).toBe(player!.rest);
      expect(player!.rest).not.toContain("Umbrella");
      expect(impostor!.line).toBe("Impostor");
      expect(impostor!.held.replace(">Impostor</strong>", ">Umbrella</strong>")).toBe(player!.held);
    }
    // The speaker is told which turn is ending, so a second tap cannot skip the next one.
    show({ phase: "clues", speaker: 1, lap: 2 });
    // Done takes the place of Ready, so a double tap on Ready does not reach it.
    expect(host.querySelector<HTMLButtonElement>(".imp-action")!.disabled).toBe(true);
    act(() => void vi.advanceTimersByTime(700));
    act(() => host.querySelector<HTMLButtonElement>(".imp-action")!.click());
    expect(send).toHaveBeenLastCalledWith({ type: "said", round: 1, step: 3 });
    expect(host.querySelector<HTMLButtonElement>(".imp-action")!.disabled).toBe(true);
    show({ phase: "vote" });
    const choices = [...host.querySelectorAll<HTMLButtonElement>(".imp-options button")];
    expect(choices.map((b) => b.textContent)).toEqual(["2", "3"]);
    act(() => choices[1]!.click());
    act(() => host.querySelector<HTMLButtonElement>(".imp-action")!.click());
    expect(send).toHaveBeenLastCalledWith({ type: "vote", round: 1, seat: 3 });
    show({ phase: "look", card: null }, 4);
    expect(host.querySelector(".hold-card")).toBeNull();
    expect(host.querySelectorAll("button")).toHaveLength(0);
    expect(host.textContent).toContain("You are watching.");
    expect(host.querySelector("h2")!.textContent).toBe("Players are looking at their cards");
    show({
      phase: "reveal",
      card: null,
      impostor: 2,
      word: "Umbrella",
      outcome: "escaped",
      duration: 12000,
      remaining: 12000,
    });
    expect(host.querySelector('[role="status"]')!.textContent).toBe(
      "The impostor was 2. The word was Umbrella. The impostor got away. 12 seconds.",
    );
  } finally {
    render(null, host);
    host.remove();
    vi.useRealTimers();
  }
});
