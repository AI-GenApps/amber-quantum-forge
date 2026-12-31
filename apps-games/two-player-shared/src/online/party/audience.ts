import type { Lobby } from "../lobby";
import type { Session } from "./session";

export function audience(
  s: Session,
  pair: Lobby,
  game: string,
  matchId: () => string | null | undefined,
) {
  let module: typeof import("@repo/duo-protocol/stream") | undefined;
  let loading = false;
  let tick = -Infinity;
  let phase = "";
  let previous = "";
  const progress = () => {
    const state = pair.match?.state;
    const tools = s.savedRoom?.tools;
    if (!state || !tools?.streaming || !tools.matchId || tools.matchId !== matchId()) return;
    if (!module) {
      if (loading) return;
      loading = true;
      void import("@repo/duo-protocol/stream")
        .then((m) => {
          module = m;
          if (pair === s.group.pair) progress();
        })
        .catch(() => console.warn("TV projection unavailable"));
      return;
    }
    if (
      !module.streams(game) ||
      (state.phase === phase && state.tick - tick < 6 && state.tick >= tick)
    )
      return;
    tick = state.tick;
    phase = state.phase;
    try {
      const frame = module.project(game, tools.matchId, state, () => pair.match?.secondView());
      if (!frame) return;
      const key = module.pictureKey(frame);
      if (key !== previous && s.picture(frame)) previous = key;
    } catch {
      console.warn("TV projection failed");
    }
  };
  return {
    progress,
    refresh() {
      previous = phase = "";
      progress();
    },
  };
}
