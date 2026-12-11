import { createMemoryAdapter } from "@web-games/kit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearRoomLink, readRoomLink } from "../../src/online/deeplink";
import {
  createRoomHost,
  createSearch,
  inviteContent,
  parseRoomCode,
  ROOM_POLL_MS,
  SEARCH_POLL_MS,
} from "../../src/online/lobby";
import { ApiError } from "../../src/online/net/http";
import { createOnline, socketUrl, validNickname } from "../../src/online/service";
import type { WireRoom, WireTicket } from "../../src/online/wire";
import { fakeApi, socketFactory } from "./helpers";

const CONTROL = { baseSeconds: 60, incrementSeconds: 0 };
const ticket = (overrides: Partial<WireTicket> = {}): WireTicket => ({
  id: "t1",
  status: "waiting",
  matchId: null,
  timeControl: CONTROL,
  rated: true,
  rating: 1200,
  window: 100,
  expiresAt: "2026-12-11T12:05:00.000Z",
  ...overrides,
});
const room = (overrides: Partial<WireRoom> = {}): WireRoom => ({
  code: "ABC234",
  status: "open",
  host: { uid: "u1", nickname: "Alice" },
  timeControl: CONTROL,
  rated: false,
  matchId: null,
  expiresAt: "2026-12-11T12:30:00.000Z",
  invite: { code: "ABC234", url: null },
  ...overrides,
});

describe("room codes and links", () => {
  it("accepts a bare code, a spaced code and an invite link, and rejects the rest", () => {
    expect(parseRoomCode("abc234")).toBe("ABC234");
    expect(parseRoomCode(" abc-234 ")).toBe("ABC234");
    expect(parseRoomCode("https://chess.test/?room=abc234")).toBe("ABC234");
    expect(parseRoomCode("ABC10O")).toBeNull();
    expect(parseRoomCode("short")).toBeNull();
  });

  it("reads and clears the room parameter of the address", () => {
    expect(readRoomLink({ search: "?room=abc234&x=1" })).toBe("ABC234");
    expect(readRoomLink({ search: "?room=nope" })).toBeNull();
    expect(readRoomLink({ search: "" })).toBeNull();
    expect(readRoomLink(undefined)).toBeNull();
    const replaceState = vi.fn();
    clearRoomLink({ search: "?room=ABC234&x=1", pathname: "/play", hash: "#h" }, { replaceState });
    expect(replaceState).toHaveBeenCalledWith(null, "", "/play?x=1#h");
    replaceState.mockClear();
    clearRoomLink({ search: "?x=1", pathname: "/", hash: "" }, { replaceState });
    expect(replaceState).not.toHaveBeenCalled();
  });

  it("builds the invite from the server link, else from the origin, else the code alone", () => {
    expect(
      inviteContent(
        room({ invite: { code: "ABC234", url: "https://s/?room=ABC234" } }),
        "https://o",
        "T",
        "X",
      ).url,
    ).toBe("https://s/?room=ABC234");
    expect(inviteContent(room(), "https://o", "T", "X").url).toBe("https://o/?room=ABC234");
    expect(inviteContent(room(), null, "T", "X")).toEqual({ title: "T", text: "X" });
  });
});

describe("quick match search", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("polls its ticket until it pairs", async () => {
    const getTicket = vi
      .fn()
      .mockResolvedValueOnce(ticket())
      .mockResolvedValueOnce(ticket({ status: "matched", matchId: "m9" }));
    const api = fakeApi({ createTicket: vi.fn(async () => ticket()), getTicket });
    const search = createSearch(api);
    await search.start(CONTROL, true);
    expect(search.state.get().phase).toBe("searching");
    await vi.advanceTimersByTimeAsync(SEARCH_POLL_MS * 2);
    expect(search.state.get()).toMatchObject({ phase: "matched", matchId: "m9" });
    await vi.advanceTimersByTimeAsync(SEARCH_POLL_MS * 3);
    expect(getTicket).toHaveBeenCalledTimes(2);
  });

  it("cancels the ticket, and takes the game if it paired meanwhile", async () => {
    const cancelTicket = vi.fn(async () => ticket({ status: "cancelled" }));
    const api = fakeApi({ createTicket: vi.fn(async () => ticket()), cancelTicket });
    const search = createSearch(api);
    await search.start(CONTROL, false);
    await search.cancel();
    expect(cancelTicket).toHaveBeenCalledWith("t1");
    expect(search.state.get().phase).toBe("idle");

    const late = fakeApi({
      createTicket: vi.fn(async () => ticket()),
      cancelTicket: vi.fn(async () => {
        throw new ApiError(409, "chess_ticket_not_cancellable", "paired");
      }),
      getTicket: vi.fn(async () => ticket({ status: "matched", matchId: "m3" })),
    });
    const second = createSearch(late);
    await second.start(CONTROL, false);
    await second.cancel();
    expect(second.state.get()).toMatchObject({ phase: "matched", matchId: "m3" });
  });

  it("reports an expired ticket and a server error", async () => {
    const expired = createSearch(
      fakeApi({ createTicket: vi.fn(async () => ticket({ status: "expired" })) }),
    );
    await expired.start(CONTROL, true);
    expect(expired.state.get().phase).toBe("expired");
    const broken = createSearch(
      fakeApi({
        createTicket: vi.fn(async () => {
          throw new ApiError(429, "rate_limited", "slow down");
        }),
      }),
    );
    await broken.start(CONTROL, true);
    expect(broken.state.get()).toMatchObject({ phase: "error", errorCode: "rate_limited" });
  });
});

describe("private room host", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("creates a room and waits for a guest", async () => {
    const getRoom = vi
      .fn()
      .mockResolvedValueOnce(room())
      .mockResolvedValueOnce(room({ status: "matched", matchId: "m1" }));
    const host = createRoomHost(fakeApi({ createRoom: vi.fn(async () => room()), getRoom }));
    await host.create(CONTROL, false);
    expect(host.state.get().room?.code).toBe("ABC234");
    await vi.advanceTimersByTimeAsync(ROOM_POLL_MS * 2);
    expect(host.state.get().matchId).toBe("m1");
    await vi.advanceTimersByTimeAsync(ROOM_POLL_MS * 3);
    expect(getRoom).toHaveBeenCalledTimes(2);
  });

  it("cancels an open room", async () => {
    const cancelRoom = vi.fn(async () => room({ status: "cancelled" }));
    const host = createRoomHost(fakeApi({ createRoom: vi.fn(async () => room()), cancelRoom }));
    await host.create(CONTROL, true);
    await host.cancel();
    expect(cancelRoom).toHaveBeenCalledWith("ABC234");
    expect(host.state.get().closed).toBe("cancelled");
  });
});

describe("online services", () => {
  it("applies the nickname rule of the server", () => {
    expect(validNickname("Shah Mat")).toBe(true);
    expect(validNickname("ab")).toBe(false);
    expect(validNickname("a".repeat(21))).toBe(false);
    expect(validNickname("  Bob  ")).toBe(true);
    expect(validNickname("<b>bold</b>")).toBe(false);
    expect(validNickname("bell\u0007ring")).toBe(false);
  });

  it("derives the socket address from the API address", () => {
    expect(socketUrl("https://api.test")).toBe("wss://api.test/api/chess/ws");
    expect(socketUrl("http://127.0.0.1:4101")).toBe("ws://127.0.0.1:4101/api/chess/ws");
  });

  it("is off without configuration and never touches the network", async () => {
    const fetchFn = vi.fn();
    const online = createOnline({
      config: { apiBase: "", firebase: null, fakeAuth: false },
      storage: createMemoryAdapter(),
      fetch: fetchFn,
      socket: socketFactory().factory,
      now: () => 0,
      newId: () => "x",
    });
    expect(online.configured).toBe(false);
    expect(await online.loadProfile()).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
