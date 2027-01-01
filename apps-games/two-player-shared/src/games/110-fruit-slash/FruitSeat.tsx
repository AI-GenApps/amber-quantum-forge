import type { GestureSink } from "@web-games/two-player-core";
import {
  POINTS_TO_WIN,
  type SlashAction,
  type SlashView,
} from "@web-games/two-player-core/games/110-fruit-slash";
import { useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { playText } from "../messages/play";
import { slashLayout } from "./geometry";
import { Medallion } from "./Medallion";
import { text } from "./messages";
import "./fruitSlash.css";

const COLOUR = { p1: "var(--duo-red, #ff6b57)", p2: "var(--duo-blue, #4f9dff)" } as const;

const label = (props: SeatProps<SlashView, SlashAction>): string => {
  const { view, phase, isBot } = props;
  if (phase === "countdown") return playText.getReady;
  if (view.lock > 0) return text.locked;
  return isBot ? text.botSlashes : text.fruitOnly;
};

/** The blade at the bottom edge: a hilt, a guard in the seat colour and a bright blade, turned by CSS on a tap. */
function Blade({ colour }: { colour: string }) {
  return (
    <svg viewBox="0 0 160 140" width="160" height="140" aria-hidden="true" class="fruit__blade-art">
      <path
        d="M 68 92 L 75 22 Q 80 0 85 22 L 92 92 Z"
        fill="#f4f1fa"
        stroke="#14162b"
        stroke-width="3"
        stroke-linejoin="round"
      />
      <path
        d="M 80 14 L 80 88"
        stroke={colour}
        stroke-width="4"
        stroke-linecap="round"
        opacity="0.8"
      />
      <rect
        x="56"
        y="90"
        width="48"
        height="10"
        rx="5"
        fill={colour}
        stroke="#14162b"
        stroke-width="3"
      />
      <rect
        x="73"
        y="100"
        width="14"
        height="34"
        rx="6"
        fill="#4a3226"
        stroke="#14162b"
        stroke-width="3"
      />
    </svg>
  );
}

/** One seat of Fruit Slash: a copy of the medallion upright for this player, a tap pad and a blade. */
export function FruitSeat(props: SeatProps<SlashView, SlashAction>) {
  const { seat, view, submit, feel, isBot, size, reducedMotion } = props;
  const layout = useMemo(() => slashLayout(size), [size]);
  const latest = useRef(view);
  latest.current = view;
  const [swing, setSwing] = useState(0);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              if (!submit({ type: "slash" })) return;
              const current = latest.current;
              setSwing((n) => n + 1);
              const at = { seat, x: point.x, y: point.y };
              if (current.phase === "icon" && current.icon?.kind === "fruit")
                feel.emit("score", at);
              else if (current.phase !== "sliced") feel.emit("miss", at);
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  const rival = seat === "p1" ? "p2" : "p1";
  const own = view.scores[seat];
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const slicer = view.slicedBy === null ? COLOUR[seat] : COLOUR[view.slicedBy];
  return (
    <div
      class={`fruit fruit--${seat} fruit--${state}`}
      data-testid={`fruit-${seat}`}
      data-state={state}
      data-lock={view.lock > 0 ? "true" : "false"}
    >
      <svg
        class="fruit__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={text.medallion}
      >
        <g
          transform={`translate(${layout.cx} ${layout.cy})`}
          data-testid={`fruit-icon-${seat}`}
          data-icon={view.icon?.name ?? "none"}
          data-kind={view.icon?.kind ?? "none"}
          data-phase={view.phase}
        >
          <Medallion view={view} slicer={slicer} radius={layout.radius} />
        </g>
      </svg>
      <GameScore
        label={playText.points}
        value={own}
        of={POINTS_TO_WIN}
        data-testid={`fruit-score-${seat}`}
      />
      <GameScore
        label={opponentName(props.mode, seat)}
        value={view.scores[rival]}
        corner="right"
        data-testid={`fruit-rival-${seat}`}
      />
      {view.winner === null ? (
        <p
          class="duo-hud duo-hud--hint fruit__label"
          data-testid={`fruit-label-${seat}`}
          style={{ top: `${layout.labelTop}px` }}
        >
          {label(props)}
        </p>
      ) : null}
      <div
        key={reducedMotion ? 0 : swing}
        class={`fruit__blade${swing > 0 && !reducedMotion ? " fruit__blade--swing" : ""}`}
        data-testid={`fruit-blade-${seat}`}
        data-swings={swing}
        data-locked={view.lock > 0 ? "true" : "false"}
      >
        <Blade colour={COLOUR[seat]} />
        {view.lock > 0 ? (
          <svg
            class="fruit__cross"
            role="img"
            aria-label={text.falseTap}
            viewBox="0 0 60 60"
            width="60"
            height="60"
            data-testid={`fruit-cross-${seat}`}
          >
            <path
              d="M 10 10 L 50 50 M 50 10 L 10 50"
              stroke="#ff4d4d"
              stroke-width="9"
              stroke-linecap="round"
            />
          </svg>
        ) : null}
      </div>
    </div>
  );
}
