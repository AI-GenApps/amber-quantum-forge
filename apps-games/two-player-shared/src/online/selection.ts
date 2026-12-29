import type { Game } from "@repo/duo-protocol";
import { preloadGame } from "./loader";
import type { Lobby } from "./lobby";
export function selectGame(l: Lobby, game: Game | null) {
  if ((l.status !== "lobby" && l.status !== "playing") || (game && !l.games.includes(game))) return;
  l.match?.stop();
  l.pausedBy = undefined;
  l.paused = false;
  l.status = "lobby";
  l.room.suggested = undefined;
  l.metrics?.abandon();
  l.generation++;
  l.cancelStart();
  if (game) {
    l.metrics?.switch(game);
    void preloadGame(game);
  }
  l.game = game;
  l.result = "";
  l.match = null;
  l.restored = undefined;
  l.mine = l.theirs = false;
  if (l.host) l.peer.send({ type: "select", game, generation: l.generation });
  l.change();
}
