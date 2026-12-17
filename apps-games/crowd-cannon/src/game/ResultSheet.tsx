import { LEVEL_COUNT } from "@web-games/crowd-cannon-core";
import { Button, Sheet, StarRating } from "@web-games/kit";
import { Sprite } from "../art/Sprite";
import type { Launch } from "./launch";
import type { Outcome } from "./useBattle";

export interface ResultSheetProps {
  readonly outcome: Outcome;
  readonly launch: Launch;
  readonly onRetry: () => void;
  readonly onNext: () => void;
  readonly onLeave: () => void;
  readonly onUpgrades: () => void;
}

const titleOf = (outcome: Outcome, launch: Launch): string => {
  if (launch.mode === "daily") return outcome.won ? "Daily cleared!" : "Daily missed";
  if (launch.mode === "practice") return outcome.won ? "Practice cleared" : "Practice over";
  if (outcome.won) return launch.levelId % 15 === 0 ? "The boss falls!" : "Spire toppled!";
  return outcome.integrity <= 0 ? "The Murk broke through" : "Time ran out";
};

const noteOf = (outcome: Outcome, launch: Launch): string => {
  if (launch.mode === "daily") {
    return outcome.won
      ? "Your score is saved. Come back tomorrow for a new board."
      : "Your one scored try is used. Practice is unlimited.";
  }
  if (launch.mode === "practice") return "Practice earns no rewards.";
  if (!outcome.won) return "Spend your coins on upgrades, then try again.";
  return outcome.improved ? "A new best!" : "";
};

interface Action {
  readonly label: string;
  readonly run: () => void;
}

/** The buttons of the sheet, the first being the one the player most likely wants. */
const actionsOf = (
  outcome: Outcome,
  launch: Launch,
  on: Pick<ResultSheetProps, "onRetry" | "onNext" | "onLeave" | "onUpgrades">,
): Action[] => {
  const leave = { label: launch.mode === "level" ? "Map" : "Done", run: on.onLeave };
  if (launch.mode === "daily") return [leave];
  if (launch.mode === "practice") return [{ label: "Practice again", run: on.onRetry }, leave];
  if (!outcome.won) {
    return [
      { label: "Try again", run: on.onRetry },
      { label: "Upgrades", run: on.onUpgrades },
      leave,
    ];
  }
  const again = { label: "Play again", run: on.onRetry };
  return launch.levelId < LEVEL_COUNT
    ? [{ label: "Next level", run: on.onNext }, again, leave]
    : [leave, again];
};

/** The win or lose sheet: stars, rewards and what to do next. */
export function ResultSheet({
  outcome,
  launch,
  onRetry,
  onNext,
  onLeave,
  onUpgrades,
}: ResultSheetProps) {
  const level = launch.mode === "level";
  const actions = actionsOf(outcome, launch, { onRetry, onNext, onLeave, onUpgrades });
  const title = titleOf(outcome, launch);
  const note = noteOf(outcome, launch);
  return (
    <Sheet
      open
      title={title}
      onClose={() => undefined}
      dismissOnBackdrop={false}
      variant="modal"
      class="cc-result"
    >
      <div data-testid="result" data-won={outcome.won}>
        {level || outcome.won ? (
          <StarRating
            value={outcome.stars}
            label={`${outcome.stars} of 3 stars`}
            class="cc-result__stars"
          />
        ) : null}
        <dl class="cc-result__rows">
          <div>
            <dt>Time</dt>
            <dd>{outcome.seconds} s</dd>
          </div>
          <div>
            <dt>Score</dt>
            <dd data-testid="score">{outcome.score}</dd>
          </div>
          <div>
            <dt>Cannon</dt>
            <dd>
              {outcome.integrity}/{outcome.maxIntegrity}
            </dd>
          </div>
        </dl>
        {outcome.coins > 0 || outcome.gems > 0 ? (
          <p class="cc-result__rewards" data-testid="rewards">
            {outcome.coins > 0 ? (
              <span class="cc-chip">
                <Sprite frame="icon-coin" height={22} color="#FFB84D" />+{outcome.coins}
              </span>
            ) : null}
            {outcome.gems > 0 ? (
              <span class="cc-chip">
                <Sprite frame="icon-gem" height={22} color="#4DD8D0" />+{outcome.gems}
              </span>
            ) : null}
          </p>
        ) : null}
        {note ? <p class="cc-result__note">{note}</p> : null}
        <div class="cc-result__actions">
          {actions.map((action, index) => (
            <Button
              key={action.label}
              size={index === 0 ? "large" : "medium"}
              variant={index === 0 ? "primary" : index === 1 ? "secondary" : "ghost"}
              fullWidth
              onClick={action.run}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
