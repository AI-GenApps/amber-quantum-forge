import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, test, vi } from "vitest";
import { mountApp } from "../../../test/helpers";
import { ServicesContext } from "../../shell/services";
import { type CharadesView, Phone } from "./Phone";

const view: CharadesView = {
  game: "charades",
  seats: [1, 2, 3],
  turn: null,
  winner: null,
  attempt: 0,
  order: [1, 2, 3],
  phase: "ready",
  number: 1,
  turns: 9,
  actor: 1,
  next: null,
  category: "animals",
  skips: 0,
  duration: 30000,
  remaining: 30000,
  outcome: null,
  guesser: null,
  word: null,
  rows: [1, 2, 3].map((seat) => ({ seat, points: 0, gain: 0 })),
  card: { word: "Kangaroo" },
};

test("the actor runs the turn, and the word stays off the screen until it is held", async () => {
  const { host, services } = await mountApp({ systemReducedMotion: () => true });
  document.body.append(host);
  vi.useFakeTimers();
  const send = vi.fn(() => true);
  let key = 0;
  const show = (next: Partial<CharadesView>, seat = 1) => {
    key++;
    act(() =>
      render(
        <ServicesContext.Provider value={services}>
          <Phone key={key} view={{ ...view, ...next }} name={String} seat={seat} send={send} />
        </ServicesContext.Provider>,
        host,
      ),
    );
  };
  const press = (selector: string) =>
    act(() => host.querySelector<HTMLButtonElement>(selector)?.click());
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const named = () => [...host.querySelectorAll<HTMLButtonElement>(".cha-names button")];
  try {
    show({});
    expect(host.innerHTML).not.toContain("Kangaroo");
    act(
      () =>
        void host
          .querySelector(".hold-card button")
          ?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })),
    );
    expect(host.querySelector(".hold-line")?.textContent).toBe("Kangaroo");
    expect(host.querySelector(".cha-skip")?.textContent).toBe("Change word (2 left)");
    press(".cha-action");
    expect(send).toHaveBeenLastCalledWith({ type: "begin", number: 1 });
    // A second tap waits for the room to answer.
    expect(host.querySelector<HTMLButtonElement>(".cha-action")?.disabled).toBe(true);
    show({ phase: "act", skips: 1, duration: 60000, remaining: 60000 });
    expect(host.querySelector(".cha-new")?.textContent).toBe("New word");
    // The second tap of a double tap on Start must not report a correct guess.
    wait(600);
    expect(host.querySelector<HTMLButtonElement>(".cha-action")?.disabled).toBe(true);
    wait(100);
    press(".cha-skip");
    expect(send).toHaveBeenLastCalledWith({ type: "skip", number: 1, skips: 1 });
    show({ phase: "act", skips: 2 });
    wait(700);
    expect(host.querySelector<HTMLButtonElement>(".cha-skip")?.disabled).toBe(true);
    press(".cha-action");
    expect(send).toHaveBeenLastCalledWith({ type: "got", number: 1 });
    show({ phase: "credit" });
    expect(named().map((b) => b.getAttribute("aria-label"))).toEqual(["2 got it", "3 got it"]);
    press(".cha-resume");
    expect(send).toHaveBeenLastCalledWith({ type: "resume", number: 1 });
    show({
      phase: "reveal",
      card: null,
      word: "Kangaroo",
      outcome: "guessed",
      guesser: 2,
      next: 2,
      rows: [
        { seat: 1, points: 0, gain: 1 },
        { seat: 2, points: 0, gain: 2 },
        { seat: 3, points: 0, gain: 0 },
      ],
    });
    expect(named().map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    const sent = send.mock.calls.length;
    press(".cha-names button[aria-pressed=true]");
    expect(send).toHaveBeenCalledTimes(sent);
    act(() => named()[2]?.click());
    expect(send).toHaveBeenLastCalledWith({ type: "credit", number: 1, seat: null });

    // Everyone else only watches the actor, whether playing or not.
    for (const seat of [2, 4])
      for (const phase of ["ready", "act", "credit"] as const) {
        show({ phase, card: null }, seat);
        expect(host.querySelector(".hold-card")).toBeNull();
        expect(host.querySelectorAll("button")).toHaveLength(0);
        expect(host.textContent?.includes("You are watching.")).toBe(seat === 4);
      }
    show({ phase: "act", card: null }, 2);
    expect(host.querySelector("h2")?.textContent).toBe("1 is acting");
    expect(host.textContent).toContain("Say your guesses aloud");
    show({ phase: "reveal", card: null, outcome: "absent" }, 2);
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      "1 is away. Turn skipped.",
    );
    expect(host.querySelector(".cha-word")).toBeNull();
    show({ phase: "reveal", card: null, outcome: "absent" });
    expect(host.querySelector("h2")?.textContent).toBe("You were away. Turn skipped.");
    expect(named()).toHaveLength(0);
  } finally {
    render(null, host);
    host.remove();
    vi.useRealTimers();
  }
});
