import { randomInt } from "node:crypto";
import type { ChessAccountKind } from "./contracts";
import { ChessError } from "./errors";
import type { OpCtx } from "./match-ops";
import { type ChessTx, NicknameTakenError } from "./store";
import { randomDefaultUsername, sanitizeUsername, withNumberSuffix } from "./username";

/** Stores the closest valid, free username to `current` and returns it. */
export async function fitUsername(
  tx: ChessTx,
  ctx: OpCtx,
  uid: string,
  current: string,
  kind: ChessAccountKind,
): Promise<string> {
  const base =
    sanitizeUsername(current, kind) ?? randomDefaultUsername(kind, () => randomInt(0, 10_000));
  for (let number = 0; number < 10_000; number++) {
    const candidate = number === 0 ? base : withNumberSuffix(base, number);
    if (await tx.isNicknameTaken(candidate, uid)) continue;
    try {
      await tx.updatePlayer(uid, { nickname: candidate }, ctx.now);
      return candidate;
    } catch (error) {
      if (!(error instanceof NicknameTakenError)) throw error;
    }
  }
  throw new ChessError(503, "chess_unavailable", "No free username");
}
