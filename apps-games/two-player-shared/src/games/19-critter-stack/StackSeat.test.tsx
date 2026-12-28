import { core as critterStackCore } from "@web-games/two-player-core/games/19-critter-stack";
import { afterEach, describe, expect, it } from "vitest";
import { CritterSeat } from "./CritterSeat";
import { game } from "./index";
import { createStackRig } from "./testkit";

const rig = createStackRig({ id: 19, slug: "critter-stack", name: "Critter Stack", game });
afterEach(() => rig.close());

const disabled = (seat: "p1" | "p2"): boolean =>
  (rig.inSeat(seat, `drop-${seat}`) as HTMLButtonElement | null)?.disabled ?? true;

describe("Critter Stack view: contract", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(critterStackCore);
    expect(game.Seat).toBe(CritterSeat);
  });
});

describe("Critter Stack view: vs Friend", () => {
  it("draws the same tower in both seats, the top seat turned half a turn", async () => {
    await rig.open("friend");
    expect(rig.q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(
      rig.host().host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='stack-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(rig.inSeat(seat, "platform")).not.toBeNull();
      expect(rig.inSeat(seat, "hover")?.dataset.hull).toBeTruthy();
      expect(rig.inSeat(seat, `next-${seat}`)?.dataset.hull).toBeTruthy();
      expect(rig.inSeat(seat, `stack-${seat}`)?.dataset.game).toBe("critter");
      expect(rig.pieces(seat)).toBe(0);
    }
    // Only the seat whose turn it is can drop; the other half is dimmed and says it waits.
    expect(rig.active("p1")).toBe("p1");
    expect(disabled("p1")).toBe(false);
    expect(disabled("p2")).toBe(true);
    expect(rig.inSeat("p2", "waiting-p2")).not.toBeNull();
    expect(rig.inSeat("p1", "waiting-p1")).toBeNull();
    expect(rig.inSeat("p1", "status-p1")?.textContent).toBe("Your turn");
    expect(rig.inSeat("p2", "status-p2")?.textContent).toBe("Red's turn");
  });

  it("slides the hovering piece by dragging, and both seats see it move", async () => {
    await rig.open("friend");
    const before = rig.hoverX("p1");
    rig.pointer("p1", "pointerdown", 1, 100, 150);
    rig.pointer("p1", "pointermove", 1, 380, 150);
    await rig.run(100);
    expect(before).toBeLessThan(65);
    expect(rig.hoverX("p1")).toBeGreaterThan(90);
    expect(rig.hoverX("p2")).toBe(rig.hoverX("p1"));
    expect(Number(rig.inSeat("p1", "slide-knob")?.dataset.x)).toBeGreaterThan(90);
    rig.pointer("p1", "pointerup", 1, 380, 150);
  });

  it("turns the piece by 45 degrees on a quick tap and does not slide it", async () => {
    await rig.open("friend");
    const before = rig.hoverX("p1");
    expect(rig.turns("p1")).toBe(0);
    rig.pointer("p1", "pointerdown", 1, 300, 150);
    rig.pointer("p1", "pointerup", 1, 300, 150);
    await rig.run(30);
    expect(rig.turns("p1")).toBe(1);
    expect(rig.hoverX("p1")).toBe(before);
    expect(rig.inSeat("p1", "hover")?.getAttribute("transform")).toContain("rotate(45.00)");
  });

  it("ignores touches in the seat that is waiting", async () => {
    await rig.open("friend");
    rig.pointer("p2", "pointerdown", 7, 300, 150);
    rig.pointer("p2", "pointerup", 7, 300, 150);
    rig.pointer("p2", "pointerdown", 8, 100, 150);
    rig.pointer("p2", "pointermove", 8, 380, 150);
    await rig.run(60);
    expect(rig.turns("p1")).toBe(0);
    expect(rig.hoverX("p1")).toBeLessThan(65);
  });

  it("drops on the DROP button and passes the turn to the other seat", async () => {
    await rig.open("friend");
    (rig.inSeat("p1", "drop-p1") as HTMLButtonElement).click();
    await rig.run(400);
    expect(rig.pieces("p1")).toBe(1);
    expect(rig.pieces("p2")).toBe(1);
    expect(rig.active("p2")).toBe("p2");
    expect(disabled("p2")).toBe(false);
    expect(disabled("p1")).toBe(true);
    expect(rig.inSeat("p1", "status-p1")?.textContent).toBe("Blue's turn");
    expect(rig.inSeat("p1", "waiting-p1")).not.toBeNull();
    expect(
      rig.inSeat("p1", "tower")?.querySelector("[data-testid='piece']")?.getAttribute("data-owner"),
    ).toBe("p1");
  });

  it("the seat whose turn it now is can slide; the first seat is locked out", async () => {
    await rig.open("friend");
    (rig.inSeat("p1", "drop-p1") as HTMLButtonElement).click();
    await rig.run(400);
    rig.pointer("p1", "pointerdown", 1, 300, 150);
    rig.pointer("p1", "pointerup", 1, 300, 150);
    rig.pointer("p2", "pointerdown", 2, 300, 150);
    rig.pointer("p2", "pointerup", 2, 300, 150);
    await rig.run(20);
    expect(rig.turns("p2")).toBe(1);
  });

  it("drops by itself when the turn timer runs out", async () => {
    await rig.open("friend");
    await rig.run(8 * 60 + 40);
    expect(rig.pieces("p1")).toBe(1);
  });
});

describe("Critter Stack view: vs Bot", () => {
  it("gives the bot seat no touches and no live DROP button", async () => {
    await rig.open("bot", 3);
    expect(rig.q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(disabled("p2")).toBe(true);
    expect(rig.inSeat("p2", "drop-p2")?.textContent).toContain("Bot");
    expect(rig.inSeat("p1", "status-p1")?.textContent).toBe("Your turn");
    expect(rig.inSeat("p2", "status-p2")?.textContent).toBe("Waiting");
  });

  it("lets the bot place its piece through the same actions after the player drops", async () => {
    await rig.open("bot", 3);
    (rig.inSeat("p1", "drop-p1") as HTMLButtonElement).click();
    let turnsSeen = 0;
    for (let chunk = 0; chunk < 80 && rig.pieces("p1") < 2; chunk += 1) {
      await rig.run(15);
      if (rig.active("p1") === "p2" && turnsSeen === 0) {
        turnsSeen = 1;
        expect(rig.inSeat("p1", "status-p1")?.textContent).toBe("Bot's turn");
        expect(rig.inSeat("p2", "status-p2")?.textContent).toBe("Bot's turn");
      }
    }
    expect(turnsSeen).toBe(1);
    expect(rig.pieces("p1")).toBeGreaterThanOrEqual(2);
    expect(rig.inSeat("p1", "tower")?.querySelectorAll("[data-owner='p2']").length).toBe(1);
  });
});

describe("Critter Stack view: motion", () => {
  it("marks the picture as reduced when the system asks for less motion", async () => {
    await rig.open("friend", null, { systemReducedMotion: () => true });
    expect(rig.q("stack-p1")?.getAttribute("data-reduced")).toBe("true");
  });
});
