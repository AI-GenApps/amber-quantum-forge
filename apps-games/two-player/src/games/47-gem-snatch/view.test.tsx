import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { Vault } from "./GemArt";
import { gemLayout } from "./geometry";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const text = (id: string): string => q(id)?.textContent ?? "";

type Seat = "p1" | "p2";

const grab = (seat: Seat, id = 1): void => {
  for (const type of ["pointerdown", "pointerup"]) {
    q(`zone-${seat}`)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: 9,
        clientY: 9,
      }),
    );
  }
};

const won = (seat: Seat): number =>
  app?.host.querySelectorAll(`[data-testid='gem-pips-${seat}'] [data-on='true']`).length ?? 0;

/** Runs frames in small chunks, letting the view draw, until the seat's lid is open. */
const untilOpen = async (): Promise<void> => {
  for (let i = 0; i < 200; i += 1) {
    app?.frames(4);
    await settle();
    if (q("gem-p1")?.dataset.lid === "open") return;
  }
  throw new Error("the lid never opened");
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(47, "RT", {
    slug: "gem-snatch",
    name: "Gem Snatch",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "gem-snatch", mode, level, seed: 3 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

describe("Gem Snatch view: art and layout", () => {
  it("keeps the vault above the hand and the hand reach above its rest", () => {
    const layout = gemLayout({ width: 390, height: 380 });
    expect(layout.gemY).toBeLessThan(layout.restY);
    expect(layout.reachY).toBeLessThan(layout.restY);
    expect(gemLayout({ width: 320, height: 300 }).restY).toBeGreaterThan(
      gemLayout({ width: 320, height: 300 }).vaultTop,
    );
  });

  it("draws a closed lid, a wobbling lid with a flash for a flicker, and a lid slid aside when open", () => {
    const host = document.createElement("div");
    const lid = (props: { open: boolean; flicker: boolean }) => {
      render(<Vault {...props} gem glint={0} />, host);
      return host.querySelector<SVGGElement>(".gem-lid");
    };
    expect(lid({ open: false, flicker: false })?.getAttribute("transform")).toBe("translate(0 0)");
    const wobble = lid({ open: false, flicker: true });
    expect(wobble?.getAttribute("transform")).toContain("rotate(-4");
    expect(host.querySelectorAll("rect[stroke-width='5']")).toHaveLength(1);
    expect(lid({ open: true, flicker: false })?.getAttribute("transform")).toContain(
      "translate(104",
    );
  });
});

describe("Gem Snatch view: vs Friend", () => {
  it("draws the vault and a hand in both seats, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='gem-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`gem-vault-${seat}`)).not.toBeNull();
      expect(q(`gem-hand-${seat}`)?.dataset.state).toBe("idle");
      expect(q(`gem-${seat}`)?.dataset.lid).toBe("closed");
      expect(text(`gem-label-${seat}`)).toBe("Wait for the lid");
    }
  });

  it("scores the seat that grabs after the lid opens, and only that seat", async () => {
    await play("friend");
    await untilOpen();
    expect(q("gem-p2")?.dataset.lid).toBe("open");
    expect(text("gem-label-p1")).toBe("Grab!");
    grab("p2");
    // The grab is settled on the next step.
    app?.frames(2);
    await settle();
    expect(q("gem-hand-p2")?.dataset.state).toBe("lunge");
    expect(q("gem-hand-p1")?.dataset.state).toBe("idle");
    expect(text("gem-label-p2")).toBe("Got it!");
    expect(text("gem-label-p1")).toBe("Too slow");
    expect(won("p2")).toBe(1);
    expect(won("p1")).toBe(0);
    expect(q("gem-rival-p1")?.querySelectorAll("[data-on='true']")).toHaveLength(1);
    expect(app?.audioPlayed).toContain("tap");
  });

  it("loses the round for a grab before the lid opens; a second finger changes nothing", async () => {
    await play("friend");
    expect(q("gem-p1")?.dataset.lid).toBe("closed");
    grab("p1", 1);
    grab("p1", 2);
    app?.frames(2);
    await settle();
    expect(q("gem-hand-p1")?.dataset.state).toBe("dropped");
    expect(text("gem-label-p1")).toBe("Too early!");
    expect(text("gem-label-p2")).toBe("Rival jumped!");
    expect(won("p2")).toBe(1);
    expect(won("p1")).toBe(0);
    expect(app?.audioPlayed).toContain("miss");
  });

  it("never shows a flicker together with an open lid", async () => {
    await play("friend");
    for (let i = 0; i < 80 && q("gem-p1")?.dataset.lid !== "open"; i += 1) {
      app?.frames(4);
      await settle();
      const el = q("gem-p1");
      if (el?.dataset.flicker === "true") expect(el.dataset.lid).toBe("closed");
    }
    expect(q("gem-p1")?.dataset.lid).toBe("open");
  });
});

describe("Gem Snatch view: vs Bot", () => {
  it("leaves the top seat to the bot, which grabs through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(text("gem-label-p2")).toBe("Bot is watching");
    for (let i = 0; i < 100 && won("p2") === 0; i += 1) {
      app?.frames(6);
      await settle();
    }
    expect(won("p2")).toBe(1);
    expect(q("gem-hand-p2")?.dataset.state).toBe("lunge");
  });

  it("lets the player beat the bot to the gem", async () => {
    await play("bot", 1);
    await untilOpen();
    grab("p1");
    app?.frames(2);
    await settle();
    expect(won("p1")).toBe(1);
    expect(text("gem-label-p1")).toBe("Got it!");
  });
});

describe("Gem Snatch view: reduced motion", () => {
  it("still plays without lid and hand transitions", async () => {
    await play("friend", null, true);
    expect(app?.host.querySelector(".duo-reduced")).not.toBeNull();
    await untilOpen();
    grab("p1");
    app?.frames(2);
    await settle();
    expect(won("p1")).toBe(1);
  });
});
