import {
  BLACK,
  objectiveGoal,
  type Puzzle,
  type PuzzleAttempt,
  type Unlock,
} from "@web-games/chess-core";
import { Button, Screen, StarRating } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { colorNoun } from "../a11y/labels";
import { useApp } from "../app/AppContext";
import { useSignalValue } from "../app/hooks";
import type { SlotId } from "../art/slots";
import { PlayBoard } from "../board/PlayBoard";
import { Backdrop } from "../components/Backdrop";
import { Icon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import { useShortcuts } from "../game/useShortcuts";
import { useCountUp, useFlourish } from "../motion/hooks";
import { t } from "../strings";
import { createPuzzleSession, type PuzzleSession } from "./puzzle-session";
import { UnlockSheet } from "./UnlockSheet";

export interface SolvedInfo {
  readonly lines: readonly string[];
  readonly unlocks: readonly Unlock[];
  readonly shareText: string | null;
}

export interface PuzzlePlayerProps {
  readonly puzzle: Puzzle;
  readonly title: string;
  readonly screen: string;
  readonly backdrop: SlotId;
  readonly onSolved: (attempt: PuzzleAttempt) => SolvedInfo;
  readonly onNext: (() => void) | null;
  readonly children?: ComponentChildren;
}

export function PuzzlePlayer(props: PuzzlePlayerProps) {
  const env = useApp();
  const { puzzle } = props;
  const [info, setInfo] = useState<SolvedInfo | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const onSolved = useRef(props.onSolved);
  onSolved.current = props.onSolved;
  const ref = useRef<PuzzleSession | null>(null);
  if (ref.current === null) {
    ref.current = createPuzzleSession(puzzle, {
      announce: (text) => env.announcer.say(text),
      emit: (event) => env.feedback.emit(event),
      wait: (ms) => env.timing.wait(ms),
      replyDelayMs: env.timing.replyDelayMs,
      stepMs: env.timing.solutionStepMs,
      nowMs: () => env.timing.nowMs(),
      onSolved: (attempt) => {
        const solved = onSolved.current(attempt);
        setInfo(solved);
        if (solved.unlocks.length > 0) {
          env.feedback.emit("unlock");
          setUnlockOpen(true);
        }
      },
    });
  }
  const session = ref.current;
  const view = useSignalValue(session.view);
  useEffect(() => () => session.dispose(), [session]);
  useShortcuts({ h: () => session.hint() });

  const side = puzzle.side;
  const solved = view.status === "solved";
  const shownStars = useCountUp(solved ? view.stars : 0);
  const flourish = useFlourish<HTMLDivElement>(solved);
  const arrow =
    view.hintFrom !== null && view.hintTo !== null
      ? { from: view.hintFrom, to: view.hintTo }
      : null;
  const share = (): void => {
    if (info?.shareText) void env.share({ title: t("share.dailyTitle"), text: info.shareText });
  };

  return (
    <Screen name={props.screen} class="ch-screen ch-puzzle">
      <Backdrop slot={props.backdrop} />
      <ScreenHeader title={props.title} />
      <div class="ch-banner" data-goal="true">
        <span class="ch-banner-text">
          {t("puzzle.goal", { side: colorNoun(side), goal: objectiveGoal(puzzle.objective) })}
        </span>
        <StarRating value={view.stars} label={t("puzzle.starsNow", { count: view.stars })} />
      </div>
      <p
        class="ch-note"
        data-puzzle-message={view.message ?? "none"}
        aria-hidden={view.message === null}
      >
        {view.message === "wrong"
          ? t("puzzle.wrong")
          : view.message === "right"
            ? t("puzzle.right")
            : ""}
      </p>
      <PlayBoard
        position={view.position}
        legal={view.legal}
        selectableColor={view.status === "playing" && !view.locked ? side : null}
        flipped={side === BLACK}
        lastMove={view.lastMove}
        checkSquare={view.checkSquare}
        hintFrom={view.hintFrom}
        hintArrow={arrow}
        slide={view.slide}
        resetKey={`${view.resetKey}:${view.position.fullmove}:${view.position.turn}`}
        onMove={(move) => void session.play(move)}
      />
      {solved ? (
        <div class="ch-solved" data-solved="true" ref={flourish}>
          <StarRating value={shownStars} label={t("puzzle.starsNow", { count: view.stars })} />
          {info?.lines.map((line) => (
            <p key={line} class="ch-body">
              {line}
            </p>
          ))}
          <div class="ch-actions">
            {info?.shareText ? (
              <Button variant="secondary" onClick={share}>
                <Icon name="share" /> {t("daily.share")}
              </Button>
            ) : null}
            {props.onNext ? (
              <Button variant="primary" onClick={props.onNext}>
                {t("puzzle.next")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div class="ch-tools" role="toolbar" aria-label={t("puzzle.tools")}>
          <button
            type="button"
            class="ch-tool"
            data-tool="hint"
            disabled={view.status !== "playing" || view.locked}
            onClick={() => session.hint()}
          >
            <Icon name="hint" />
            <span>{t("puzzle.hint", { count: view.hintsUsed })}</span>
          </button>
          <button
            type="button"
            class="ch-tool"
            data-tool="restart"
            disabled={view.status === "showing"}
            onClick={() => session.restart()}
          >
            <Icon name="restart" />
            <span>{t("puzzle.restart")}</span>
          </button>
          <button
            type="button"
            class="ch-tool"
            data-tool="solution"
            disabled={view.status !== "playing" || view.locked}
            onClick={() => void session.showSolution()}
          >
            <Icon name="book" />
            <span>{t("puzzle.solution")}</span>
          </button>
        </div>
      )}
      {props.children}
      <UnlockSheet
        open={unlockOpen}
        unlocks={info?.unlocks ?? []}
        onClose={() => setUnlockOpen(false)}
      />
    </Screen>
  );
}
