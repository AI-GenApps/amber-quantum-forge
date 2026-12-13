import type { ArcadeOnline } from "@web-games/arcade-online";
import { core } from "@web-games/element-forge-core";
import type { AppSave, DailyRecord } from "../state/types";

export interface DailyPayload {
  readonly date: string;
  /** `core.encodeMoves` of the swipes played: the server replays them with the same core. */
  readonly moves: string;
}

/**
 * What to send for a daily board that was played to its end: the date and the core's own
 * encoding of the moves. Null while the board is unfinished (still playing, or given up: the
 * server rejects unfinished dailies) or nothing moved.
 */
export const dailyPayload = (record: DailyRecord | null): DailyPayload | null => {
  if (record?.status !== "finished") return null;
  const decoded = core.decodeMoves(record.run.moves);
  if (!decoded.ok || decoded.moves.length === 0) return null;
  return { date: record.date, moves: core.encodeMoves(decoded.moves) };
};

/**
 * A game just ended: send the daily result (queued and retried when the network is down), then
 * sync the cloud save. Fire and forget; a network failure never reaches the player.
 */
export const reportGameEnd = (
  online: ArcadeOnline | undefined,
  save: AppSave,
  mode: "classic" | "daily",
): void => {
  if (!online?.configured) return;
  const run = async (): Promise<void> => {
    const payload = mode === "daily" ? dailyPayload(save.daily) : null;
    if (payload) await online.daily.submit(payload.date, payload.moves);
    await online.afterGame();
  };
  run().catch(() => undefined);
};
