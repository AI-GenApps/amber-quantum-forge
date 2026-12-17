/// Private rooms with shareable invite codes (task 21): create-by-code,
/// join-by-code, and a shareable deep-link invite string, layered on top of
/// `LudoStore` (task 16's `ludo_rooms` table) and task 18's
/// `createMatch`/`joinMatch`.
///
/// `ludo_rooms` has no players-roster column and this task adds no
/// migration, so a room cannot durably track partial joins on its own row.
/// Instead the underlying match is created on the room's *first* join (the
/// owner seated at seat 0 via `createMatch`, `matchOrigin: "room"`, then the
/// joining subject seated via `joinMatch`), and `ludo_rooms.match_id` is set
/// exactly once, at that moment. Every later join against the same room
/// code reuses the already-known `matchId` and is just a plain
/// `joinMatch` call — which already fills the room to `seatTarget` and
/// transitions the match `waiting` -> `active` on its last seat, exactly
/// as task 18 built it. For a 2-seat room (the common friend-duel case)
/// this first join *is* the join-to-full transition; for a 4-seat room the
/// match is simply created earlier and filled progressively, using the
/// same idempotent, atomic `joinMatch` machinery either way.
import { randomInt } from "node:crypto";
import { assertCoinTablesEnabled, requireEconomyStore, resolveCoinStakeTerms } from "./coin-stake";
import type {
  LudoEnvironment,
  LudoMatchState,
  LudoMode,
  LudoRoom,
  LudoRoomStatus,
} from "./contracts";
import { ludoRoomInviteLink } from "./contracts";
import type { LudoCoinTableTier, LudoEconomyConfig } from "./economy-config";
import { getEconomyConfig } from "./economy-config";
import {
  LudoInsufficientBalanceError,
  LudoMatchNotJoinableError,
  LudoRoomCodeExhaustedError,
  LudoRoomExpiredError,
  LudoRoomForbiddenError,
  LudoRoomNotFoundError,
} from "./errors";
import { createMatch, joinMatch, type LudoServiceDependencies } from "./service";
import { LUDO_NO_MATCH_SCOPE, type LudoRoomRow, type LudoStore, ludoRoomScope } from "./store";

/** Default room fill window, overridable via `LUDO_ROOM_EXPIRY_HOURS`. */
const LUDO_ROOM_EXPIRY_DEFAULT_HOURS = 24;

/** Bounds how many expired, still-unfilled rooms a single sweep invocation removes. */
export const LUDO_ROOM_SWEEP_LIMIT = 200;

const ROOM_CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_MAX_ATTEMPTS = 10;

function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

function resolveRoomExpiryMs(): number {
  const raw = process.env.LUDO_ROOM_EXPIRY_HOURS;
  const hours = raw ? Number(raw) : Number.NaN;
  const resolvedHours =
    Number.isFinite(hours) && hours > 0 ? hours : LUDO_ROOM_EXPIRY_DEFAULT_HOURS;
  return resolvedHours * 60 * 60 * 1000;
}

function computeRoomStatus(row: LudoRoomRow, nowMs: number): LudoRoomStatus {
  if (row.matchId) return "matched";
  if (Date.parse(row.expiresAt) <= nowMs) return "expired";
  return "waiting";
}

function toContractRoom(row: LudoRoomRow, nowMs: number = Date.now()): LudoRoom {
  return {
    roomCode: row.roomCode,
    environment: row.environment,
    ownerSubject: row.ownerSubject,
    mode: row.mode,
    seatTarget: row.seatTarget,
    status: computeRoomStatus(row, nowMs),
    matchId: row.matchId,
    coinTier: row.coinTier,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  };
}

export interface CreateRoomInput {
  subject: string;
  mode: LudoMode;
  seatTarget: number;
  idempotencyKey: string;
  /** Coin-stake table tier (task 26c). Omitted for a free-play room; the
   * room owner's entry fee is debited (and the escrow row created) exactly
   * when the underlying match is formed — see `joinRoom`'s module doc
   * comment for why match formation is deferred to the room's first join. */
  coinTier?: LudoCoinTableTier;
  /** The owner's own profile name, sanitized (`sanitizeProfileName`); shown to the friend who joins. */
  profileName?: string | null;
}

export interface CreateRoomResult {
  room: LudoRoom;
  inviteLink: string;
  idempotent: boolean;
}

export interface CreateRoomDependencies {
  /** Overridable in tests to force/prove room-code collision retries deterministically. */
  roomCodeGenerator?: () => string;
  /** Economy config whose `coinTablesEnabled` flag gates coin-tier rooms;
   * defaults to the latest config. */
  economyConfig?: LudoEconomyConfig;
}

/**
 * Creates a `ludo_rooms` row with a collision-checked `room_code`.
 * `ludo_rooms` has no idempotency-key column, so a repeated call by the
 * same owner for the same still-open (unfilled, unexpired) `(mode,
 * seatTarget)` returns that existing room rather than minting a second
 * code — mirroring `createTicket`'s subject-scoped dedup (task 20).
 */
export async function createRoom(
  store: LudoStore,
  environment: LudoEnvironment,
  input: CreateRoomInput,
  dependencies: CreateRoomDependencies = {},
): Promise<CreateRoomResult> {
  // A coin-tier room can only ever lead to an entry-fee debit, so it is
  // refused up front while coin tables are flagged off (free rooms are
  // untouched).
  if (input.coinTier) assertCoinTablesEnabled(dependencies.economyConfig);
  const generateCode = dependencies.roomCodeGenerator ?? generateRoomCode;

  // One transaction per code candidate, each loading only the owner's rooms
  // (for the dedup below) and the room holding the candidate code (for the
  // collision check), never every room/match/roster of the environment. A
  // collision (36^6 codes) is so rare that retrying in a new transaction
  // costs nothing in practice.
  for (let attempt = 0; attempt < ROOM_CODE_MAX_ATTEMPTS; attempt++) {
    const candidate = generateCode();
    const created = await createRoomWithCode(store, environment, input, candidate);
    if (created) return created;
  }
  throw new LudoRoomCodeExhaustedError();
}

/** `createRoom`'s transaction for one code candidate: the owner's open room
 * (idempotent replay), a new room, or `null` when `candidate` is taken. */
async function createRoomWithCode(
  store: LudoStore,
  environment: LudoEnvironment,
  input: CreateRoomInput,
  candidate: string,
): Promise<CreateRoomResult | null> {
  return store.transact(
    environment,
    async (state) => {
      const nowIso = new Date().toISOString();
      const nowMs = Date.parse(nowIso);

      const existing = state.rooms.find(
        (r) =>
          r.ownerSubject === input.subject &&
          r.mode === input.mode &&
          r.seatTarget === input.seatTarget &&
          (r.coinTier ?? undefined) === input.coinTier &&
          r.matchId === null &&
          Date.parse(r.expiresAt) > nowMs,
      );
      if (existing) {
        return {
          room: toContractRoom(existing, nowMs),
          inviteLink: ludoRoomInviteLink(existing.roomCode),
          idempotent: true,
        };
      }

      // Collision-checked against unexpired rooms only: an expired code is
      // free to reissue (its row is overwritten).
      const collides = state.rooms.some(
        (r) => r.roomCode === candidate && Date.parse(r.expiresAt) > nowMs,
      );
      if (collides) return null;
      const roomCode = candidate;

      const row: LudoRoomRow = {
        roomCode,
        environment,
        ownerSubject: input.subject,
        mode: input.mode,
        seatTarget: input.seatTarget,
        matchId: null,
        coinTier: input.coinTier ?? null,
        ownerProfileName: input.profileName ?? null,
        createdAt: nowIso,
        expiresAt: new Date(nowMs + resolveRoomExpiryMs()).toISOString(),
      };
      state.rooms.push(row);

      return {
        room: toContractRoom(row, nowMs),
        inviteLink: ludoRoomInviteLink(roomCode),
        idempotent: false,
      };
    },
    ludoRoomScope([candidate], [input.subject]),
  );
}

/**
 * Reads a room's current status for its owner (task 26): the only way the
 * room's *creator* learns another player joined and filled it (a joining
 * player already gets the resulting `matchState` back synchronously from
 * `joinRoom`, so they never need this) — mirrors `getTicket`'s identical
 * role for matchmaking, added for the same reason.
 */
export async function getRoom(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  roomCode: string,
): Promise<{ room: LudoRoom }> {
  return store.read(
    environment,
    async (state) => {
      const row = state.rooms.find((r) => r.roomCode === roomCode);
      if (!row) throw new LudoRoomNotFoundError(roomCode);
      if (row.ownerSubject !== subject) throw new LudoRoomForbiddenError();
      return { room: toContractRoom(row, Date.now()) };
    },
    ludoRoomScope([roomCode]),
  );
}

export interface JoinRoomInput {
  subject: string;
  roomCode: string;
  idempotencyKey: string;
  /** The joining player's own profile name, sanitized. */
  profileName?: string | null;
}

export interface JoinRoomResult {
  room: LudoRoom;
  matchState: LudoMatchState;
  idempotent: boolean;
}

/**
 * Joins `input.subject` into the room identified by `input.roomCode`. On
 * the room's first join this also forms the underlying match (see the
 * module doc comment); on every later join it is a plain, idempotent
 * `joinMatch` call against the room's already-known match.
 */
export async function joinRoom(
  store: LudoStore,
  environment: LudoEnvironment,
  input: JoinRoomInput,
  dependencies: LudoServiceDependencies = {},
): Promise<JoinRoomResult> {
  // Only this room's row: every load below is keyed by the room code or by
  // its one match, never the environment's whole room/match/roster tables.
  const roomScope = ludoRoomScope([input.roomCode]);
  const roomSnapshot = await store.read(
    environment,
    async (state) => state.rooms.find((r) => r.roomCode === input.roomCode) ?? null,
    roomScope,
  );
  if (!roomSnapshot) throw new LudoRoomNotFoundError(input.roomCode);

  const nowMs = Date.now();
  if (!roomSnapshot.matchId && Date.parse(roomSnapshot.expiresAt) <= nowMs) {
    throw new LudoRoomExpiredError(input.roomCode);
  }

  // The owner is seated at seat 0 by the match this join creates, so the
  // owner "joining" their own room can only fail after that create — which,
  // for a coin-tier room, would debit the owner's stake for a join that
  // then errors (ludo-e2e S11). Reject it up front instead.
  if (input.subject === roomSnapshot.ownerSubject) {
    throw new LudoMatchNotJoinableError("The room owner is already seated in this room");
  }

  let matchId = roomSnapshot.matchId;
  // A room's row never changes once bound to its match (`sweepExpiredRooms`
  // only removes unbound rooms), so the snapshot or the row bound below is
  // the room as it stands after the join: no re-read needed.
  let room: LudoRoomRow | null = roomSnapshot;
  if (!matchId && roomSnapshot.coinTier) {
    // First join of a coin-tier room debits the *owner's* stake (via
    // `createMatch`) before the joiner's own debit. Check the joiner can
    // cover the entry fee first, so an underfunded joiner never leaves the
    // owner's stake locked in a match nobody else can join. Best-effort
    // (not transactional): `joinMatch` still enforces the balance itself.
    const terms = resolveCoinStakeTerms(
      dependencies.economyConfig ?? getEconomyConfig(),
      roomSnapshot.coinTier,
      roomSnapshot.seatTarget,
    );
    const balance = await requireEconomyStore(dependencies).getBalance(
      environment,
      input.subject,
      "coins",
    );
    if (balance < terms.entryFee) throw new LudoInsufficientBalanceError();
  }
  if (!matchId) {
    const created = await createMatch(
      store,
      environment,
      {
        subject: roomSnapshot.ownerSubject,
        mode: roomSnapshot.mode,
        seats: roomSnapshot.seatTarget,
        // Deterministic per room, so a concurrent/duplicate first join can
        // never spawn a second match for the same room (`createMatch`'s own
        // idempotency-key dedup returns the same match to every caller).
        idempotencyKey: `room:${roomSnapshot.roomCode}:create`,
        coinTier: roomSnapshot.coinTier ?? undefined,
        profileName: roomSnapshot.ownerProfileName ?? null,
      },
      "room",
      dependencies,
      // The join below publishes the match once it holds both seats.
      { publish: false },
    );
    matchId = created.matchState.matchId;

    room = await store.transact(
      environment,
      async (state) => {
        const row = state.rooms.find((r) => r.roomCode === roomSnapshot.roomCode);
        if (row && !row.matchId) row.matchId = matchId as string;
        return row ? { ...row } : null;
      },
      roomScope,
    );
  }

  const joinResult = await joinMatch(
    store,
    environment,
    {
      subject: input.subject,
      matchId,
      idempotencyKey: input.idempotencyKey,
      profileName: input.profileName ?? null,
    },
    dependencies,
  );

  if (!room) throw new LudoRoomNotFoundError(input.roomCode);
  return {
    room: toContractRoom(room),
    matchState: joinResult.matchState,
    idempotent: joinResult.idempotent,
  };
}

/**
 * Removes one room that never filled within its window (the room's own deadline fired).
 * Returns whether it was removed; a room that already has a match, or is not yet due, stays.
 */
export async function expireRoom(
  store: LudoStore,
  environment: LudoEnvironment,
  roomCode: string,
  nowMs: number = Date.now(),
): Promise<boolean> {
  return store.transact(
    environment,
    async (state) => {
      const room = state.rooms.find((r) => r.roomCode === roomCode);
      if (!room || room.matchId !== null || Date.parse(room.expiresAt) > nowMs) return false;
      state.rooms = state.rooms.filter((r) => r.roomCode !== roomCode);
      return true;
    },
    ludoRoomScope([roomCode]),
  );
}

export interface SweepRoomsResult {
  /** Number of expired, still-unfilled rooms removed by this call. */
  expired: number;
}

/**
 * Sweeps rooms that never filled within their window: removes any
 * `matchId === null` room whose `expiresAt` has passed. A room that
 * already has a `matchId` (filled, or in the middle of being filled — see
 * the module doc comment) is never a candidate, regardless of age. Bounded
 * to `LUDO_ROOM_SWEEP_LIMIT` rooms per call, matching the repo's
 * bounded-cursor sweeper convention (`sweepTimeouts`, `sweepMatchmaking`).
 */
export async function sweepExpiredRooms(
  store: LudoStore,
  environment: LudoEnvironment,
  now: Date = new Date(),
  limit: number = LUDO_ROOM_SWEEP_LIMIT,
): Promise<SweepRoomsResult> {
  const nowMs = now.getTime();
  return store.transact(
    environment,
    async (state) => {
      const candidates = state.rooms
        .filter((r) => r.matchId === null && Date.parse(r.expiresAt) <= nowMs)
        .slice(0, limit);
      if (candidates.length === 0) return { expired: 0 };
      const removedCodes = new Set(candidates.map((r) => r.roomCode));
      state.rooms = state.rooms.filter((r) => !removedCodes.has(r.roomCode));
      return { expired: candidates.length };
    },
    LUDO_NO_MATCH_SCOPE,
  );
}
