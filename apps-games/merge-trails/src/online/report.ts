import type { ArcadeOnline } from "@web-games/arcade-online";
import { core, isOver } from "@web-games/merge-trails-core";
import { type Session, stateOfSession } from "../model/session";

/**
 * What goes to the cloud when a game ends: a finished daily board is submitted with the core's
 * own move encoding (the server replays it with the same core), then the progress is synced.
 * A run the player ended early is not a finished board, so it is not ranked. Never throws and
 * never waits on the player: every failure stays inside the online client.
 */
export const reportFinished = async (online: ArcadeOnline, session: Session): Promise<void> => {
  if (!online.configured) return;
  try {
    const state = stateOfSession(session);
    if (session.options.mode === "daily" && session.date !== "" && isOver(state)) {
      await online.daily.submit(session.date, core.encodeMoves(session.history.moves));
    }
    await online.afterGame();
  } catch {
    // Offline play never depends on the network.
  }
};
