import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import {
  type Harness,
  game as makeEntry,
  mountApp,
  settle as rawSettle,
} from "../../../test/helpers";
import { Face, TINTS } from "./Card";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const settle = (): Promise<void> => act(async () => rawSettle());
const frames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};
const q = (id: string) => app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string) => [...(app?.host.querySelectorAll<HTMLElement>(selector) ?? [])];
const cards = () => all("[data-testid^='tt-card-']");
const press = async (el: HTMLElement | null) => {
  if (!el) throw Error("missing");
  void act(() => el.click());
  await settle();
};

async function play(mode: "friend" | "bot") {
  const entry = makeEntry(123, "CD", {
    slug: "tint-twist",
    name: "Tint Twist",
    load: async () => ({ game }),
  });
  app = await mountApp({ sandbox: [entry] });
  app.services.router.push("play", {
    slug: "tint-twist",
    mode,
    level: mode === "bot" ? 2 : null,
    seed: 4,
  });
  await settle();
  await settle();
}

const fitting = () => cards().find((c) => c.getAttribute("aria-disabled") === "false") ?? null;

/** Plays whatever the screen allows, through covers and summaries, until `stop`. */
async function until(stop: () => boolean) {
  for (let i = 0; i < 3000 && !stop(); i++) {
    const button =
      q("pass-device-ready") ??
      q("tt-color-0") ??
      q("tt-play") ??
      q("tt-next") ??
      fitting() ??
      q("tt-draw") ??
      q("tt-pass");
    if (button && !(button as HTMLButtonElement).disabled) await press(button);
    frames(45);
    await settle();
  }
  expect(stop()).toBe(true);
}

const over = () => q("match")?.getAttribute("data-phase") === "match-end";

describe("tint twist cards", () => {
  it("reads on every colour at 4.5 to 1 or better", () => {
    const light = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((at) => {
        const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const { fill, ink } of TINTS) {
      const [low, high] = [light(fill), light(ink)].sort((a, b) => a - b) as [number, number];
      expect((high + 0.05) / (low + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("draws a face for every card", () => {
    const host = document.body.appendChild(document.createElement("div"));
    for (let card = 0; card < 88; card++) {
      void act(() => render(<Face card={card} />, host));
      expect(host.querySelectorAll("svg")).toHaveLength(1);
    }
    render(null, host);
  });
});

describe("tint twist on one phone", () => {
  it("shows no hand during the countdown, and a cover before the first one", async () => {
    await play("friend");
    expect(q("match")?.getAttribute("data-phase")).toBe("countdown");
    expect(cards()).toHaveLength(0);
    frames(200);
    await settle();
    expect(q("pass-device")).not.toBeNull();
    expect(cards()).toHaveLength(0);
    expect(all(".tt")).toHaveLength(0);
    await press(q("pass-device-ready"));
    expect(cards()).toHaveLength(7);
    expect(q("tt-p1")).not.toBeNull();
    expect(q("tt-rival")?.textContent).toContain("7");
    expect(q("tt-draw")).not.toBeNull();
    expect(all(".pt__seat--turned")).toHaveLength(0);
  });

  it("covers the phone between turns and hides the hand during a pause", async () => {
    await play("friend");
    frames(200);
    await settle();
    await press(q("pass-device-ready"));
    // Draw until the turn goes over to Blue.
    for (let i = 0; i < 10 && !q("pass-device"); i++) await press(q("tt-draw") ?? q("tt-pass"));
    expect(q("pass-device")?.getAttribute("data-to")).toBe("p2");
    expect(cards()).toHaveLength(0);
    await press(q("pass-device-ready"));
    expect(q("tt-p2")).not.toBeNull();
    expect(all(".pt__seat--turned")).toHaveLength(1);
    app?.pause();
    await settle();
    expect(cards()).toHaveLength(0);
  });

  it("plays a whole match to a result, then covers a rematch before Blue's hand", async () => {
    await play("friend");
    frames(200);
    await until(over);
    expect(q("tt-summary")).not.toBeNull();
    expect(q("rematch-p1")).not.toBeNull();
    const points = ["p1", "p2"].map((s) => Number(q(`score-${s}`)?.getAttribute("data-score")));
    expect(points.some((n) => n > 0)).toBe(true);
    await press(q("rematch-p1"));
    expect(cards()).toHaveLength(0);
    frames(200);
    await settle();
    expect(q("pass-device")?.getAttribute("data-to")).toBe("p2");
    expect(cards()).toHaveLength(0);
  }, 120_000);

  it("keeps a drawn card marked against the bot after the turn has passed", async () => {
    await play("bot");
    frames(200);
    await settle();
    // Draw until a card arrives that does not fit, which hands the turn straight to the bot.
    let drawn: string | undefined;
    for (let i = 0; i < 300 && !drawn; i++) {
      const draw = q("tt-draw");
      const held = cards().map((c) => c.dataset.testid);
      await press(draw ?? fitting() ?? q("tt-pass") ?? q("tt-next") ?? q("tt-color-0"));
      if (draw && q("tt-p1")?.dataset.turn === "p2")
        drawn = cards().find((c) => !held.includes(c.dataset.testid))?.dataset.testid;
      if (!drawn) frames(45);
      await settle();
    }
    expect(q(drawn as string)?.dataset.drawn).toBe("true");
    expect(all('[data-drawn="true"]')).toHaveLength(1);
  }, 120_000);

  it("never shows the bot's hand or a cover against the bot", async () => {
    await play("bot");
    frames(200);
    await settle();
    expect(q("pass-device")).toBeNull();
    expect(q("tt-p1")).not.toBeNull();
    await until(() => q("tt-summary") !== null);
    expect(q("pass-device")).toBeNull();
  }, 120_000);
});
