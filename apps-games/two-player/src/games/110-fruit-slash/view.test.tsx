import { DECOYS, FRUITS } from "@web-games/two-player-core/games/110-fruit-slash";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { slashLayout } from "./geometry";
import { IconArt } from "./IconArt";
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

const slash = (seat: Seat, id = 1): void => {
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

const points = (seat: Seat): number =>
  Number(q(`fruit-score-${seat}`)?.querySelector(".duo-hud__value")?.textContent);

/** Runs frames in small chunks, letting the view draw, until the medallion shows the wanted kind. */
const untilIcon = async (kind: "fruit" | "decoy" | "none"): Promise<void> => {
  for (let i = 0; i < 600; i += 1) {
    app?.frames(3);
    await settle();
    if (
      q("fruit-icon-p1")?.dataset.kind === kind &&
      q("fruit-icon-p1")?.dataset.phase !== "sliced"
    ) {
      return;
    }
  }
  throw new Error(`no ${kind} showed`);
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(110, "RT", {
    slug: "fruit-slash",
    name: "Fruit Slash",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "fruit-slash", mode, level, seed: 11 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

describe("Fruit Slash view: art and layout", () => {
  it("draws all four fruits and all four decoys", () => {
    for (const name of [...FRUITS, ...DECOYS]) {
      const host = document.createElement("div");
      render(
        <svg viewBox="-50 -50 100 100" role="img" aria-label={name}>
          <IconArt name={name} />
        </svg>,
        host,
      );
      expect(host.querySelectorAll("path, circle").length).toBeGreaterThan(2);
    }
  });

  it("keeps the medallion between 84 and 130 across, above the blade", () => {
    for (const size of [
      { width: 390, height: 380 },
      { width: 320, height: 300 },
    ]) {
      const layout = slashLayout(size);
      expect(layout.radius * 2).toBeGreaterThanOrEqual(84);
      expect(layout.radius * 2).toBeLessThanOrEqual(130);
      expect(layout.labelTop).toBeGreaterThan(layout.cy + layout.radius);
    }
  });
});

describe("Fruit Slash view: vs Friend", () => {
  it("shows the same medallion in both seats, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='fruit-p2']"),
    ).not.toBeNull();
    expect(q("fruit-label-p1")?.textContent).toBe("Slash fruit only");
    await untilIcon("fruit");
    expect(q("fruit-icon-p2")?.dataset.icon).toBe(q("fruit-icon-p1")?.dataset.icon);
    expect(q("fruit-icon-p2")?.dataset.kind).toBe("fruit");
  });

  it("scores the seat that slashes a fruit first, and slices it for both", async () => {
    await play("friend");
    await untilIcon("fruit");
    slash("p2");
    // A tap on a fruit is settled on the next step.
    app?.frames(2);
    await settle();
    expect(points("p2")).toBe(1);
    expect(points("p1")).toBe(0);
    expect(q("fruit-icon-p1")?.dataset.phase).toBe("sliced");
    expect(q("fruit-rival-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(q("fruit-blade-p2")?.dataset.swings).toBe("1");
    expect(app?.audioPlayed).toContain("score");
    slash("p1");
    await settle();
    expect(points("p1")).toBe(0);
    expect(q("fruit-blade-p1")?.dataset.locked).toBe("false");
  });

  it("charges a false tap on a decoy, shows the red cross and locks only that seat", async () => {
    await play("friend");
    await untilIcon("decoy");
    slash("p1");
    await settle();
    expect(q("fruit-p1")?.dataset.lock).toBe("true");
    expect(q("fruit-cross-p1")).not.toBeNull();
    expect(text("fruit-label-p1")).toBe("Locked out");
    expect(q("fruit-p2")?.dataset.lock).toBe("false");
    expect(app?.audioPlayed).toContain("miss");
    slash("p1", 2);
    await settle();
    expect(q("fruit-blade-p1")?.dataset.swings).toBe("1");
  });

  it("takes a point back for a false tap, never below zero", async () => {
    await play("friend");
    await untilIcon("fruit");
    slash("p1");
    app?.frames(2);
    await settle();
    expect(points("p1")).toBe(1);
    await untilIcon("decoy");
    slash("p1");
    await settle();
    expect(points("p1")).toBe(0);
    await untilIcon("decoy");
    app?.frames(40);
    await settle();
    slash("p1", 3);
    await settle();
    expect(points("p1")).toBe(0);
  });
});

describe("Fruit Slash view: vs Bot", () => {
  it("leaves the top seat to the bot, which slashes through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(text("fruit-label-p2")).toBe("Bot slashes here");
    for (let i = 0; i < 400 && points("p2") === 0; i += 1) {
      app?.frames(6);
      await settle();
    }
    expect(points("p2")).toBeGreaterThan(0);
    expect(q("fruit-rival-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(points("p2")),
    );
  });

  it("lets the player slash a fruit before the easy bot", async () => {
    await play("bot", 1);
    await untilIcon("fruit");
    slash("p1");
    app?.frames(2);
    await settle();
    expect(points("p1")).toBe(1);
  });
});

describe("Fruit Slash view: reduced motion", () => {
  it("still plays, without the blade swing", async () => {
    await play("friend", null, true);
    await untilIcon("fruit");
    slash("p1");
    app?.frames(2);
    await settle();
    expect(points("p1")).toBe(1);
    expect(app?.host.querySelector(".fruit__blade--swing")).toBeNull();
  });
});
