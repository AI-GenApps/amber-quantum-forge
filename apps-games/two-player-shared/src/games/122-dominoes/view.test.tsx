import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import {
  type Harness,
  game as makeEntry,
  mountApp,
  settle as rawSettle,
} from "../../../test/helpers";
import { Chain } from "./Chain";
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
const tiles = () => all("[data-testid^='dom-tile-']");
const press = async (el: HTMLElement | null) => {
  if (!el) throw Error("missing");
  void act(() => el.click());
  await settle();
};

async function play(mode: "friend" | "bot") {
  const entry = makeEntry(122, "CD", {
    slug: "dominoes",
    name: "Dominoes",
    load: async () => ({ game }),
  });
  app = await mountApp({ sandbox: [entry] });
  app.services.router.push("play", {
    slug: "dominoes",
    mode,
    level: mode === "bot" ? 2 : null,
    seed: 4,
  });
  await settle();
  await settle();
}

/** Plays whatever the screen allows, through covers and summaries, until `stop`. */
async function until(stop: () => boolean) {
  for (let i = 0; i < 2000 && !stop(); i++) {
    const ready = q("pass-device-ready");
    const button =
      ready ??
      q("dom-play") ??
      q("dom-left") ??
      q("dom-draw") ??
      q("dom-pass") ??
      q("dom-next") ??
      tiles().find((t) => t.getAttribute("aria-disabled") === "false") ??
      null;
    if (button && !(button as HTMLButtonElement).disabled) await press(button);
    frames(45);
    await settle();
  }
  expect(stop()).toBe(true);
}

const over = () => q("match")?.getAttribute("data-phase") === "match-end";

describe("tapping a lit end", () => {
  it("lays on the nearest lit end, and ignores a tap away from both", () => {
    const host = document.body.appendChild(document.createElement("div"));
    const taken: string[] = [];
    void act(() =>
      render(
        <Chain
          chain={[{ tile: 1, flip: false }]}
          opening={0}
          last={null}
          aim={["left", "right"]}
          onEnd={(end) => taken.push(end)}
        />,
        host,
      ),
    );
    // Ends 24 px apart, closer than a finger is wide.
    for (const [end, left] of [
      ["left", 100],
      ["right", 124],
    ] as const) {
      const el = host.querySelector(`[data-end='${end}']`) as Element;
      el.getBoundingClientRect = () => new DOMRect(left, 100, 24, 24);
    }
    const felt = host.querySelector(".dom-felt") as Element;
    for (const clientX of [90, 140, 300])
      felt.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX, clientY: 112 }));
    expect(taken).toEqual(["left", "right"]);
    render(null, host);
  });
});

describe("dominoes on one phone", () => {
  it("shows no hand during the countdown, and a cover before the first one", async () => {
    await play("friend");
    expect(q("match")?.getAttribute("data-phase")).toBe("countdown");
    expect(tiles()).toHaveLength(0);
    frames(200);
    await settle();
    expect(q("pass-device")).not.toBeNull();
    expect(tiles()).toHaveLength(0);
    expect(all(".dom")).toHaveLength(0);
    await press(q("pass-device-ready"));
    expect(tiles()).toHaveLength(7);
    expect(q("dom-p1")).not.toBeNull();
    expect(q("dom-rival")?.textContent).toContain("7");
    expect(all(".pt__seat--turned")).toHaveLength(0);
  });

  it("covers the phone between turns and turns Blue's screen round", async () => {
    await play("friend");
    frames(200);
    await settle();
    await press(q("pass-device-ready"));
    await press(tiles()[0] ?? null);
    await press(q("dom-play"));
    expect(q("pass-device")?.getAttribute("data-to")).toBe("p2");
    expect(tiles()).toHaveLength(0);
    await press(q("pass-device-ready"));
    expect(q("dom-p2")).not.toBeNull();
    expect(all(".pt__seat--turned")).toHaveLength(1);
    expect(q("dom-chain")?.getAttribute("aria-label")).toContain("Tiles in the chain: 1.");
    // A pause hides the hand again.
    app?.pause();
    await settle();
    expect(tiles()).toHaveLength(0);
  });

  it("plays a whole match to a result, then covers a rematch before Blue's hand", async () => {
    await play("friend");
    frames(200);
    await until(over);
    expect(q("dom-summary")).not.toBeNull();
    expect(q("rematch-p1")).not.toBeNull();
    const points = ["p1", "p2"].map((s) => Number(q(`score-${s}`)?.getAttribute("data-score")));
    expect(points.some((n) => n > 0)).toBe(true);
    await press(q("rematch-p1"));
    expect(tiles()).toHaveLength(0);
    frames(200);
    await settle();
    expect(q("pass-device")?.getAttribute("data-to")).toBe("p2");
    expect(tiles()).toHaveLength(0);
  }, 120_000);

  it("never shows the bot's hand or a cover against the bot", async () => {
    await play("bot");
    frames(200);
    await settle();
    expect(q("pass-device")).toBeNull();
    expect(q("dom-p1")).not.toBeNull();
    await until(() => q("dom-summary") !== null);
    expect(q("pass-device")).toBeNull();
  }, 120_000);
});
