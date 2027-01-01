import type { Seat } from "@web-games/two-player-core";
import {
  BASE,
  type ChaseView,
  isOnRing,
  pawnOnSquare,
  squareOf,
  targetOf,
} from "@web-games/two-player-core/games/1-card-chase";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { seatName } from "../../shell/seats";
import { CardArt, cardName } from "./cardArt";
import {
  BOARD,
  baseCentre,
  CELL,
  castlePoint,
  decorCentres,
  laneCells,
  type Point,
  pawnPoint,
  ringCells,
  type Side,
} from "./geometry";
import { text } from "./messages";
import { Pawn, SEAT_FILL } from "./Pawn";
import type { ChaseTurn } from "./useChaseTurn";

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
const SIDES: readonly Side[] = ["mine", "rival"];

/** The progress steps a previewed move passes through, for the dotted line. */
const pathOf = (from: number, to: number): readonly number[] => {
  if (from === BASE) return [BASE, to];
  const steps: number[] = [];
  const dir = to >= from ? 1 : -1;
  for (let p = from; p !== to + dir; p += dir) steps.push(p);
  return steps;
};

function Dish({
  at,
  owner,
  label,
  above = false,
}: {
  at: Point;
  owner: Seat | null;
  label: string;
  above?: boolean;
}) {
  return (
    <g class="cc-dish">
      <ellipse cx={at.x} cy={at.y + 1.2} rx="15" ry="9.5" fill="#000" opacity="0.28" />
      <ellipse
        cx={at.x}
        cy={at.y}
        rx="15"
        ry="9.5"
        fill={owner ? SEAT_FILL[owner] : "#3a3d70"}
        opacity={owner ? 0.5 : 0.45}
        stroke="#F4F1FA"
        stroke-width="0.6"
      />
      {label ? (
        <text
          x={at.x}
          y={at.y + (above ? -11.5 : 15)}
          text-anchor="middle"
          font-size="5.4"
          fill="#A9ABCB"
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}

function Tower({ side, owner }: { side: Side; owner: Seat }) {
  const at = castlePoint(side);
  const up = side === "mine" ? -1 : 1;
  return (
    <g fill={SEAT_FILL[owner]} stroke="#14162B" stroke-width="0.6">
      <rect
        x={at.x - 6.5}
        y={at.y - 3 + (up > 0 ? -1 : 0)}
        width="13"
        height="7"
        rx="1.4"
        opacity="0.9"
      />
      <path
        d={`M${at.x - 6.5} ${at.y + (up > 0 ? 3 : -3)} h2.6 v-1.8 h2.6 v1.8 h2.6 v-1.8 h2.6 v1.8 h2.6`}
        fill="none"
      />
    </g>
  );
}

export interface ChaseBoardProps {
  seat: Seat;
  view: ChaseView;
  turn: ChaseTurn;
  /** Pixel side of the whole board, to size the tap areas. */
  side: number;
  /** How this half's own and the opposite pawns are named to screen readers. */
  mineName: string;
  opponent: string;
  onDeck(): void;
}

/** The square board seen from `seat`: its own base, lane and castle nearest, the rival's across. */
export function ChaseBoard({
  seat,
  view,
  turn,
  side,
  mineName,
  opponent,
  onDeck,
}: ChaseBoardProps) {
  const rival = rivalOf(seat);
  const owner = (s: Side): Seat => (s === "mine" ? seat : rival);
  const hit = Math.max(5, (22 * BOARD) / side);
  const card = view.shown;
  const sel = turn.selected;
  const preview =
    sel !== null && card !== null && card.kind !== "swap"
      ? targetOf(view.pawns, seat, sel, card)
      : null;
  const from = sel === null ? 0 : (view.pawns[seat][sel] ?? 0);
  const ghostAt: Point | null = preview === null ? null : pawnPoint("mine", preview, sel ?? 0);
  const bumpAt =
    preview !== null &&
    isOnRing(preview) &&
    pawnOnSquare(view.pawns, rival, squareOf(seat, preview)) !== null
      ? ghostAt
      : null;
  const line =
    preview === null ? [] : pathOf(from, preview).map((p) => pawnPoint("mine", p, sel ?? 0));
  const canDraw = turn.mine && view.phase === "draw";

  return (
    // biome-ignore lint/a11y/useSemanticElements: an svg board has no fieldset equivalent; the group names it
    <svg
      class="cc-board"
      viewBox={`0 0 ${BOARD} ${BOARD}`}
      width={side}
      height={side}
      role="group"
      aria-label={fill(text.board, { name: seatName(seat) })}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a tap outside a pawn cancels the selection */}
      <rect
        class="cc-field"
        x="0"
        y="0"
        width={BOARD}
        height={BOARD}
        rx="7"
        onClick={turn.cancel}
      />
      {ringCells().map(({ square, col, row }) => (
        <rect
          key={square}
          class={`cc-cell ${(col + row) % 2 === 0 ? "cc-cell--a" : "cc-cell--b"}`}
          x={col * CELL + 0.6}
          y={row * CELL + 0.6}
          width={CELL - 1.2}
          height={CELL - 1.2}
          rx="1.8"
        />
      ))}
      {SIDES.map((side2) =>
        laneCells(side2).map((cell, i) => (
          <rect
            key={`${side2}-${i}`}
            class="cc-lane"
            x={cell.col * CELL + 1}
            y={cell.row * CELL + 1}
            width={CELL - 2}
            height={CELL - 2}
            rx="1.6"
            fill={SEAT_FILL[owner(side2)]}
            opacity="0.38"
          />
        )),
      )}
      {decorCentres.map((at) => (
        <Dish key={`${at.x}-${at.y}`} at={at} owner={null} label="" />
      ))}
      <Dish
        at={baseCentre("mine")}
        owner={seat}
        label={
          seatName(seat) === seatText.you
            ? text.yourBase
            : fill(text.base, { name: seatName(seat) })
        }
      />
      <Dish
        at={baseCentre("rival")}
        owner={rival}
        label={fill(text.base, { name: seatName(rival) })}
        above
      />
      <Tower side="mine" owner={seat} />
      <Tower side="rival" owner={rival} />

      <g class={`cc-deck${canDraw ? " cc-deck--active" : ""}`} transform="translate(14 30)">
        <g class="cc-bob">
          <CardArt card={null} width={24} testId={`cc-deckart-${seat}`} />
        </g>
        <text
          x="12"
          y="39"
          text-anchor="middle"
          font-size="5.4"
          fill="#A9ABCB"
          data-testid={`cc-left-${seat}`}
        >
          {fill(text.left, { count: view.deckLeft })}
        </text>
        {/* biome-ignore lint/a11y/useSemanticElements: svg cannot hold a button element; role and key handling stand in */}
        <g
          data-native="true"
          role="button"
          tabindex={canDraw ? 0 : -1}
          aria-label={text.draw}
          aria-disabled={!canDraw}
          class="cc-tap"
          data-testid={`cc-deck-${seat}`}
          data-active={canDraw ? "true" : "false"}
          onClick={onDeck}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key === "Enter" || event.key === " ") onDeck();
          }}
        >
          <rect x="-4" y="-4" width="32" height="42" fill="transparent" />
        </g>
      </g>
      <g
        key={`${view.draws.p1}-${view.draws.p2}`}
        class={`cc-shown${view.phase === "draw" ? " cc-shown--old" : ""}`}
        transform="translate(70 34)"
        data-testid={`cc-shown-${seat}`}
        data-card={card === null ? "none" : cardName(card)}
        data-kind={card?.kind ?? "none"}
      >
        {card === null ? (
          <rect
            x="0"
            y="0"
            width="28"
            height="39"
            rx="3"
            fill="none"
            stroke="#A9ABCB"
            stroke-dasharray="2 2"
            opacity="0.5"
          />
        ) : (
          <CardArt card={card} width={28} />
        )}
      </g>

      {line.length > 1 ? (
        <polyline
          class="cc-path"
          points={line.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="none"
          data-testid={`cc-path-${seat}`}
        />
      ) : null}
      {SIDES.map((side2) =>
        view.pawns[owner(side2)].map((progress, index) => {
          const own = side2 === "mine";
          const isTarget = !own && turn.targets.has(index);
          const interactive = own ? turn.movable.has(index) : isTarget;
          return (
            <Pawn
              key={`${side2}-${index}`}
              owner={owner(side2)}
              at={pawnPoint(side2, progress, index)}
              progress={progress}
              testId={`cc-pawn-${seat}-${side2}-${index}`}
              movable={own && turn.movable.has(index)}
              selected={own && sel === index}
              target={isTarget}
              hit={hit}
              label={
                own && mineName === seatText.you
                  ? fill(text.yourPawn, { n: index + 1 })
                  : fill(text.pawn, { name: own ? mineName : opponent, n: index + 1 })
              }
              {...(interactive
                ? { onTap: () => (own ? turn.tapMine(index) : turn.tapRival(index)) }
                : {})}
            />
          );
        }),
      )}
      {ghostAt && sel !== null ? (
        <g data-testid={`cc-ghost-${seat}`} data-to={preview ?? 0}>
          {bumpAt ? (
            <path
              class="cc-burst"
              transform={`translate(${bumpAt.x} ${bumpAt.y})`}
              d="M0 -7 L1.6 -2 L7 -2.6 L2.8 0.8 L5 6 L0 3 L-5 6 L-2.8 0.8 L-7 -2.6 L-1.6 -2 Z"
              fill="#FFD166"
              opacity="0.85"
            />
          ) : null}
          <Pawn
            owner={seat}
            at={ghostAt}
            progress={preview ?? 0}
            testId={`cc-ghostpawn-${seat}`}
            hit={hit}
            ghost
            label={text.moveHere}
            onTap={turn.commit}
          />
        </g>
      ) : null}
    </svg>
  );
}
