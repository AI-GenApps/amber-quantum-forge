import type { Seat } from "@web-games/two-player-core";
import { sprite } from "../../themes/sprites";
import type { Point } from "./geometry";

export const SEAT_FILL: Record<Seat, string> = { p1: "#FF6B57", p2: "#4F9DFF" };

export interface PawnProps {
  owner: Seat;
  at: Point;
  testId: string;
  progress: number;
  /** This pawn can be played with the shown card: it gets a ring. */
  movable?: boolean;
  selected?: boolean;
  /** A rival pawn that the swap can take. */
  target?: boolean;
  /** Radius, in drawing units, of the invisible tap area (padded to 44 pt). */
  hit: number;
  /** Tappable: the group becomes a native control so the seat zone leaves its tap alone. */
  onTap?: () => void;
  label: string;
  ghost?: boolean;
}

/** A pawn: a rounded bowling-pin with a dot head and a ring mark, in its seat's colour. */
export function Pawn(props: PawnProps) {
  const { owner, at, testId, progress, movable, selected, target, hit, onTap, label, ghost } =
    props;
  const picture = sprite("1-card-chase", owner);
  const fill = SEAT_FILL[owner];
  const body = (
    <g opacity={ghost ? 0.55 : 1}>
      <ellipse cx="0" cy="4.6" rx="3.6" ry="1.1" fill="#000" opacity="0.25" />
      <path
        d="M-1.9 -1 Q-3.7 3 -3.1 4.4 H3.1 Q3.7 3 1.9 -1 Z"
        fill={fill}
        stroke="#14162B"
        stroke-width="0.6"
      />
      <circle cx="0" cy="-2.6" r="2.7" fill={fill} stroke="#14162B" stroke-width="0.6" />
      <circle cx="0" cy="-2.9" r="0.9" fill="#F4F1FA" />
      <path d="M-2.6 2.4 Q0 3.6 2.6 2.4" fill="none" stroke="#F4F1FA" stroke-width="0.7" />
    </g>
  );
  return (
    <g
      class={`cc-pawn${ghost ? " cc-pawn--ghost" : ""}`}
      style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
      data-testid={testId}
      data-progress={progress}
      data-movable={movable ? "true" : "false"}
      data-selected={selected ? "true" : "false"}
      data-target={target ? "true" : "false"}
    >
      {movable || target ? (
        <circle
          class={`cc-ring${selected ? " cc-ring--on" : ""}${target ? " cc-ring--target" : ""}`}
          cx="0"
          cy="0.8"
          r="6.4"
          fill="none"
        />
      ) : null}
      {picture ? (
        <image
          href={picture}
          x={-6}
          y={-6}
          width={12}
          height={12}
          opacity={ghost ? 0.55 : 1}
          pointer-events="none"
        />
      ) : (
        body
      )}
      {onTap ? (
        // biome-ignore lint/a11y/useSemanticElements: svg cannot hold a button element; role and key handling stand in
        <g
          data-native="true"
          role="button"
          tabindex={0}
          aria-label={label}
          class="cc-tap"
          onClick={onTap}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key === "Enter" || event.key === " ") onTap();
          }}
        >
          <circle cx="0" cy="0" r={hit} fill="transparent" />
        </g>
      ) : null}
    </g>
  );
}
