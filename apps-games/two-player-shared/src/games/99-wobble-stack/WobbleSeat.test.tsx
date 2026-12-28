import { HULL_IDS } from "@web-games/two-player-core/games/19-critter-stack";
import { core as wobbleStackCore } from "@web-games/two-player-core/games/99-wobble-stack";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { createStackRig } from "../19-critter-stack/testkit";
import { Blob, BlobDefs } from "./Blobs";
import { game } from "./index";
import { WobbleSeat } from "./WobbleSeat";

const rig = createStackRig({ id: 99, slug: "wobble-stack", name: "Wobble Stack", game });
afterEach(() => rig.close());

const dropButton = (seat: "p1" | "p2"): HTMLButtonElement =>
  rig.inSeat(seat, `drop-${seat}`) as HTMLButtonElement;

describe("Wobble Stack view: contract", () => {
  it("exports the game module with its own core and the blob seat view", () => {
    expect(game.core).toBe(wobbleStackCore);
    expect(game.core.id).toBe("99-wobble-stack");
    expect(game.Seat).toBe(WobbleSeat);
  });
});

describe("Wobble Stack view: vs Friend", () => {
  it("draws soft blobs on the blue-violet backdrop in both seats, the top seat turned", async () => {
    await rig.open("friend");
    expect(
      rig.host().host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='stack-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(rig.inSeat(seat, `stack-${seat}`)?.dataset.game).toBe("wobble");
      expect(rig.inSeat(seat, "hover")?.querySelector("[data-art='blob']")).not.toBeNull();
      expect(rig.inSeat(seat, "hover")?.querySelector("[data-art='critter']")).toBeNull();
      expect(rig.inSeat(seat, "scene")?.querySelector("radialGradient")).not.toBeNull();
    }
    expect(dropButton("p1").disabled).toBe(false);
    expect(dropButton("p2").disabled).toBe(true);
    expect(rig.inSeat("p2", "waiting-p2")).not.toBeNull();
  });

  it("slides, turns and drops for the seat whose turn it is, then hands over", async () => {
    await rig.open("friend");
    rig.pointer("p1", "pointerdown", 1, 100, 150);
    rig.pointer("p1", "pointermove", 1, 130, 150);
    await rig.run(100);
    rig.pointer("p1", "pointerup", 1, 130, 150);
    expect(rig.hoverX("p1")).toBeLessThan(55);
    expect(rig.hoverX("p1")).toBeGreaterThan(45);
    rig.pointer("p1", "pointerdown", 2, 200, 150);
    rig.pointer("p1", "pointerup", 2, 200, 150);
    await rig.run(10);
    expect(rig.turns("p1")).toBe(1);
    dropButton("p1").click();
    await rig.run(400);
    expect(rig.pieces("p2")).toBe(1);
    expect(rig.active("p2")).toBe("p2");
    expect(dropButton("p2").disabled).toBe(false);
  });
});

describe("Wobble Stack view: art", () => {
  it("draws every hull as a glossy blob with a face and its own gradient", () => {
    const host = document.createElement("div");
    document.body.append(host);
    for (const hull of HULL_IDS) {
      render(
        <svg aria-hidden="true">
          <defs>
            <BlobDefs scope="t" />
          </defs>
          <Blob hull={hull} scope="t" />
        </svg>,
        host,
      );
      const art = host.querySelector("[data-art='blob']");
      expect(art?.querySelector("circle[r='5'], path")).not.toBeNull();
      expect(art?.querySelectorAll("circle[r='0.65']").length).toBe(2);
      expect(host.querySelector(`#blob-${hull}-t`)).not.toBeNull();
      expect(art?.innerHTML).toContain(`url(#blob-${hull}-t)`);
    }
    host.remove();
  });
});

describe("Wobble Stack view: vs Bot", () => {
  it("plays the bot seat through the same actions", async () => {
    await rig.open("bot", 2);
    expect(rig.q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(dropButton("p2").disabled).toBe(true);
    dropButton("p1").click();
    for (let chunk = 0; chunk < 90 && rig.pieces("p1") < 2; chunk += 1) {
      await rig.run(15);
    }
    expect(rig.pieces("p1")).toBeGreaterThanOrEqual(2);
    expect(rig.inSeat("p1", "tower")?.querySelectorAll("[data-owner='p2']").length).toBe(1);
  });
});

describe("Wobble Stack view: motion", () => {
  it("marks the picture as reduced when the system asks for less motion", async () => {
    await rig.open("friend", null, { systemReducedMotion: () => true });
    expect(rig.q("stack-p1")?.getAttribute("data-reduced")).toBe("true");
  });
});
