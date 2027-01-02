import { bestGroups } from "@web-games/two-player-core/games/128-rummy";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type Harness,
  game as makeEntry,
  mountApp,
  settle as rawSettle,
} from "../../../test/helpers";
import { setLanguage } from "../../i18n";
import { game } from "./index";
import { arrange } from "./sort";

const pause = vi.hoisted(() => ({ settled: true }));
vi.mock("../../online/party/useSettled", () => ({ useSettled: () => pause.settled }));

let app: Harness | null = null;
afterEach(() => {
  app = null;
  pause.settled = true;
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
const cards = () => all(".rm-card");
const press = async (el: HTMLElement | null) => {
  if (!el) throw Error("missing");
  void act(() => el.click());
  await settle();
};

async function play(mode: "friend" | "bot") {
  const entry = makeEntry(128, "CD", {
    slug: "rummy",
    name: "Rummy",
    load: async () => ({ game }),
  });
  app = await mountApp({ sandbox: [entry] });
  app.services.router.push("play", {
    slug: "rummy",
    mode,
    level: mode === "bot" ? 2 : null,
    seed: 4,
  });
  await settle();
  await settle();
  frames(200);
  await settle();
}

/** Closes when it can, else draws and puts the first card down, until `stop`. */
async function until(stop: () => boolean) {
  for (let i = 0; i < 4000 && !stop(); i++) {
    const button = q("pass-device-ready") ?? q("rm-next");
    const close = q("rm-close") as HTMLButtonElement | null;
    const stock = q("rm-stock") as HTMLButtonElement | null;
    if (button) await press(button);
    else if (close && !close.disabled) {
      await press(close);
      if (q("rm-close")) await press(q("rm-close"));
    } else if (close) {
      await press(cards().find((c) => c.getAttribute("aria-disabled") === "false") ?? null);
      await press(q("rm-drop"));
    } else if (stock && !stock.disabled) await press(stock);
    frames(45);
    await settle();
  }
  expect(stop()).toBe(true);
}

const over = () => q("match")?.getAttribute("data-phase") === "match-end";

describe("rummy on one phone", () => {
  it("hides the hand under the cover, then takes and discards", async () => {
    await play("friend");
    expect(cards()).toHaveLength(0);
    await press(q("pass-device-ready"));
    expect(cards()).toHaveLength(7);
    expect(q("rm-drop")).toBeNull();
    expect(q("rm-stock")?.getAttribute("aria-label")).toContain("25 cards left");
    expect(q("rm-loose")?.textContent).toContain("from your second turn");
    await press(q("rm-stock"));
    expect(cards()).toHaveLength(8);
    expect((q("rm-drop") as HTMLButtonElement).disabled).toBe(true);
    expect((q("rm-close") as HTMLButtonElement).disabled).toBe(true);
    const loose = () => q("rm-loose")?.textContent ?? "";
    const held = cards().map((card) => Number(card.dataset.testid?.slice("rm-card-".length)));
    expect(loose()).toContain(`After discarding: ${arrange(held).points} point`);
    await press(cards()[0] ?? null);
    expect(cards()[0]?.getAttribute("aria-pressed")).toBe("true");
    const kept = cards()
      .map((card) => Number(card.dataset.testid?.slice("rm-card-".length)))
      .filter((id) => `rm-card-${id}` !== cards()[0]?.dataset.testid);
    expect(loose()).toContain(`After discarding: ${bestGroups(kept).points} point`);
    await press(q("rm-drop"));
    expect(q("pass-device-ready")).not.toBeNull();
    expect(cards()).toHaveLength(0);
  });

  it("does not let the card just taken from the discards go back, and shows it to the rival", async () => {
    await play("friend");
    await press(q("pass-device-ready"));
    await press(q("rm-pile"));
    const taken = app?.host.querySelector<HTMLElement>(".rm-card[data-taken]") ?? null;
    await press(taken);
    expect(q("rm-status")?.textContent).toBe("You just took this card.");
    expect((q("rm-drop") as HTMLButtonElement).disabled).toBe(true);
    await press(cards().find((c) => !c.hasAttribute("data-taken")) ?? null);
    await press(q("rm-drop"));
    await press(q("pass-device-ready"));
    expect(all("[data-testid='rm-rival'] .rm-known [data-card]")).toHaveLength(1);
    expect(q("rm-rival")?.querySelector(".rm-known small")?.textContent).toBe("Taken");
    expect(all("[data-testid='rm-rival'] .rm-backs > span")).toHaveLength(6);
  });

  it("changes only the order of the hand", async () => {
    await play("friend");
    await press(q("pass-device-ready"));
    const ids = () => cards().map((card) => card.dataset.testid);
    const grouped = ids();
    await press(q("rm-sort"));
    expect(q("rm-sort")?.textContent).toBe("Sort: suit");
    expect(ids().sort()).toEqual([...grouped].sort());
    await press(q("rm-sort"));
    expect(ids()).toEqual(grouped);
  });

  it("does nothing while the buttons have only just changed", async () => {
    await play("friend");
    await press(q("pass-device-ready"));
    pause.settled = false;
    await press(q("rm-sort"));
    expect((q("rm-stock") as HTMLButtonElement).disabled).toBe(true);
    await press(q("rm-sort"));
  });

  it("plays deals to a result, labelling what each hand lost", async () => {
    await play("bot");
    await until(() => q("rm-summary") !== null);
    expect(q("rm-summary")?.textContent).toMatch(/Loose points: \d+/);
    expect(q("rm-summary")?.textContent).toMatch(/Points: \d+/);
    await until(over);
  }, 60000);

  it("speaks Spanish and draws Spanish cards", async () => {
    await setLanguage("es");
    try {
      await play("bot");
      expect(q("rm-stock")?.textContent).toContain("Mazo · 25");
      expect(cards()[0]?.getAttribute("aria-label")).toMatch(/de (espadas|bastos|oros|copas)/);
    } finally {
      await setLanguage("en");
    }
  });
});
