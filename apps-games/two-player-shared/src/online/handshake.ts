import { type Frame, version } from "@repo/duo-protocol";
import { enabled } from "./flags";
import { preloadGame } from "./loader";
import type { Lobby, Recovery } from "./lobby";
import type { Listener } from "./peer";
export function handshake(l: Lobby, msg: Frame) {
  if (msg.type === "hello") {
    if (l.status !== "pairing" || (!l.host && !msg.room) || (l.host && msg.room)) {
      l.fail("Session changed. Start another game.", "incompatible");
      return true;
    }
    l.games = l.session.games.filter((g) => enabled(g) && msg.games.includes(g));
    if (!l.host && msg.room) {
      l.generation = msg.generation;
      if (l.game !== msg.room.game || (!msg.room.paused && !l.result)) l.match = null;
      l.game = msg.room.game;
      if (l.game) void preloadGame(l.game);
      l.paused = msg.room.paused;
      l.room.standings = msg.room.standings;
    }
    if (!l.games.length || (l.game && !l.games.includes(l.game))) {
      l.fail("No compatible game. Update both devices.", "incompatible");
      return true;
    }
    l.room.friend = msg.profile;
    l.metrics?.connected();
    l.status = "lobby";
    l.mine = l.theirs = false;
    if (l.party && l.host && l.paused && !l.pausedBy) l.ready();
    l.change();
    return true;
  }
  if (msg.type === "select" && !l.host && msg.generation === l.generation + 1) {
    l.select(msg.game);
    return true;
  }
  if (msg.generation !== l.generation) return true;
  if (msg.type === "profile") {
    l.room.friend = msg.profile;
    l.change();
    return true;
  }
  if (msg.type === "finishMatch" && l.host) {
    l.browse();
    return true;
  }
  if (msg.type === "suggest" && l.host && l.game === null && l.games.includes(msg.game)) {
    l.room.suggested = msg.game;
    l.change();
    return true;
  }
  return false;
}

export function lobbyListener(
  l: Lobby,
  receive: Listener["receive"],
  pairing: () => void,
): Listener {
  return {
    open: () =>
      l.peer.send({
        type: "hello",
        version,
        profile: l.room.me,
        room: l.host ? { game: l.game, paused: l.paused, standings: l.room.standings } : undefined,
        generation: l.generation,
        games: l.session.games.filter((g) => enabled(g)),
      }),
    receive,
    interrupted: pairing,
    pairing,
    fail: (reason, category) => l.fail(reason, category),
  };
}

export function restoreLobby(l: Lobby, saved: Recovery) {
  if (l.party) {
    l.result = saved.result ?? "";
    l.pausedBy = saved.pausedBy;
  }
  if (l.host) {
    l.generation = saved.generation;
    l.room.standings = saved.standings;
    l.restored = saved.match;
    l.paused = !!saved.match && !l.result;
  }

  if (saved.state && l.game && l.party) {
    const game = l.game;
    void preloadGame(game).then((mod) => {
      if (!mod || l.match || l.game !== game) return;
      try {
        l.match = l.createMatch(game, mod);
        l.match.state = saved.state ?? null;
        l.change();
      } catch {
        l.fail("Couldn’t restore this match.");
      }
    });
  }
}
