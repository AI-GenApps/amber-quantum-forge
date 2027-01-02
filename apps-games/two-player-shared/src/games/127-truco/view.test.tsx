import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type Harness,
  game as makeEntry,
  mountApp,
  settle as rawSettle,
} from "../../../test/helpers";
import { DeckCard } from "../../kits/deck40/DeckCard";
import { cardName, type Skin } from "../../kits/deck40/names";
import { game } from "./index";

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
const cards = () => all("[data-testid^='tr-card-']");
const press = async (el: HTMLElement | null) => {
  if (!el) throw Error("missing");
  void act(() => el.click());
  await settle();
};

async function play(mode: "friend" | "bot", rules?: "ar" | "br") {
  const entry = makeEntry(127, "CD", {
    slug: "truco",
    name: "Truco",
    load: async () => ({ game }),
  });
  app = await mountApp({ sandbox: [entry] });
  app.services.router.push("play", {
    slug: "truco",
    mode,
    level: mode === "bot" ? 2 : null,
    seed: 4,
    ...(rules ? { options: { rules } } : {}),
  });
  await settle();
  await settle();
  frames(200);
  await settle();
}

/** Plays whatever the screen allows, through covers and summaries, until `stop`. */
async function until(stop: () => boolean) {
  for (let i = 0; i < 3000 && !stop(); i++) {
    const button = q("pass-device-ready") ?? q("tr-next") ?? q("tr-accept") ?? cards()[0] ?? null;
    if (button && button.getAttribute("aria-disabled") !== "true") await press(button);
    // A card is lifted by the first tap and thrown by the second.
    const throws = q("tr-play") as HTMLButtonElement | null;
    if (throws && !throws.disabled) await press(throws);
    frames(45);
    await settle();
  }
  expect(stop()).toBe(true);
}

const over = () => q("match")?.getAttribute("data-phase") === "match-end";
const ready = async () => {
  await press(q("pass-device-ready"));
};

describe("truco cards", () => {
  it.each(["spanish", "french"] as Skin[])("draws and names all 40 %s faces", (skin) => {
    const host = document.body.appendChild(document.createElement("div"));
    const names = new Set<string>();
    for (let id = 0; id < 40; id++) {
      void act(() => render(<DeckCard id={id} skin={skin} />, host));
      expect(host.querySelector(`[data-card='${id}']`)).not.toBeNull();
      names.add(cardName(id, skin));
    }
    expect(names.size).toBe(40);
    expect(cardName(6, "spanish")).toBe("7 of swords");
    expect(cardName(27, "spanish")).toBe("page of coins");
    expect(cardName(27, "french")).toBe("jack of diamonds");
    render(null, host);
  });
});

describe("truco on one phone, Brazilian rules", () => {
  it("turns a card up, plays with French faces and calls only truco", async () => {
    await play("friend", "br");
    expect(cards()).toHaveLength(0);
    expect(q("tr-vira")).toBeNull();
    await ready();
    expect(all("[data-testid='tr-vira'] [data-card]")).toHaveLength(1);
    expect(cards()).toHaveLength(3);
    for (const card of cards())
      expect(card.getAttribute("aria-label")).toMatch(/of (spades|clubs|diamonds|hearts)/);
    expect(q("tr-value")?.parentElement?.textContent).toContain("Play to 12");
    expect(app?.host.querySelector(".tr-count")).toBeNull();
    await press(q("tr-call"));
    expect(q("tr-say-envido")).toBeNull();
    expect(q("tr-say-truco")?.textContent).toContain("worth 3");
    await press(q("tr-say-truco"));
    frames(45);
    await settle();
    await ready();
    expect(q("tr-accept")?.textContent).toBe("Accept · 3");
    expect(q("tr-refuse")?.textContent).toBe("Refuse · 1");
    await press(q("tr-raise"));
    expect(q("tr-say-truco")?.textContent).toContain("Six");
  });

  it("lists ten rows, the four top cards first and starred", async () => {
    await play("friend", "br");
    await ready();
    await press(q("tr-order"));
    expect(all(".tr-sheet li")).toHaveLength(10);
    expect(all(".tr-sheet [data-card]")).toHaveLength(40);
    expect(all(".tr-sheet li:first-child .d40-top")).toHaveLength(4);
    expect(all(".tr-sheet .d40-top")).toHaveLength(4);
    const suits = all(".tr-sheet li:first-child [role='img']").map(
      (el) => el.getAttribute("aria-label")?.match(/of (\w+)/)?.[1],
    );
    expect(suits).toEqual(["clubs", "hearts", "spades", "diamonds"]);
  });

  it("starts with the rules of the phone's language when none are chosen", async () => {
    await play("bot");
    expect(q("tr-vira")).toBeNull();
    expect(game.options).toEqual({ rules: "ar" });
  });

  it("plays a whole match to 12, asking about the hand of eleven on the way", async () => {
    await play("friend", "br");
    let asked = 0;
    await until(() => {
      if (q("tr-status")?.textContent?.startsWith("You have 11")) asked++;
      return over();
    });
    const points = ["p1", "p2"].map((s) => Number(q(`score-${s}`)?.getAttribute("data-score")));
    expect(Math.max(...points)).toBe(12);
    expect(asked).toBeGreaterThan(0);
  }, 120_000);

  it("reaches a result against the bot", async () => {
    await play("bot", "br");
    await until(over);
    const points = ["p1", "p2"].map((s) => Number(q(`score-${s}`)?.getAttribute("data-score")));
    expect(Math.max(...points)).toBe(12);
  }, 120_000);
});

describe("truco on one phone", () => {
  it("shows no hand until the phone is handed over, and plays a card in two taps", async () => {
    await play("friend");
    expect(q("pass-device")).not.toBeNull();
    expect(cards()).toHaveLength(0);
    await ready();
    expect(cards()).toHaveLength(3);
    expect((q("tr-play") as HTMLButtonElement).disabled).toBe(true);
    const id = cards()[0]?.dataset.testid as string;
    await press(q(id));
    expect(q(id)?.getAttribute("aria-pressed")).toBe("true");
    expect((q("tr-play") as HTMLButtonElement).disabled).toBe(false);
    await press(q(id));
    frames(45);
    await settle();
    expect(q("pass-device")?.getAttribute("data-to")).toBe("p2");
    expect(cards()).toHaveLength(0);
    await ready();
    expect(all(".pt__seat--turned")).toHaveLength(1);
    expect(all("[data-testid='tr-table'] [data-card]")).toHaveLength(1);
  });

  it("calls from a panel, and the question must be answered before a card", async () => {
    await play("friend");
    await ready();
    await press(q("tr-call"));
    for (const word of ["envido", "real", "falta", "truco"])
      expect(q(`tr-say-${word}`)).not.toBeNull();
    await press(q("tr-cancel"));
    expect(q("tr-calls")).toBeNull();
    await press(q("tr-call"));
    await press(q("tr-say-truco"));
    frames(45);
    await settle();
    await ready();
    expect(q("tr-accept")?.textContent).toBe("Accept · 2");
    expect(q("tr-refuse")?.textContent).toBe("Refuse · 1");
    expect(q("tr-status")?.textContent).toContain("Truco");
    await press(cards()[0] ?? null);
    expect(q("tr-status")?.textContent).toBe("Answer first.");
    await press(q("tr-raise"));
    expect(q("tr-say-envido")).not.toBeNull();
    expect(q("tr-calls")?.textContent).toContain("Envido goes first");
    expect(q("tr-say-truco")?.textContent).toContain("Retruco");
  });

  it("leaves the hand only on the second tap, after saying what it costs", async () => {
    await play("bot");
    await until(() => q("tr-leave") !== null);
    const help = () => app?.host.querySelector(".tr-help")?.textContent;
    await press(q("tr-leave"));
    expect(q("tr-leave")?.getAttribute("aria-pressed")).toBe("true");
    expect(help()).toMatch(/Tap again to leave\. Bot gets \d+\./);
    expect(q("tr-summary")).toBeNull();
    await press(cards()[0] ?? null);
    expect(q("tr-leave")?.getAttribute("aria-pressed")).toBe("false");
    await press(q("tr-leave"));
    await press(q("tr-leave"));
    expect(q("tr-status")?.textContent ?? q("tr-summary")?.textContent).toContain("leave");
    expect(q("tr-leave")).toBeNull();
  });

  it("holds the buttons still for a moment, so a double tap calls nothing", async () => {
    pause.settled = false;
    await play("friend");
    await ready();
    for (const id of ["tr-leave", "tr-call", "tr-play"])
      expect((q(id) as HTMLButtonElement).disabled).toBe(true);
    await press(cards()[0] ?? null);
    await press(cards()[0] ?? null);
    expect(cards()).toHaveLength(3);
  });

  it("lists every card by strength", async () => {
    await play("friend");
    await ready();
    await press(q("tr-order"));
    expect(all(".tr-sheet li")).toHaveLength(14);
    expect(all(".tr-sheet [data-card]")).toHaveLength(40);
    await press(q("tr-close"));
    expect(q("tr-sheet")).toBeNull();
  });

  it("plays a whole match to a result, then covers a rematch before the hand", async () => {
    await play("friend");
    await until(over);
    expect(q("tr-summary")).not.toBeNull();
    const points = ["p1", "p2"].map((s) => Number(q(`score-${s}`)?.getAttribute("data-score")));
    expect(Math.max(...points)).toBe(15);
    await press(q("rematch-p1"));
    expect(cards()).toHaveLength(0);
    frames(200);
    await settle();
    expect(q("pass-device")).not.toBeNull();
    expect(cards()).toHaveLength(0);
  }, 120_000);

  it("never shows the bot's cards or a cover against the bot", async () => {
    await play("bot");
    expect(q("pass-device")).toBeNull();
    expect(q("tr-p1")).not.toBeNull();
    expect(q("tr-status")?.textContent).toMatch(/You play first|Bot plays first/);
    await until(() => {
      expect(all("[data-testid='tr-rival'] [data-card]")).toHaveLength(0);
      return q("tr-summary") !== null;
    });
    expect(q("pass-device")).toBeNull();
  }, 120_000);
});
