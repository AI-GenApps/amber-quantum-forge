import { isContest } from "@repo/duo-protocol/games";
import type { Choice } from "@repo/duo-protocol/party";
import type { Saved } from "./saved-state";
import { cores, type Round } from "./table";

export function duel(game: Choice | null | undefined) {
  return !!game && !isContest(game) && game !== "poker" && game !== "snakes-ladders";
}

export function order(s: Saved) {
  const members = s.members.map((m) => m.id);
  const prior = s.line ?? [];
  return [
    ...prior.filter((id) => members.includes(id)),
    ...members.filter((id) => !prior.includes(id)),
  ];
}

export function lineup(s: Saved) {
  const ids = order(s);
  const online = ids.filter((id) => s.members.some((m) => m.id === id && m.online));
  const players =
    s.pair ??
    (ids.length <= 2
      ? s.members.map((m) => m.id)
      : [...online, ...ids.filter((id) => !online.includes(id))].slice(0, 2));
  return { players, waiting: ids.filter((id) => !players.includes(id)) };
}

export function playing(s: Saved) {
  if (s.participants) return s.participants.flatMap((id) => s.members.filter((m) => m.id === id));
  if (!duel(s.selected)) return s.members;
  return lineup(s).players.map((id) => s.members.find((m) => m.id === id)!);
}

export function rotate(s: Saved, winner: string | null) {
  if (!s.pair || s.members.length <= 2) return;
  const [first, second] = s.pair;
  if (!first || !second) throw Error("Missing match players");
  const stay = winner ?? second;
  const out = stay === first ? second : first;
  s.line = [stay, ...lineup(s).waiting, out];
}

export function publicScore(t?: Round) {
  if (!t || "contest" in t) return;
  switch (t.game) {
    case "wall-dash":
    case "dice-sheet":
    case "dice-sheet-2":
    case "backgammon":
    case "checkers":
    case "dot-bloom":
    case "chess":
    case "shut-the-box":
    case "pair-flip":
    case "fleet-hunt":
    case "card-chase":
    case "dominoes":
    case "tint-twist":
    case "truco":
    case "rummy":
      break;
    default:
      return;
  }
  const score = cores[t.game].score?.(t.state);
  if (score) return [score.p1, score.p2];
}
