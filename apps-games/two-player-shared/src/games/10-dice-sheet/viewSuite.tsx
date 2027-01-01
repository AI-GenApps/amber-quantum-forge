import { createRng } from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { LocalEntry as GameEntry } from "../../catalog";
import { createParticleSystem, createShake } from "../../feel";

type Seat = "p1" | "p2";

export interface SuiteOptions {
  title: string;
  entry: GameEntry;
  rowCount: number;
  bonus: boolean;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Render tests shared by the two dice-sheet views: both modes, simulated taps change the state. */
export function describeDiceSheetView({ title, entry, rowCount, bonus }: SuiteOptions): void {
  let app: Harness | null = null;
  afterEach(() => {
    app = null;
    document.body.replaceChildren();
  });
  const host = (): HTMLElement => {
    if (!app) throw new Error("not mounted");
    return app.host;
  };
  const q = (id: string): HTMLElement | null =>
    app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
  const must = (id: string): HTMLElement => {
    const el = q(id);
    if (!el) throw new Error(`missing ${id}`);
    return el;
  };
  const text = (id: string): string => q(id)?.textContent ?? "";
  const press = (id: string): void => must(id).click();
  const dice = (seat: Seat): number[] =>
    [0, 1, 2, 3, 4].map((i) => Number(must(`ds-die-${seat}-${i}`).dataset.value));
  const turnSeat = (): Seat => (q("ds-p1")?.dataset.turn === "yours" ? "p1" : "p2");
  const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
  /** Rows written, as drawn in the `viewer` copy of the sheet. */
  const filled = (viewer: Seat): number =>
    host().querySelectorAll(`[data-testid^='ds-row-${viewer}-'][data-state='filled']`).length;

  const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
    app = await mountApp({
      sandbox: [entry],
      ...(reduced ? { systemReducedMotion: () => true } : {}),
    });
    app.services.router.push("play", { slug: entry.slug, mode, level, seed: 9 });
    for (let i = 0; i < 20 && !q("ds-p1"); i += 1) await settle();
    app.frames(200);
    await settle();
    return app;
  };
  const rollOnce = async (seat: Seat): Promise<void> => {
    press(`ds-roll-${seat}`);
    await settle();
    await sleep(700);
  };

  describe(`${title} view`, () => {
    for (const seat of ["p1", "p2"] as const) {
      it(`online ${seat} keeps all categories at least 44px tall and submits the selected row`, async () => {
        const {
          game: { core, Seat },
        } = await entry.load();
        const rng = createRng(42);
        const initial = core.init({
          firstSeat: seat,
          mode: "friend",
          level: null,
          options: {},
          round: 1,
          rng,
          seed: 42,
        });
        const rolled = core.apply(initial, seat, { type: "roll" }, { rng });
        const submit = vi.fn(() => true);
        const root = document.createElement("div");
        const feel = {
          emit: vi.fn(),
          setLayout: vi.fn(),
          particles: createParticleSystem(),
          shake: createShake(),
        };
        for (const [width, height] of [
          [320, 476],
          [390, 572],
          [390, 752],
          [844, 298],
        ] as const) {
          void act(() =>
            render(
              <Seat
                online
                seat={seat}
                size={{ width, height }}
                mode="friend"
                phase="playing"
                scores={{ p1: 0, p2: 0 }}
                view={core.view(rolled, seat)}
                submit={submit}
                feel={feel}
                isBot={false}
                reducedMotion
              />,
              root,
            ),
          );
          const rows = root.querySelectorAll<HTMLButtonElement>(".ds-row");
          expect(rows).toHaveLength(rowCount);
          expect([...rows].every((row) => Number.parseFloat(row.style.height) >= 44)).toBe(true);
          expect(root.querySelector(".ds-totals")).toBeNull();
          expect(root.querySelectorAll(".ds-bonus")).toHaveLength(bonus ? 1 : 0);
          expect(root.querySelectorAll(".ds-block")).toHaveLength(width === 844 ? 4 : 2);
        }
        void act(() =>
          root.querySelector<HTMLButtonElement>(`[data-testid="ds-row-${seat}-9"]`)?.click(),
        );
        void act(() => root.querySelector<HTMLButtonElement>(".ds-roll")?.click());
        expect(submit).toHaveBeenCalledWith({ type: "score", row: 9 });
        render(null, root);
      });
    }
    it("vs Friend: both seats draw the sheet and five dice, the top copy turned half a turn", async () => {
      await play("friend");
      expect(host().querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='ds-p2']")).not.toBe(
        null,
      );
      expect(host().querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='ds-p1']")).not.toBe(
        null,
      );
      for (const seat of ["p1", "p2"] as const) {
        expect(host().querySelectorAll(`[data-testid^='ds-row-${seat}-']`)).toHaveLength(rowCount);
        expect(host().querySelectorAll(`[data-testid^='ds-die-${seat}-']`)).toHaveLength(5);
        expect(q(`ds-bonus-${seat}`) !== null).toBe(bonus);
      }
      const mover = turnSeat();
      expect(q(`ds-p${mover === "p1" ? 2 : 1}`)?.dataset.turn).toBe("theirs");
      // english: test expectation
      expect(text(`ds-status-${other(mover)}`)).toBe("Red's turn");
    });

    it("vs Friend: a roll shows the same dice in both seats and the waiting seat takes no input", async () => {
      await play("friend");
      const mover = turnSeat();
      const waiting = other(mover);
      expect(must(`ds-roll-${waiting}`).hasAttribute("disabled")).toBe(true);
      expect(dice(mover)).toEqual([0, 0, 0, 0, 0]);
      await rollOnce(mover);
      const rolled = dice(mover);
      expect(rolled.every((v) => v >= 1 && v <= 6)).toBe(true);
      expect(dice(waiting)).toEqual(rolled);
      expect(q(`ds-${mover}`)?.dataset.rollsLeft).toBe("2");
      must(`ds-die-${waiting}-0`).click();
      expect(must(`ds-die-${waiting}-0`).getAttribute("aria-pressed")).toBe("false");
      expect(must(`ds-row-${waiting}-0`).hasAttribute("disabled")).toBe(true);
    });

    it("vs Friend: hold, re-roll keeps the held die, pick a row and write it with Score", async () => {
      await play("friend");
      const mover = turnSeat();
      await rollOnce(mover);
      const first = dice(mover);
      must(`ds-die-${mover}-0`).click();
      await settle();
      expect(must(`ds-die-${mover}-0`).getAttribute("aria-pressed")).toBe("true");
      expect(must(`ds-die-${other(mover)}-0`).getAttribute("aria-pressed")).toBe("true");
      await rollOnce(mover);
      expect(dice(mover)[0]).toBe(first[0]);
      expect(q(`ds-${mover}`)?.dataset.rollsLeft).toBe("1");

      expect(q(`ds-roll-${mover}`)?.dataset.mode).toBe("roll");
      press(`ds-row-${mover}-0`);
      await settle();
      expect(q(`ds-row-${mover}-0`)?.dataset.state).toBe("selected");
      expect(q(`ds-roll-${mover}`)?.dataset.mode).toBe("score");
      press(`ds-row-${mover}-0`);
      await settle();
      expect(q(`ds-row-${mover}-0`)?.dataset.state).toBe("open");
      press(`ds-row-${mover}-1`);
      await settle();
      const points = Number(text(`ds-own-${mover}-1`));
      // english: test expectation
      expect(text(`ds-roll-${mover}`)).toContain(`Score ${points}`);
      press(`ds-roll-${mover}`);
      await settle();

      expect(q(`ds-row-${mover}-1`)?.dataset.state).toBe("filled");
      expect(filled(mover)).toBe(1);
      expect(text(`ds-own-${mover}-1`)).toBe(String(points));
      expect(text(`ds-rival-${other(mover)}-1`)).toBe(String(points));
      expect(text(`ds-total-${mover}`)).toBe(String(points));
      expect(turnSeat()).toBe(other(mover));
      expect(dice(other(mover))).toEqual([0, 0, 0, 0, 0]);
    });

    it("vs Friend: a second finger on the same seat is ignored", async () => {
      await play("friend");
      const mover = turnSeat();
      await rollOnce(mover);
      const down = (id: string, pointerId: number): void => {
        must(id).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId }));
      };
      down(`ds-die-${mover}-1`, 11);
      down(`ds-die-${mover}-2`, 12);
      await settle();
      expect(must(`ds-die-${mover}-1`).getAttribute("aria-pressed")).toBe("true");
      expect(must(`ds-die-${mover}-2`).getAttribute("aria-pressed")).toBe("false");
      window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 11 }));
      down(`ds-die-${mover}-2`, 12);
      await settle();
      expect(must(`ds-die-${mover}-2`).getAttribute("aria-pressed")).toBe("true");
    });

    it("vs Friend: the third roll ends the rolling and a row must be written", async () => {
      await play("friend");
      const mover = turnSeat();
      for (let i = 0; i < 3; i += 1) await rollOnce(mover);
      expect(q(`ds-${mover}`)?.dataset.rollsLeft).toBe("0");
      expect(must(`ds-roll-${mover}`).hasAttribute("disabled")).toBe(true);
      // english: test expectation
      expect(text(`ds-roll-${mover}`)).toContain("Pick a row");
      expect(must(`ds-die-${mover}-0`).hasAttribute("disabled")).toBe(true);
      press(`ds-row-${mover}-2`);
      await settle();
      press(`ds-roll-${mover}`);
      await settle();
      expect(turnSeat()).toBe(other(mover));
    });

    it("vs Bot: the top seat is the bot, takes no touches and plays its own turn", async () => {
      await play("bot", 3);
      expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
      expect(turnSeat()).toBe("p1");
      expect(must("ds-roll-p2").hasAttribute("disabled")).toBe(true);
      await rollOnce("p1");
      press("ds-row-p1-6");
      await settle();
      press("ds-roll-p1");
      await settle();
      expect(turnSeat()).toBe("p2");
      // english: test expectation
      expect(text("ds-status-p2")).toBe("Bot is playing");
      for (let i = 0; i < 60 && turnSeat() === "p2"; i += 1) {
        app?.frames(10);
        await settle();
      }
      expect(turnSeat()).toBe("p1");
      expect(filled("p2")).toBe(1);
      expect(filled("p1")).toBe(1);
      // english: test expectation
      expect(text("ds-status-p1")).toBe("Your turn: roll");
    });

    it("finishes a roll even if interval ticks are delayed", async () => {
      await play("friend");
      const mover = turnSeat();
      vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
      try {
        await rollOnce(mover);
        expect(host().querySelector(".ds-die--tumble")).toBeNull();
        expect(must(`ds-roll-${mover}`).hasAttribute("disabled")).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it("shows the dice at once when reduced motion is on", async () => {
      await play("friend", null, true);
      const mover = turnSeat();
      press(`ds-roll-${mover}`);
      await settle();
      expect(q(`ds-${mover}`)?.classList.contains("ds--still")).toBe(true);
      expect(host().querySelector(".ds-die--tumble")).toBeNull();
      expect(must(`ds-roll-${mover}`).hasAttribute("disabled")).toBe(false);
    });
  });
}
