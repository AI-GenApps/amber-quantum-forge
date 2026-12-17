import { describe, expect, it } from "vitest";
import { InMemoryLudoAccountData } from "./account-data-memory";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { InMemoryLudoStore } from "./memory-store";
import { createRoom, joinRoom } from "./room-service";
import { sanitizeProfileName } from "./seat-identity";
import { createMatch, joinMatch } from "./service";
import { parseCreateRoomRequest, parseJoinRoomRequest } from "./validation";
import { toWireMatchState } from "./wire";

const ENVIRONMENT = "debug" as const;

function names(wire: ReturnType<typeof toWireMatchState>) {
  return wire.players.map((p) => p.display_name);
}

describe("sanitizeProfileName", () => {
  it("keeps an ordinary name and collapses whitespace", () => {
    expect(sanitizeProfileName("Asha")).toBe("Asha");
    expect(sanitizeProfileName("  Asha   K  ")).toBe("Asha K");
  });

  it("keeps names in scripts without letter case", () => {
    expect(sanitizeProfileName("\u0906\u0936\u093E")).toBe("\u0906\u0936\u093E");
    expect(sanitizeProfileName("\u{1F600}\u{1F600}")).toBeNull();
  });

  it("drops control and zero-width characters", () => {
    expect(sanitizeProfileName("As\u0000h​a")).toBe("Asha");
  });

  it("cuts at 20 characters, counting characters rather than bytes", () => {
    expect(sanitizeProfileName("x".repeat(40))).toBe("x".repeat(20));
    expect(Array.from(sanitizeProfileName("\u{1F600}a".repeat(30)) ?? "")).toHaveLength(20);
  });

  it("refuses what is not a usable name", () => {
    for (const bad of [undefined, null, 5, {}, "", "   ", "!!!", "​​"]) {
      expect(sanitizeProfileName(bad)).toBeNull();
    }
  });
});

describe("request parsing", () => {
  it("reads display_name from the room create and join bodies, and tolerates its absence", () => {
    const create = parseCreateRoomRequest({
      mode: "classic",
      seat_target: 2,
      idempotency_key: "k1",
      display_name: "  Asha ",
    });
    expect(create.ok && create.value.profileName).toBe("Asha");
    const join = parseJoinRoomRequest({ idempotency_key: "k2", display_name: 42 });
    expect(join.ok && join.value.profileName).toBeNull();
    const plain = parseJoinRoomRequest({ idempotency_key: "k2" });
    expect(plain.ok && plain.value.profileName).toBeNull();
  });
});

describe("private room names", () => {
  it("shows each player's own profile name to the other", async () => {
    const store = new InMemoryLudoStore();
    const created = await createRoom(store, ENVIRONMENT, {
      subject: "uid-asha",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
      profileName: "Asha",
    });
    const joined = await joinRoom(store, ENVIRONMENT, {
      subject: "uid-ravi",
      roomCode: created.room.roomCode,
      idempotencyKey: "k2",
      profileName: "Ravi",
    });
    expect(names(toWireMatchState(joined.matchState, "uid-ravi"))).toEqual(["Asha", "Ravi"]);
    // What is fanned out to everyone carries the same names and still no uid.
    const fanned = toWireMatchState(joined.matchState, null);
    expect(names(fanned)).toEqual(["Asha", "Ravi"]);
    expect(JSON.stringify(fanned)).not.toContain("uid-asha");
    expect(JSON.stringify(fanned)).not.toContain("uid-ravi");
  });

  it("gives a player who sent no name a generated persona, and tells two equal names apart", async () => {
    const store = new InMemoryLudoStore();
    const created = await createRoom(store, ENVIRONMENT, {
      subject: "uid-a",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
      profileName: "Sam",
    });
    const joined = await joinRoom(store, ENVIRONMENT, {
      subject: "uid-b",
      roomCode: created.room.roomCode,
      idempotencyKey: "k2",
      profileName: "sam",
    });
    expect(names(toWireMatchState(joined.matchState, "uid-b"))).toEqual(["Sam", "sam 2"]);

    const other = await createRoom(store, ENVIRONMENT, {
      subject: "uid-c",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k3",
    });
    const unnamed = await joinRoom(store, ENVIRONMENT, {
      subject: "uid-d",
      roomCode: other.room.roomCode,
      idempotencyKey: "k4",
    });
    for (const name of names(toWireMatchState(unnamed.matchState, "uid-d"))) {
      expect(name).toBeTruthy();
    }
  });

  it("never uses a profile name outside a private room", async () => {
    const store = new InMemoryLudoStore();
    const { matchState } = await createMatch(
      store,
      ENVIRONMENT,
      { subject: "uid-a", mode: "classic", seats: 2, idempotencyKey: "m1", profileName: "Asha" },
      "matchmaking",
    );
    const joined = await joinMatch(store, ENVIRONMENT, {
      subject: "uid-b",
      matchId: matchState.matchId,
      idempotencyKey: "m2",
      profileName: "Ravi",
    });
    expect(names(toWireMatchState(joined.matchState, "uid-b"))).not.toContain("Asha");
    expect(names(toWireMatchState(joined.matchState, "uid-b"))).not.toContain("Ravi");
    for (const name of names(toWireMatchState(joined.matchState, "uid-b"))) {
      expect(name).toBeTruthy();
    }
  });
});

describe("account deletion", () => {
  it("erases the deleted player's own profile name from the seat and the room", async () => {
    const store = new InMemoryLudoStore();
    const created = await createRoom(store, ENVIRONMENT, {
      subject: "uid-asha",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
      profileName: "Asha",
    });
    await joinRoom(store, ENVIRONMENT, {
      subject: "uid-ravi",
      roomCode: created.room.roomCode,
      idempotencyKey: "k2",
      profileName: "Ravi",
    });
    await new InMemoryLudoAccountData(store, new InMemoryLudoEconomyStore()).erase(
      "uid-asha",
      "deleted:tombstone",
    );
    const state = store.snapshot(ENVIRONMENT);
    expect(JSON.stringify(state)).not.toContain("Asha");
    expect(JSON.stringify(state)).not.toContain("uid-asha");
    // The other player keeps their own name.
    expect(state.players.some((p) => p.persona?.name === "Ravi")).toBe(true);
  });
});
