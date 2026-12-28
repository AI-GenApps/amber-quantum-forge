import type { Frame } from "@repo/duo-protocol";
import { enabled } from "./flags";
import { preloadGame } from "./loader";
import type { Lobby } from "./lobby";
export function handshake(l: Lobby, msg: Frame) {
  if (msg.type === "hello") {
    if (l.status !== "pairing" || (!l.host && !msg.room) || (l.host && msg.room)) {
      l.fail("Session changed. Start another game.", "incompatible");
      return true;
    }
    l.games = l.session.games.filter((g) => enabled(g) && msg.games.includes(g));
    if (!l.host && msg.room) {
      l.generation = msg.generation;
      if (l.game !== msg.room.game || !msg.room.paused) l.match = null;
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
