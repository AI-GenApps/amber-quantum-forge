import {
  isContest,
  isOpen,
  isPhoneBoard,
  isRoomTable as isTable,
  minPlayers,
} from "@repo/duo-protocol/games";
import { manifest, nextChangeId } from "@repo/duo-protocol/party";
import type { SavedCommand } from "@repo/duo-protocol/saved-party";
import { ludoMoves } from "@web-games/two-player-core/room";
import { random } from "./http";
import { duel, lineup, order, playing } from "./lineup";
import { reset } from "./party-state";
import type { Results } from "./results";
import { clearGame, defer, played, type Saved } from "./saved-state";
import { advance, start } from "./table";
import { publicPoker } from "./tv-games";
import { screen } from "./tv-view";

export { finishRoll } from "./saved-alarm";

function begin(s: Saved, now: number, pair: boolean) {
  const game = s.selected;
  if (!game) throw Error("Cannot start without a selection");
  if (!s.active) {
    const blueStarts = !!s.finished && !s.finished.blueStarts && isPhoneBoard(game);
    delete s.finished;
    s.generation++;
    const players = playing(s);
    const seats = players.map((m) => m.seat);
    if (game === "quiz-night") s.quizUsed ??= [];
    if (game === "sketch-guess") {
      s.sketch ??= { used: [], games: 0 };
      s.table = start(game, seats, ++s.sketch.games, true, s.sketch.used);
    } else if (game === "impostor" || game === "charades") {
      s.words ??= {};
      s.words[game] ??= { used: [], games: 0 };
      const words = s.words[game];
      const content = s.style?.content ?? "en";
      s.table = start(game, seats, ++words.games, true, words.used, content);
    } else if (isTable(game)) {
      const { content, truco } = s.style ?? {};
      s.table = start(game, seats, s.generation, true, s.quizUsed, content, truco);
    }
    const seatToId = new Map(players.map((m) => [m.seat, m.id]));
    s.active = {
      game,
      generation: s.generation,
      startedAt: now,
      started: game !== manifest.game,
      rulesVersion: 1,
      authorityEpoch: s.authorityEpoch,
      matchId: random(),
      seatToId: Object.fromEntries(seatToId),
      playerIds: (s.table?.seats ?? seats).map((seat) => {
        const id = seatToId.get(seat);
        if (!id) throw Error("Missing participant");
        return id;
      }),
      ...(blueStarts ? { blueStarts } : {}),
      progress: 0,
      votes: {},
    };
    if (pair) s.afterMatchId = s.active.matchId;
    if (s.active.started) {
      s.lastGame = game;
      played(s, now);
    }
  }
  delete s.pausedBy;
  defer(s);
  s.phase = pair ? "playing" : "starting";
  s.deadline = pair ? 0 : now + 10000;
}
export function gameCommand(
  s: Saved,
  m: Saved["members"][number],
  c: SavedCommand,
  db: Results,
  now: number,
  arrival = now,
) {
  const host = m.id === s.hostId;
  const a = s.active;
  if (c.type === "progress") {
    if (
      !a ||
      s.phase !== "playing" ||
      a.matchId !== c.matchId ||
      (a.game !== manifest.game && !isPhoneBoard(a.game)) ||
      !a.playerIds.includes(m.id) ||
      c.move <= a.progress ||
      c.move <= (a.votes[m.id] ?? 0)
    )
      return false;
    a.votes[m.id] = c.move;
    if (a.playerIds.every((id) => a.votes[id] === c.move)) {
      a.progress = c.move;
      played(s, now);
    }
    return true;
  }
  if (
    !("revision" in c) ||
    s.revision !== c.revision ||
    ("generation" in c && s.generation !== c.generation)
  )
    return false;
  if (c.type === "pickPlayers") {
    if (
      !host ||
      s.phase !== "lobby" ||
      s.selected ||
      s.members.length < 3 ||
      c.players[0] === c.players[1] ||
      !c.players.every((id) => s.members.some((p) => p.id === id && p.online))
    )
      return false;
    const ids = order(s);
    s.line = [...c.players, ...ids.filter((id) => !c.players.includes(id))];
    reset(s);
    return true;
  }
  if (
    (c.type === "ready" || c.type === "start") &&
    s.phase === "result" &&
    s.participants &&
    isOpen(s.selected)
  ) {
    // Whoever joined during the last match is dealt into the next one.
    const dealt = s.table?.seats ?? [];
    s.participants = s.members.filter((p) => p.online || dealt.includes(p.seat)).map((p) => p.id);
  }
  const players = playing(s);
  const seated = players.includes(m);
  if (c.type === "askChange" || c.type === "keepPlaying") {
    if (!a || a.matchId !== c.matchId || (!host && !a.playerIds.includes(m.id))) return false;
    if (c.type === "askChange") {
      if (
        host ||
        (a.change && !a.change.declined) ||
        c.requestId !== nextChangeId(a.change?.requestId)
      )
        return false;
      a.change = { requestId: c.requestId, from: m.id, declined: false };
    } else {
      if (!host || !a.change || a.change.declined || a.change.requestId !== c.requestId)
        return false;
      a.change.declined = true;
    }
    return true;
  }
  if (c.type === "move") {
    if (
      s.phase !== "playing" ||
      !seated ||
      !m.online ||
      !s.table ||
      a?.matchId !== c.matchId ||
      (s.table.game === "housie" &&
        "contest" in s.table &&
        s.table.state.game === "housie" &&
        !s.table.state.deck.length &&
        now >= (s.table.autoAt ?? 0)) ||
      !advance(s.table, m.seat, c, arrival)
    )
      return false;
    played(s, now);
    // Their matches end only in the alarm's tick.
    if (s.table.game === "quiz-night" || s.table.game === "impostor" || s.table.game === "charades")
      return true;
    if (
      "contest" in s.table &&
      s.table.state.game === "ludo" &&
      s.table.state.pending &&
      ludoMoves(s.table.state).length < 2
    )
      s.table.autoAt = now + 800;
    if (
      "contest" in s.table && s.table.state.game === "housie"
        ? s.table.state.ended
        : s.table.turn === null
    ) {
      const board = screen(s.table);
      if (board) s.finished = { board, matchId: a.matchId };
      if (s.table.game === "poker")
        s.finished = { poker: publicPoker(s.table), matchId: a.matchId };
      db.table(s, now);
    }
    return true;
  }
  if (c.type === "suggest" || c.type === "select") {
    if (
      s.phase !== "lobby" ||
      s.selected ||
      (c.game !== manifest.game && c.game !== "poker" && s.members.length < 2)
    )
      return false;
    if (!host && c.type === "suggest") s.suggestion = c.game;
    else if (host && c.type === "select") {
      if (isContest(c.game)) {
        const online = s.members.filter((p) => p.online);
        if (online.length < minPlayers(c.game)) return false;
        s.participants =
          c.game === "ludo"
            ? order(s)
                .filter((id) => online.some((m) => m.id === id))
                .slice(0, 4)
            : online.map((p) => p.id);
      }
      if (duel(c.game)) {
        if (s.members.length > 2) s.pair = lineup(s).players;
        if (s.pair && !s.pair.every((id) => s.members.some((p) => p.id === id && p.online))) {
          delete s.pair;
          return false;
        }
      }
      delete s.finished;
      s.selected = c.game;
      // The first word game takes the host's language; the room then remembers it.
      if (c.game === "impostor" || c.game === "charades")
        s.style = { ...s.style, content: s.style?.content ?? c.content ?? "en" };
      if (c.game === "truco") s.style = { ...s.style, truco: s.style?.truco ?? c.truco ?? "ar" };
      reset(s);
      if (c.game !== manifest.game) defer(s);
    } else return false;
    return true;
  }
  const game = s.selected;
  if (!game) return false;
  const pair = !isTable(game) && game !== manifest.game;
  if (c.type === "abandon") {
    if (!host || !s.table || a?.matchId !== c.matchId) return false;
    clearGame(s);
    return true;
  }
  if (!seated && c.type !== "reset") return false;
  if (c.type === "reset" || c.type === "abort") {
    if ((a && s.table) || (!host && c.type === "reset")) return false;
    clearGame(s);
    return true;
  }
  if (c.type === "pause" && !s.table && s.phase === "playing") {
    reset(s, "paused");
    s.pausedBy = m.seat;
    return true;
  }
  if (c.type === "ack" && s.phase === "starting") {
    m.ack = true;
    if (players.every((p) => p.online && p.ack)) {
      if (a && !a.started) {
        a.started = true;
        a.startedAt = now;
        s.lastGame = game;
        played(s, now);
      }
      s.phase = "playing";
      s.deadline = 0;
    }
    return true;
  }
  if (
    !["lobby", "paused", "result"].includes(s.phase) ||
    s.members.length < 2 ||
    !players.every((p) => p.online)
  )
    return false;
  if (s.pair && s.members.length > 2 && s.phase === "result") return false;
  if (game === manifest.game && s.phase === "paused" && host && c.type === "start" && a) {
    begin(s, now, false);
    return true;
  }
  if (pair) {
    if (c.type !== "pairReady" || c.game !== game || s.afterMatchId !== c.afterMatchId)
      return false;
    m.ready = true;
  } else if (c.type === "ready") m.ready = true;
  else if (!host || c.type !== "start") return false;
  if (
    players.every((p) => p.ready) &&
    (pair || c.type === "start" || (isTable(game) && game !== "poker"))
  ) {
    if (!a && db.full()) return "capacity";
    begin(s, now, pair);
  }
  return true;
}

export function refusedQuestion(s: Saved, seat: number, c: SavedCommand) {
  if (
    c.type === "move" &&
    typeof c.action === "object" &&
    "type" in c.action &&
    c.action.type === "answer"
  ) {
    const { question } = c.action;
    const t = s.table;
    if (
      !t ||
      !("contest" in t) ||
      t.state.game !== "quiz-night" ||
      t.state.question !== question ||
      t.state.phase !== "open" ||
      !t.state.rows.some((r) => r.seat === seat && r.choice !== null)
    )
      return question;
  }
}
