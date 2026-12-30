import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, test, vi } from "vitest";
import { mountApp } from "../../../test/helpers";
import { ServicesContext } from "../../shell/services";
import type { QuizView } from "./Board";
import { Phone } from "./Phone";

test("speaker cues, clock skew, local retry, duplicate tap, authoritative lock and spectator", async () => {
  const { host, services, audioPlayed } = await mountApp({ systemReducedMotion: () => true });
  const send = vi.fn(() => true).mockReturnValueOnce(false);
  const view: QuizView = {
    game: "quiz-night",
    seats: [1, 2],
    turn: null,
    winner: null,
    attempt: 0,
    order: [1, 2],
    phase: "open",
    question: 1,
    duration: 15000,
    remaining: 10500,
    category: "life",
    q: "Which?",
    options: ["One", "Two", "Three", "Four"],
    answer: null,
    mine: null,
    rows: [1, 2].map((seat) => ({ seat, answered: false, points: 0, gain: 0, choice: null })),
  };
  const show = (seat: number, connected = true) =>
    act(() =>
      render(
        <ServicesContext.Provider value={services}>
          <Phone
            key={seat}
            seat={seat}
            name={String}
            view={{ ...view }}
            send={connected ? send : undefined}
          />
        </ServicesContext.Provider>,
        host,
      ),
    );
  const clock = vi.spyOn(Date, "now").mockReturnValue(1234);
  const elapsed = vi.spyOn(performance, "now").mockReturnValue(0);
  try {
    show(1);
    const first = host.querySelector("button")!;
    expect(host.querySelector("[role=timer]")?.textContent).toBe("11s");
    elapsed.mockReturnValue(3000);
    show(1);
    expect(host.querySelector("[role=timer]")?.textContent).toBe("8s");
    expect(first.getAttribute("aria-label")).toContain("A triangle One");
    act(() => first.click());
    expect(host.textContent).toContain("Try again");
    act(() => {
      first.click();
      first.click();
    });
    expect(send).toHaveBeenCalledTimes(2);
    show(1, false);
    show(1);
    expect(first.disabled).toBe(false);
    act(() => first.click());
    expect(send).toHaveBeenCalledTimes(3);
    view.mine = 0;
    show(1);
    expect(host.textContent).toContain("Answer locked");
    view.answer = 0;
    view.phase = "reveal";
    view.rows[0]!.gain = 750;
    view.rows[0]!.points = 750;
    show(1);
    expect(host.textContent).toContain("+750 pts · #1");
    expect(host.textContent).toContain("Correct! +750");
    expect(host.textContent).toContain("Food & everyday life");
    view.mine = 1;
    view.rows[0]!.gain = 0;
    view.rows[0]!.points = 0;
    show(1);
    expect(host.textContent).toContain("Not this time +0 pts · #1");
    expect(host.querySelector("[data-wrong=true]")?.textContent).toContain("✕");
    expect(audioPlayed).toContain("score");
    view.phase = "open";
    view.answer = null;
    view.mine = null;
    show(3);
    expect(host.querySelectorAll("button:enabled")).toHaveLength(0);
  } finally {
    elapsed.mockRestore();
    clock.mockRestore();
    render(null, host);
    host.remove();
  }
});
