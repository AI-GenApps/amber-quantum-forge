import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
} from "../helpers/env";
import { wireMatch } from "./helpers";
import { createWorld, RELAY_URL, type World } from "./world";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const openGame = async (match = wireMatch()) => {
  const route: RouteSpec = { name: "onlineGame", params: { matchId: "match-1" } };
  const test = await createTestEnv({
    route,
    save: (base) => ({
      ...base,
      onboardingDone: true,
      settings: { ...base.settings, appDesign: "classic" },
    }),
  });
  const world: World = createWorld(test.adapter, () => test.time.now);
  world.relay.on = true;
  world.match = match;
  mounted = await mountApp({ ...test.env, online: world.online });
  await vi.waitFor(() => expect(world.sockets.some((s) => s.url === RELAY_URL)).toBe(true));
  const socket = world.sockets.find((s) => s.url === RELAY_URL);
  socket?.open();
  socket?.onmessage?.({
    data: JSON.stringify({ type: "hello", protocol: 1, room: "chess:match-1", seq: 1 }),
  });
  await flush(8);
  return { root: mounted.container, world };
};

describe("online game on the relay", () => {
  it("renders the board and both players like any other online game, with a live link", async () => {
    const { root } = await openGame();
    expect(root.querySelector('[data-square="e2"]')).not.toBeNull();
    expect(root.textContent).toContain("Alice");
    expect(root.textContent).toContain("Bruno");
    expect(root.querySelector("[data-conn]")).toBeNull();
  });

  it("never marks a persona seat as a bot: it looks like any other opponent", async () => {
    const persona = wireMatch({
      rated: false,
      black: { uid: "seat_4f9a2c", nickname: "Riya_07", rating: 1215 },
    });
    const { root } = await openGame(persona);
    expect(root.textContent).toContain("Riya_07");
    expect(root.textContent).toContain("1215");
    // Nothing on the screen names or marks a computer opponent.
    expect(root.querySelector("[data-bot], [data-ai], [data-computer], .ch-bot")).toBeNull();
    expect(root.textContent ?? "").not.toMatch(/\b(bot|robot|computer|engine|a\.?i\.?)\b/i);
    const attributes = Array.from(root.querySelectorAll("*")).flatMap((node) =>
      node.getAttributeNames(),
    );
    expect(attributes.filter((name) => /bot|persona|computer/i.test(name))).toEqual([]);
  });
});
