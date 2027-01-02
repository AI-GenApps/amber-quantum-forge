import { number40, rank40, suit40 } from "@web-games/two-player-core/kits/deck40";
import { Portrait } from "../card/Portrait";
import "./deck40.css";
import type { Skin } from "./names";
import { SPANISH_INK, SpanishFigure, SpanishSuit } from "./SpanishSuit";

/** Spades, clubs, diamonds and hearts, about 22 across around the origin. */
const FRENCH = [
  "M0-11C4-5 11-2 11 3C11 8 5 9 2 6L4 11H-4L-2 6C-5 9-11 8-11 3C-11-2-4-5 0-11Z",
  "M0-11a5 5 0 0 1 3.6 8.4A5 5 0 1 1 2 6L4 11H-4L-2 6A5 5 0 1 1-3.6-2.6A5 5 0 0 1 0-11Z",
  "M0-12L9 0 0 12-9 0Z",
  "M0 11C-6 5-11 1-11-4C-11-11-2-12 0-6C2-12 11-11 11-4C11 1 6 5 0 11Z",
];
/** Gaps in the frame line tell the suits apart at a glance: coins 0, cups 1, swords 2, clubs 3. */
const GAPS = [2, 3, 0, 1];

/** A frame side from `from` to `to` with `gaps` breaks in it. */
function broken(from: number, to: number, y: number, gaps: number) {
  const piece = (to - from - gaps * 3) / (gaps + 1);
  return Array.from(
    { length: gaps + 1 },
    (_, i) => `M${from + i * (piece + 3)} ${y}h${piece}`,
  ).join("");
}

function Corner({ id, skin }: { id: number; skin: Skin }) {
  const suit = suit40(id),
    rank = rank40(id);
  const french = ["A", "2", "3", "4", "5", "6", "7", "J", "Q", "K"][rank];
  return (
    <g>
      <text x="11" y="19" class="d40-number">
        {skin === "spanish" ? number40(id) : french}
      </text>
      <g transform="translate(11 29) scale(0.64)">
        {skin === "spanish" ? <SpanishSuit suit={suit} /> : <path d={FRENCH[suit]} />}
      </g>
    </g>
  );
}

function Middle({ id, skin }: { id: number; skin: Skin }) {
  const suit = suit40(id),
    rank = rank40(id);
  if (skin === "french")
    return rank < 7 ? (
      <path d={FRENCH[suit]} transform={`translate(31 45) scale(${rank === 0 ? 1.6 : 1.25})`} />
    ) : (
      <svg x="15" y="24" width="30" height="42" aria-hidden="true">
        <Portrait rank={rank + 4} />
      </svg>
    );
  if (rank >= 7)
    return (
      <>
        <g transform="translate(32 33)">
          <SpanishFigure rank={rank} suit={suit} />
        </g>
        <g transform="translate(28 58) scale(0.9)">
          <SpanishSuit suit={suit} />
        </g>
      </>
    );
  return (
    <>
      <g transform={`translate(31 43) scale(${rank === 0 ? 1.55 : 1.35})`}>
        <SpanishSuit suit={suit} />
      </g>
      {Array.from({ length: rank + 1 }, (_, i) => (
        <circle key={i} cx={27 - rank * 2.2 + i * 4.4} cy="70" r="1.6" />
      ))}
    </>
  );
}

/**
 * One card of the 40-card deck as a 2 to 3 drawing that fills its box. No id draws the back. `top`
 * adds the star of a card that beats the rest in this hand.
 */
export function DeckCard(props: { id?: number; skin: Skin; back?: string; top?: boolean }) {
  const { id, skin, back, top } = props;
  if (id === undefined)
    return back ? (
      <img class="d40 d40-back" src={back} alt="" />
    ) : (
      <svg class="d40 d40-back" viewBox="0 0 60 90" aria-hidden="true">
        <rect x="1" y="1" width="58" height="88" rx="5" class="d40-back__edge" />
        <path class="d40-back__weave" d="M9 20L30 9l21 11-42 25 42 25-21 11-21-11 42-25Z" />
      </svg>
    );
  const suit = suit40(id);
  const ink = skin === "spanish" ? (SPANISH_INK[suit] as string) : suit > 1 ? "#b3282d" : "#2b2438";
  const gaps = skin === "spanish" ? (GAPS[suit] as number) : 0;
  return (
    <svg class="d40" viewBox="0 0 60 90" aria-hidden="true" data-card={id} style={{ color: ink }}>
      <rect x="1" y="1" width="58" height="88" rx="5" class="d40-paper" />
      <path
        class="d40-frame"
        d={`${broken(22, 55, 5, gaps)}M55 5V51${broken(5, 38, 85, gaps)}M5 85V39`}
      />
      <g fill="currentColor">
        <Middle id={id} skin={skin} />
        <Corner id={id} skin={skin} />
        <g transform="rotate(180 30 45)">
          <Corner id={id} skin={skin} />
        </g>
      </g>
      {top && (
        <path
          class="d40-top"
          d="M47 9l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8Z"
        />
      )}
    </svg>
  );
}
