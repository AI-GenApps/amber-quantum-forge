import { SymbolMark } from "../../../games/35-pair-flip/symbols";
import { fill } from "../../../i18n";
import { color, gold, ink, label, paper, seats, tile, token, type View } from "./art";
import { boardText } from "./messages/board";

export function pairs(v: View<"pair-flip">) {
  return v.cards.map((card, i) => {
    const recent = v.recent.includes(i),
      down = card.state === "down";
    return (
      <g
        key={i}
        transform={`translate(${(i % 4) * 144 + 20} ${Math.floor(i / 4) * 116 + 16})`}
        data-state={card.state}
        data-last={recent}
      >
        <rect
          width="128"
          height="104"
          rx="17"
          stroke={recent ? gold : down ? "#747bbe" : paper}
          stroke-width={recent ? 7 : 2}
          fill={down ? tile : paper}
        />
        {down ? (
          <path
            d="M64 17 95 52 64 87 33 52Z M64 36 50 52 64 68 78 52Z"
            fill="#929ad4"
            fill-rule="evenodd"
          />
        ) : (
          <SymbolMark index={card.symbol} x={19} y={7} size={90} />
        )}
        {card.state === "claimed" && token(card.owner, 109, 18, 14)}
      </g>
    );
  });
}

export function bloom(v: View<"dot-bloom">, names: string[]) {
  return (
    <>
      {seats.map((s, i) => label(300, i ? 31 : 590, names[i]!, 25, color[s], 350))}
      <g transform="translate(36 36) scale(.88)">
        {v.owner.map((side, i) => {
          const n = v.dots[i]!,
            last = v.last === i;
          return (
            <g
              key={i}
              transform={`translate(${68 + 116 * (i % 5)} ${68 + 116 * Math.floor(i / 5)})`}
              data-owner={side ?? "none"}
              data-dots={n}
              data-last={last}
            >
              <rect
                x="-53"
                y="-53"
                width="106"
                height="106"
                rx="16"
                fill={tile}
                stroke={last ? gold : "none"}
                stroke-width="6"
              />
              {side && (
                <>
                  {Array.from({ length: n }, (_, j) => (
                    <g key={j} transform={`rotate(${(360 * j) / n})`} fill={color[side]}>
                      {side === "p1" ? (
                        <ellipse cy="-28" rx="14" ry="19" />
                      ) : (
                        <path d="M0 -50 15 -26 0 -7 -15 -26Z" />
                      )}
                    </g>
                  ))}
                  <circle
                    r="13"
                    fill={side === "p1" ? paper : ink}
                    stroke={paper}
                    stroke-width="4"
                  />
                </>
              )}
            </g>
          );
        })}
      </g>
    </>
  );
}

export function walls(v: View<"wall-dash">, names: string[]) {
  const a = v.last?.action;
  return (
    <>
      {seats.map((s, i) =>
        label(300, i ? 590 : 31, fill(boardText.goal, { name: names[i]! }), 25, color[s], 350),
      )}
      {Array.from({ length: 49 }, (_, i) => (
        <rect
          key={i}
          x={47 + (i % 7) * 74}
          y={47 + Math.floor(i / 7) * 74}
          width="62"
          height="62"
          rx="12"
          fill={tile}
        />
      ))}
      {v.walls.map(({ row, col, orient, seat }, i) => {
        const last = a?.kind === "wall" && i === v.walls.length - 1;
        return (
          <g
            key={i}
            transform={`translate(${115 + 74 * col} ${115 + 74 * row}) rotate(${orient === "flat" ? 0 : 90})`}
            data-wall={orient}
            data-last={last}
          >
            <rect
              x="-69"
              y="-7"
              width="138"
              height="14"
              rx="6"
              fill={color[seat]}
              stroke={last ? gold : ink}
              stroke-width={last ? 4 : 2}
            />
            {seat === "p2" && (
              <path d="M-59 0H59" stroke={ink} stroke-width="4" stroke-dasharray="10 7" />
            )}
          </g>
        );
      })}
      {seats.map((side) => {
        const pos = v.pawns[side],
          last = a?.kind === "move" && a.to === pos;
        return (
          <g key={side} data-pawn={pos} data-last={last}>
            {token(side, 78 + (pos % 7) * 74, 78 + Math.floor(pos / 7) * 74, 26, last)}
          </g>
        );
      })}
    </>
  );
}
