/// Coin-table forfeiture (owner decision, 2026-12-10): on a match that stakes
/// coins, an absent human seat is never auto-played to a paid win.
///
/// - A seat that misses `LUDO_FORFEIT_MISS_THRESHOLD` turns in a row is
///   forfeited, exactly like a private room's seat (task 19's mechanism in
///   `timeout.ts`), instead of being bot-filled like a free matchmaking seat.
///   Its entry fee stays in the pot, it can no longer act, and its turns are
///   skipped at once. When one non-forfeited seat is left it wins.
/// - A seat whose first turn expires before it ever rolled (it never
///   connected) is forfeited on that first miss, and settlement refunds its
///   entry fee.
/// - Settlement never pays a forfeited seat (`planCoinSettlement`).
///
/// Free-play matches (no coin tier) keep their behaviour: matchmaking seats
/// are bot-filled and room/direct seats forfeit after three misses.
import { isServerBotSubject } from "./bot-mover";
import type { LudoEnvironment } from "./contracts";
import type { LudoCoinTableTier, LudoCoinTableTierConfig } from "./economy-config";
import type { LudoPlayerRow, LudoState, LudoStore } from "./store";
import { ludoMatchScope } from "./store";

/**
 * The coin tier `matchId` stakes, or `null` for a free-play match. Read from
 * state the match's own transaction already holds, so the timeout path needs
 * no economy-store call: the `create_match` command row records the tier for
 * every match created since this change (matchmaking, rooms and direct
 * creates all go through `createMatch`), and the matched ticket or room
 * covers matches created before it.
 */
export function coinTierOfMatch(state: LudoState, matchId: string): LudoCoinTableTier | null {
  const create = state.commands.find(
    (c) => c.matchId === matchId && c.commandType === "create_match",
  );
  const recorded = (create?.resultSummary as { coinTier?: unknown } | null | undefined)?.coinTier;
  if (typeof recorded === "string") return recorded as LudoCoinTableTier;
  const ticket = state.matchmakingTickets.find(
    (t) => t.matchedMatchId === matchId && t.coinTier !== null,
  );
  if (ticket?.coinTier) return ticket.coinTier;
  const room = state.rooms.find((r) => r.matchId === matchId && r.coinTier !== null);
  return room?.coinTier ?? null;
}

/** Whether a player row is a human seat (not a server bot, not bot-filled). */
function isHumanSeat(player: LudoPlayerRow): boolean {
  return !player.isBot && !isServerBotSubject(player.subject);
}

/** Seats that have rolled the dice at least once in `matchId` (`state.events`
 * must be scoped to it). Rolling is the first action of every turn, so a
 * seat outside this set has never acted. */
function seatsThatRolled(state: LudoState, matchId: string): Set<number> {
  const rolled = new Set<number>();
  for (const event of state.events) {
    if (event.matchId !== matchId || event.eventType !== "dice_rolled") continue;
    const seat = (event.payload as { seat?: unknown } | null)?.seat;
    if (typeof seat === "number") rolled.add(seat);
  }
  return rolled;
}

/** Seats forfeited in `matchId` so far, from its `seat_forfeited` events. */
function seatsForfeited(state: LudoState, matchId: string): Set<number> {
  const forfeited = new Set<number>();
  for (const event of state.events) {
    if (event.matchId !== matchId || event.eventType !== "seat_forfeited") continue;
    const seat = (event.payload as { seat?: unknown } | null)?.seat;
    if (typeof seat === "number") forfeited.add(seat);
  }
  return forfeited;
}

/** Human seats of a coin-table match that have never rolled: their first
 * missed deadline forfeits them (see the file header). */
export function seatsThatNeverActed(
  state: LudoState,
  matchId: string,
  playerRows: readonly LudoPlayerRow[],
): Set<number> {
  const rolled = seatsThatRolled(state, matchId);
  return new Set(
    playerRows.filter((p) => isHumanSeat(p) && !rolled.has(p.seat)).map((p) => p.seat),
  );
}

export interface CoinSeatStatus {
  /** Seats with a `seat_forfeited` event: never paid. */
  forfeited: Set<number>;
  /** Forfeited human seats that never rolled: their entry fee is refunded. */
  refunded: Set<number>;
}

/** Loads `CoinSeatStatus` for a settling coin-table match. */
export async function loadCoinSeatStatus(
  store: LudoStore,
  environment: LudoEnvironment,
  matchId: string,
): Promise<CoinSeatStatus> {
  return store.read(
    environment,
    async (state) => {
      const players = state.players.filter((p) => p.matchId === matchId);
      const forfeited = seatsForfeited(state, matchId);
      const neverActed = seatsThatNeverActed(state, matchId, players);
      const refunded = new Set(Array.from(forfeited).filter((seat) => neverActed.has(seat)));
      return { forfeited, refunded };
    },
    ludoMatchScope(matchId),
  );
}

export interface CoinSettlementPlan {
  entryFee: number;
  /** Seats whose entry fee is refunded (never-connected forfeits). */
  refundSeats: number[];
  /** The pot left to pay out: gross pot minus refunded entry fees. */
  effectivePot: number;
  /** Payouts by seat. Empty when the match is void. */
  payouts: Array<{ seat: number; amount: number }>;
  /**
   * The match is void: every seat is refunded its entry fee in full, no
   * rake is taken and the escrow resolves `refunded`. A 2-seat match whose
   * opponent never connected (the player who showed up never pays rake on
   * their own coins), or, defensively, any match where no non-forfeited
   * seat placed.
   */
  voided: boolean;
}

/**
 * The exact money movement for a `finished` coin-table match. Every
 * percentage is of the effective pot `P = pot - refunded × entryFee`, and
 * the rake is whatever is left uncredited:
 *
 * - 2 seats: the first non-forfeited seat of `winnerOrder` gets
 *   `P - round(P × rake%)`. If the other seat never connected (a refunded
 *   seat), the match is void instead: both seats get `E` back, no rake.
 * - 3-4 seats: the first two non-forfeited seats get `round(P × first%)`
 *   and `round(P × second%)`. With only one non-forfeited seat placed it
 *   gets `P - round(P × rake%)` (a forfeited runner-up's share is not paid
 *   to anyone else but the winner).
 *
 * With no forfeits this is exactly the pre-existing payout.
 */
export function planCoinSettlement(input: {
  pot: number;
  seatCount: number;
  tierConfig: LudoCoinTableTierConfig;
  winnerOrder: readonly number[];
  status: CoinSeatStatus;
}): CoinSettlementPlan {
  const { pot, seatCount, tierConfig, winnerOrder, status } = input;
  const entryFee = Math.floor(pot / seatCount);
  const refundSeats = Array.from(status.refunded).sort((a, b) => a - b);
  const effectivePot = pot - refundSeats.length * entryFee;
  const eligible = winnerOrder.filter((seat) => !status.forfeited.has(seat));
  if ((seatCount === 2 && refundSeats.length > 0) || eligible.length === 0) {
    const allSeats = Array.from({ length: seatCount }, (_, seat) => seat);
    return { entryFee, refundSeats: allSeats, effectivePot: 0, payouts: [], voided: true };
  }
  const winnerTakes =
    effectivePot - Math.round((effectivePot * tierConfig.rakePercentOfGrossPot) / 100);
  const payouts: Array<{ seat: number; amount: number }> = [];
  if (seatCount === 2 || eligible.length === 1) {
    if (eligible.length > 0) payouts.push({ seat: eligible[0], amount: winnerTakes });
  } else if (eligible.length >= 2) {
    const pct = (percent: number) => Math.round((effectivePot * percent) / 100);
    payouts.push({
      seat: eligible[0],
      amount: pct(tierConfig.fourPlayerFirstPlacePercentOfGrossPot),
    });
    payouts.push({
      seat: eligible[1],
      amount: pct(tierConfig.fourPlayerSecondPlacePercentOfGrossPot),
    });
  }
  return { entryFee, refundSeats, effectivePot, payouts, voided: false };
}
