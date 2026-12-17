import type { StorageAdapter } from "@web-games/kit";
import type { AccountLinker } from "../../src/online/account";
import { createOnline, type OnlineServices } from "../../src/online/service";
import type {
  AccountKind,
  WireMatch,
  WireProfile,
  WireRoom,
  WireTicket,
} from "../../src/online/wire";
import { type FakeSocket, socketFactory, wireMatch } from "./helpers";

export const RELAY_URL = "wss://relay.test/v1/ws";

const jwt = (sub: string): string => `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, "")}.s`;
const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export interface World {
  readonly online: OnlineServices;
  readonly requests: string[];
  readonly sockets: FakeSocket[];
  profile: WireProfile;
  match: WireMatch;
  active: WireMatch[];
  ticket: WireTicket | null;
  room: WireRoom | null;
  joinError: { status: number; code: string } | null;
  /** The account the scripted server reports, and the uid its sessions carry. */
  kind: AccountKind;
  uid: string;
  /** Status the account deletion answers with. */
  deleteStatus: number;
  /** The `forceRefresh` flag of every Firebase ID token the client asked for. */
  forced: boolean[];
  matchMissing: boolean;
  /** Holds every profile answer until `release` is called, to test the wait for sign-in. */
  gate: { promise: Promise<void>; release: () => void } | null;
  /** Error code the next username change answers with (400 or 409), or null to accept it. */
  usernameError: "invalid_username" | "username_taken" | null;
  /** The usernames the client asked for, in order. */
  usernames: string[];
  last(): FakeSocket;
  /** How many move POSTs still fail with a network error before the server answers. */
  moveFailures: number;
  /** The scripted relay: `on` turns on the flag and the address in the public config. */
  relay: { on: boolean; tokenStatus: number; issued: number };
}

/** An online service wired to a scripted server and sockets the test drives. */
export const createWorld = (
  storage: StorageAdapter,
  now: () => number,
  linker?: AccountLinker,
): World => {
  const sockets = socketFactory();
  const world: World = {
    online: null as unknown as OnlineServices,
    requests: [],
    sockets: sockets.sockets,
    profile: { uid: "u-white", nickname: "Alice", rating: 1200, games: 3, provisional: true },
    match: wireMatch(),
    active: [],
    ticket: null,
    room: null,
    joinError: null,
    kind: "guest",
    uid: "u-white",
    deleteStatus: 200,
    forced: [],
    matchMissing: false,
    gate: null,
    usernameError: null,
    usernames: [],
    last: sockets.last,
    relay: { on: false, tokenStatus: 200, issued: 0 },
    moveFailures: 0,
  };
  const fetchFn = async (url: string, init?: RequestInit): Promise<Response> => {
    const path = url.replace("https://api.test", "");
    const method = init?.method ?? "GET";
    world.requests.push(`${method} ${path}`);
    if (method === "POST" && path.endsWith("/move") && world.moveFailures > 0) {
      world.moveFailures -= 1;
      throw new TypeError("network down");
    }
    if (path === "/api/auth/exchange") {
      return json(200, { accessToken: jwt(world.uid), refreshToken: "rt", expiresIn: 3600 });
    }
    if (path === "/api/config/app-metadata") {
      return world.relay.on
        ? json(200, {
            feature_flags: { chessRealtimeRelay: true },
            match_relay: { wsUrl: RELAY_URL, protocol: "match.v1" },
          })
        : json(200, { feature_flags: {} });
    }
    if (path.endsWith("/relay-token") && method === "POST") {
      if (world.relay.tokenStatus !== 200) {
        return json(world.relay.tokenStatus, { error: "relay_disabled" });
      }
      world.relay.issued += 1;
      return json(200, {
        token: `relay-token-${world.relay.issued}`,
        url: RELAY_URL,
        protocol: "match.v1",
        expiresAt: "2026-12-11T12:10:00.000Z",
      });
    }
    if (path.endsWith("/account") && method === "DELETE") {
      return world.deleteStatus === 200
        ? json(200, { deleted: true })
        : json(world.deleteStatus, {
            error: { code: "chess_account_deletion_incomplete", message: "x" },
          });
    }
    if (path.endsWith("/profile") && method === "PUT") {
      const { nickname } = JSON.parse(String(init?.body)) as { nickname: string };
      world.usernames.push(nickname);
      if (world.usernameError !== null) {
        return json(world.usernameError === "username_taken" ? 409 : 400, {
          error: { code: world.usernameError, message: "x" },
        });
      }
      world.profile = { ...world.profile, nickname };
    }
    if (path.endsWith("/profile")) {
      await world.gate?.promise;
      return json(200, {
        profile: { ...world.profile, uid: world.uid },
        account: { kind: world.kind },
      });
    }
    if (path.endsWith("/matches/active")) return json(200, { matches: world.active });
    if (path.endsWith("/quickmatch") && method === "POST") {
      return json(200, { ticket: world.ticket });
    }
    if (path.endsWith("/rooms") && method === "POST") return json(200, { room: world.room });
    if (path.includes("/rooms/") && path.endsWith("/join")) {
      if (world.joinError !== null) {
        return json(world.joinError.status, {
          error: { code: world.joinError.code, message: "x" },
        });
      }
      return json(200, { match: world.match });
    }
    if (path.includes("/rooms/")) return json(200, { room: world.room });
    if (path.includes("/matches/") && world.matchMissing) {
      return json(404, { error: { code: "chess_match_not_found", message: "gone" } });
    }
    if (path.includes("/matches/")) return json(200, { match: world.match, events: [] });
    return json(404, { error: { code: "not_found", message: path } });
  };
  Object.assign(world, {
    online: createOnline({
      config: { apiBase: "https://api.test", firebase: null, fakeAuth: true },
      storage,
      fetch: fetchFn,
      socket: sockets.factory,
      now,
      newId: () => "move-id-1",
      // The fake guest of `fakeAuth` has no Apple or Google; tests that need them pass a linker.
      ...(linker === undefined
        ? {}
        : {
            identity: {
              idToken: async (force) => {
                world.forced.push(force === true);
                return `e2e.${world.uid}`;
              },
            },
            linker,
          }),
    }),
  });
  return world;
};

/** A gate that holds profile answers until released. */
export const holdProfile = (world: World): void => {
  let release = () => {};
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  world.gate = { promise, release };
};

export const ticketFor = (overrides: Partial<WireTicket> = {}): WireTicket => ({
  id: "t1",
  status: "waiting",
  matchId: null,
  timeControl: { baseSeconds: 60, incrementSeconds: 0 },
  rated: true,
  rating: 1200,
  window: 100,
  expiresAt: "2026-12-11T12:05:00.000Z",
  ...overrides,
});
