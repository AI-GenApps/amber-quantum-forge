import type { GameState } from "@web-games/solitaire-core";
import { Icon } from "../components/icons";
import { SoundToggle } from "../components/SoundToggle";
import { formatTime } from "./engine";

export interface HudProps {
  readonly title: string;
  readonly seed: number;
  readonly dailyDate: string | null;
  readonly state: GameState;
  readonly seconds: number;
  readonly showTimer: boolean;
  readonly showScore: boolean;
  readonly onBack: () => void;
}

export function Hud(props: HudProps) {
  const { state } = props;
  const remaining =
    state.options.variant === "spider" ? `${8 - state.foundation.length} runs left` : null;
  return (
    <header class="hud">
      <button type="button" class="hud-back" aria-label="Back to home" onClick={props.onBack}>
        <Icon name="back" />
      </button>
      <div class="hud-title">
        <h1>{props.title}</h1>
        <p>
          {props.dailyDate ? <span class="badge">Daily {props.dailyDate}</span> : null}
          <span data-testid="deal-seed" class="deal-seed">
            Deal {props.seed}
          </span>
        </p>
      </div>
      <dl class="hud-stats">
        {props.showTimer ? (
          <div>
            <dt>Time</dt>
            <dd data-testid="time">{formatTime(props.seconds)}</dd>
          </div>
        ) : null}
        <div>
          <dt>Moves</dt>
          <dd data-testid="moves">{state.moves}</dd>
        </div>
        {props.showScore ? (
          <div>
            <dt>Score</dt>
            <dd data-testid="score">{state.score}</dd>
          </div>
        ) : null}
        {remaining ? (
          <div class="hud-runs">
            <dt>Runs</dt>
            <dd data-testid="runs">{state.foundation.length}/8</dd>
          </div>
        ) : null}
      </dl>
      <SoundToggle class="hud-sound" />
    </header>
  );
}
