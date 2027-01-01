import type { SavedCommand } from "@repo/duo-protocol/saved-party";
import { pokerHands, publicFeed, type TvFrame } from "@repo/duo-protocol/tv";
import { startParty } from "@web-games/two-player-core/games/67-snakes-ladders";
import { best } from "@web-games/two-player-core/games/116-poker";
import type { Saved } from "./saved-state";
import type { Round } from "./table";
import { acceptPhone } from "./tv-phone";

export function publicPoker(t?: Round): TvFrame["poker"] {
  if (t?.game !== "poker") return;
  const { board, players, dealer, settled } = t.state;
  const show = settled && players.filter((p) => !p.folded).length > 1;
  return {
    dealer: t.seats[dealer]!,
    community: board,
    pot: players.reduce((sum, p) => sum + p.paid, 0),
    players: players.map((p, i) => ({
      seat: t.seats[i]!,
      chips: p.chips,
      stake: p.bet,
      won: p.won,
      last: p.folded ? "Fold" : (labels.find((label) => label === p.last) ?? ""),
      reveal:
        show && !p.folded
          ? { pair: [p.cards[0]!, p.cards[1]!], label: handCode(p.cards, board) }
          : undefined,
    })),
  };
}
function handCode(cards: number[], board: number[]) {
  const { label } = best([...board, ...cards]);
  return pokerHands.find((hand) => hand === label)!;
}
const labels = ["SB", "BB", "Bet", "Raise", "Call", "Check", "All in"] as const;

export function raceBoard(s: Saved) {
  if (s.active?.game !== "snakes-ladders") return;
  return s.active.feed?.value.game === "snakes-ladders"
    ? s.active.feed.value.board
    : startParty(
        s.members.map((m) => m.seat),
        s.generation,
      );
}

export function acceptFeed(
  s: Saved,
  member: string,
  c: Extract<SavedCommand, { type: "progress" | "finish" }>,
  now: number,
) {
  if (!c.feed) return false;
  const feed = publicFeed.safeParse(c.feed).data;
  if (!feed) return false;
  if (feed.game !== "snakes-ladders") return acceptPhone(s, member, c, feed, now);
  if (feed.game !== s.selected || member !== s.hostId || member !== s.members[0]?.id) return false;
  const { board: b } = feed;
  const { seats, move, winner } = b;
  if (
    seats.join() !== s.members.map((m) => m.seat).join() ||
    b.turn !== seats[(s.generation - 1 + move - Number(winner !== null)) % seats.length]
  )
    return false;
  const a = s.active;
  if (c.type === "finish") {
    if (
      !winner ||
      c.game !== feed.game ||
      c.winnerId !== s.members.find((m) => m.seat === winner)?.id ||
      s.finished?.matchId !== c.matchId ||
      s.finished.race?.winner ||
      move <= (s.finished.race?.move ?? 0)
    )
      return false;
    s.finished.race = b;
    return true;
  }
  if (
    !a ||
    a.matchId !== c.matchId ||
    a.game !== feed.game ||
    a.playerIds[0] !== member ||
    s.phase !== "playing" ||
    winner !== null ||
    move !== c.move ||
    (a.feed && (move <= a.feed.value.board.move || a.feed.next > now + 300))
  )
    return false;
  a.feed = { value: feed, next: Math.max(now, a.feed?.next ?? 0) + 100 };
  return true;
}

export type Finished = {
  picture?: import("@repo/duo-protocol/stream").PictureFrame;
  matchId: string;
  board?: import("@repo/duo-protocol/tv").PublicBoard;
  poker?: import("@repo/duo-protocol/tv").TvFrame["poker"];
  phone?: import("@repo/duo-protocol/tv").PhoneBoard | undefined;
  players?: string[];
  blueStarts?: boolean | undefined;
  lastCell?: number | undefined;
  race?: import("@repo/duo-protocol/party").Board | undefined;
};
