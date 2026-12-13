import { Button, Sheet, StarRating, Toast, useToast } from "@web-games/kit";
import { LEVEL_COUNT } from "@web-games/merge-trails-core";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { dailyShare, endlessShare, levelShare, lossText, untilNextDaily } from "../copy/text";
import { canUndoNow, finalState } from "../model/session";
import { levelOf } from "./describe";
import type { Game } from "./useGame";

export interface Result {
  readonly title: string;
  readonly lines: readonly string[];
  readonly stars: number | null;
  readonly shareText: string;
}

/** What the result sheet says for a finished game; pure so tests can read it. */
export const resultOf = (game: Game, streak: number): Result => {
  const state = finalState(game.session);
  const def = levelOf(state);
  const facts = [`Score ${state.score}`, `${state.moves} moves`, `Best tile ${state.best}`];
  if (def && state.status === "won") {
    return {
      title: `Level ${def.id} cleared`,
      lines: facts,
      stars: state.stars,
      shareText: levelShare(def, state.stars, state.moves),
    };
  }
  if (def) {
    return {
      title: "Level lost",
      lines: [lossText(state.status), ...facts],
      stars: null,
      shareText: "",
    };
  }
  if (state.mode === "daily") {
    return {
      title: "Daily Trail finished",
      lines: [...facts, `Streak ${streak} ${streak === 1 ? "day" : "days"}`],
      stars: null,
      shareText: dailyShare(game.session.date, state.score, state.best, streak),
    };
  }
  return {
    title: game.session.ended ? "Run ended" : "No moves left",
    lines: facts,
    stars: null,
    shareText: endlessShare(state.size, state.score, state.best),
  };
};

/** Win, loss and game-over sheet with share text and the next step. */
export function ResultSheet({
  game,
  onLeave,
}: {
  game: Game;
  onLeave: (to: "home" | "levels") => void;
}) {
  const { router, share, services, feedback } = useApp();
  const profile = useProfile();
  const toast = useToast();
  const state = finalState(game.session);
  const result = resultOf(game, profile.progress.daily.streak);
  const def = levelOf(state);
  const won = state.mode === "level" && state.status === "won";
  const push = (action: () => void) => () => {
    feedback.emit({ type: "button" });
    action();
  };
  const doShare = async () => {
    if (!result.shareText) return;
    const sent = await share({ text: result.shareText });
    if (sent.path === "clipboard") toast.show("Result copied");
    else if (!sent.ok && !sent.cancelled) toast.show("Sharing is not available here", "danger");
  };
  return (
    <>
      <Sheet
        open={game.sheet === "result"}
        onClose={() => game.setSheet("none")}
        title={result.title}
        dismissOnBackdrop={false}
      >
        {result.stars !== null ? (
          <div class="mt-result__stars">
            <StarRating value={result.stars} />
          </div>
        ) : null}
        <ul class="mt-result__facts">
          {result.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {state.mode === "daily" ? (
          <p class="mt-muted">Next board in {untilNextDaily(services.clock.now())}.</p>
        ) : null}
        <div class="mt-stack">
          {won && def && def.id < LEVEL_COUNT ? (
            <Button
              fullWidth
              onClick={push(() => router.replace("game", { kind: "level", level: def.id + 1 }))}
            >
              Next level
            </Button>
          ) : null}
          {!won && canUndoNow(game.session) ? (
            <Button fullWidth variant="secondary" onClick={push(game.undo)}>
              Undo last move
            </Button>
          ) : null}
          {state.mode !== "daily" ? (
            <Button fullWidth variant={won ? "secondary" : "primary"} onClick={push(game.restart)}>
              {state.mode === "level" ? (won ? "Play again" : "Retry") : "Play again"}
            </Button>
          ) : null}
          {result.shareText ? (
            <Button fullWidth variant="secondary" onClick={push(() => void doShare())}>
              Share
            </Button>
          ) : null}
          {state.mode === "level" ? (
            <Button fullWidth variant="ghost" onClick={push(() => onLeave("levels"))}>
              Level map
            </Button>
          ) : null}
          <Button fullWidth variant="ghost" onClick={push(() => onLeave("home"))}>
            Home
          </Button>
        </div>
      </Sheet>
      {toast.toast ? (
        <Toast message={toast.toast.message} tone={toast.toast.tone} onDismiss={toast.dismiss} />
      ) : null}
    </>
  );
}
