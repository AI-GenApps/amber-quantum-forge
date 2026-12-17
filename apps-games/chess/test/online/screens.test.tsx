import { afterEach, describe, expect, it } from "vitest";
import { tap } from "../helpers/board";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
} from "../helpers/env";
import { snapshotFrame, wireMatch } from "./helpers";
import { createWorld, ticketFor, type World } from "./world";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const open = async (route: RouteSpec, setup: (world: World) => void = () => undefined) => {
  let world: World | null = null;
  const test = await createTestEnv({
    route,
    save: (base) => ({
      ...base,
      onboardingDone: true,
      settings: { ...base.settings, appDesign: "classic" },
    }),
  });
  world = createWorld(test.adapter, () => test.time.now);
  setup(world);
  const patched = { ...test.env, online: world.online };
  mounted = await mountApp(patched);
  await flush(8);
  return { root: mounted.container, world, test };
};

const screenName = (root: ParentNode): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

describe("online lobby", () => {
  it("shows the profile and the six quick-match controls", async () => {
    const { root } = await open({ name: "online", params: undefined });
    expect(root.querySelector('[data-online-profile="Alice"]')).not.toBeNull();
    expect(root.querySelectorAll("[data-quick]")).toHaveLength(6);
    expect(root.querySelector('[data-quick="1+0"]')).not.toBeNull();
  });

  it("discloses that online matches may include AI opponents", async () => {
    const { root } = await open({ name: "online", params: undefined });
    expect(root.querySelector("[data-opponents-note]")?.textContent).toBe(
      "Online matches may include AI opponents when no other player is available.",
    );
  });

  it("asks for a nickname while the server still holds the generated one", async () => {
    const { root } = await open({ name: "online", params: undefined }, (world) => {
      world.profile = { ...world.profile, nickname: "Player1234" };
    });
    expect(root.querySelector("[data-nickname-input]")).not.toBeNull();
    expect(root.querySelector<HTMLButtonElement>('[data-quick="1+0"]')?.disabled).toBe(true);
  });

  it("goes to the game once a quick match pairs", async () => {
    const { root, world } = await open({ name: "online", params: undefined }, (w) => {
      w.ticket = ticketFor({ status: "matched", matchId: "match-1" });
    });
    await click(root.querySelector('[data-quick="1+0"]'));
    await flush(8);
    expect(world.requests).toContain("POST /api/games/chess/quickmatch");
    expect(screenName(root)).toBe("online-game");
  });

  it("rejects a malformed code and joins a good one", async () => {
    const { root, world } = await open({ name: "online", params: undefined });
    const input = root.querySelector<HTMLInputElement>("[data-room-code-input]");
    if (input === null) throw new Error("no input");
    input.value = "nope";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await click(byText(root, "button", "Join"));
    expect(root.querySelector("[data-room-code-error]")).not.toBeNull();
    input.value = "abc234";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    await click(byText(root, "button", "Join"));
    await flush(8);
    expect(world.requests).toContain("POST /api/games/chess/rooms/ABC234/join");
    expect(screenName(root)).toBe("online-game");
  });

  it("offers the invite from a ?room link and lists a game in progress", async () => {
    const { root } = await open({ name: "online", params: { joinCode: "abc234" } }, (world) => {
      world.active = [wireMatch({ yourColor: "white" })];
    });
    expect(root.querySelector('[data-online-invite="ABC234"]')).not.toBeNull();
    expect(root.querySelector('[data-active-game="match-1"]')).not.toBeNull();
  });
});

describe("joining a room", () => {
  it("says why a room cannot be joined", async () => {
    const { root } = await open(
      { name: "onlineRoom", params: { role: "guest", code: "ABC234" } },
      (world) => {
        world.joinError = { status: 404, code: "chess_room_not_found" };
      },
    );
    expect(root.querySelector('[data-room-problem="not-found"]')).not.toBeNull();
  });

  it("shows a hosted room's code while waiting", async () => {
    const { root } = await open(
      {
        name: "onlineRoom",
        params: { role: "host", control: { baseMs: 60_000, incMs: 0 } as never, rated: false },
      },
      (world) => {
        world.room = {
          code: "ABC234",
          status: "open",
          host: { nickname: "Alice" },
          timeControl: { baseSeconds: 60, incrementSeconds: 0 },
          rated: false,
          matchId: null,
          expiresAt: "2026-12-11T12:30:00.000Z",
          invite: { code: "ABC234", url: "https://chess.test/?room=ABC234" },
        };
      },
    );
    expect(root.querySelector('[data-room-code="ABC234"]')).not.toBeNull();
  });
});

describe("online game", () => {
  const play = async (match = wireMatch()) => {
    const opened = await open({ name: "onlineGame", params: { matchId: "match-1" } }, (world) => {
      world.match = match;
    });
    opened.world.last().open();
    opened.world.last().receive(snapshotFrame(match));
    await flush(8);
    return opened;
  };

  it("shows the board, both players and a live connection", async () => {
    const { root } = await play();
    expect(root.querySelector('[data-square="e2"]')).not.toBeNull();
    expect(root.textContent).toContain("Alice");
    expect(root.textContent).toContain("Bruno");
    expect(root.querySelector("[data-conn]")).toBeNull();
  });

  it("sends the move over the socket and shows it before the server answers", async () => {
    const { root, world } = await play();
    await tap(root, "e2");
    await tap(root, "e4");
    const sent = world.last().sent.find((frame) => frame.t === "move");
    expect(sent).toMatchObject({ uci: "e2e4", expectedSeq: 1 });
  });

  it("shows the reconnecting banner when the socket drops", async () => {
    const { root, world } = await play();
    world.last().drop(1006);
    await flush(4);
    expect(root.querySelector("[data-conn]")).not.toBeNull();
  });

  it("answers a draw offer and shows chat from the opponent", async () => {
    const moved = wireMatch({
      seq: 5,
      moves: ["e2e4", "e7e5"],
      drawOfferBy: "black",
      white: wireMatch().white,
    });
    const { root, world } = await play(moved);
    expect(root.querySelector("[data-draw-offer]")).not.toBeNull();
    world.last().receive({
      t: "event",
      matchId: "match-1",
      seq: 6,
      type: "chat",
      actorUid: "u-black",
      clientId: null,
      payload: { by: "black", phrase: "good_luck" },
      createdAt: "2026-12-11T12:00:09.000Z",
    });
    await flush(4);
    expect(root.querySelector("[data-chat-line]")).not.toBeNull();
  });

  it("shows the rating change on the result sheet", async () => {
    const { root, world } = await play();
    world.last().receive({
      t: "event",
      matchId: "match-1",
      seq: 2,
      type: "ended",
      actorUid: null,
      clientId: null,
      payload: {
        status: "finished",
        result: "1-0",
        reason: "resign",
        ratings: { white: { after: 1216, delta: 16 }, black: { after: 1214, delta: -16 } },
      },
      createdAt: "2026-12-11T12:00:09.000Z",
    });
    await flush(6);
    const line = root.querySelector("[data-result-rating]");
    expect(line?.getAttribute("data-result-rating")).toBe("1216");
    expect(line?.getAttribute("data-result-delta")).toBe("16");
  });

  it("explains a game that cannot be found", async () => {
    const opened = await open({ name: "onlineGame", params: { matchId: "match-1" } }, (world) => {
      world.matchMissing = true;
    });
    await flush(6);
    expect(opened.root.querySelector("[data-online-fatal]")).not.toBeNull();
  });
});

describe("invite link", () => {
  it("opens the lobby with the room after boot and removes the code from the address", async () => {
    window.history.replaceState(null, "", "/?room=abc234");
    try {
      const { root } = await open({ name: "boot" });
      expect(screenName(root)).toBe("online");
      expect(root.querySelector('[data-online-invite="ABC234"]')).not.toBeNull();
      expect(window.location.search).toBe("");
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("goes home as usual without a room in the address", async () => {
    const { root } = await open({ name: "boot" });
    expect(screenName(root)).toBe("home");
  });
});
