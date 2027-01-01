import { CardArt, cardName } from "../../../games/1-card-chase/cardArt";
import { laneCells, pawnPoint, ringCells } from "../../../games/1-card-chase/geometry";
import { fill } from "../../../i18n";
import { color, gold, ink, label, paper, seats, tile, token, type View } from "./art";
import { boardText } from "./messages/board";

export function chase(v: View<"card-chase">, names: string[]) {
  return (
    <g transform="translate(14 14) scale(5.2)">
      {ringCells().map(({ col, row, square }) => (
        <rect
          key={square}
          x={col * 10 + 0.4}
          y={row * 10 + 0.4}
          width="9.2"
          height="9.2"
          rx="2"
          fill={square % 20 === 0 ? gold : tile}
        />
      ))}
      {seats.map((s, i) => {
        const side = i ? "rival" : "mine",
          x = i ? 81 : 29,
          y = i ? 26 : 84;
        return (
          <g key={s}>
            {laneCells(side).map(({ col, row }) => (
              <rect
                key={row}
                x={col * 10 + 0.5}
                y={row * 10 + 0.5}
                width="9"
                height="9"
                rx="2"
                fill={color[s]}
                opacity=".48"
              />
            ))}
            <rect x={x - 17} y={y - 10} width="34" height="20" rx="5" fill={tile} />
            {label(x, y - 4, names[i]!, 4.5, paper, 22)}
            <g transform={`translate(52 ${i ? 52.4 : 57.8}) scale(.09)`}>{token(s, 0, 0, 25)}</g>
            {label(
              57.5,
              i ? 54 : 60,
              v.pawns[s].filter((n) => n === 45).length,
              5,
              v.last?.seat === s && v.last.to === 45 ? gold : color[s],
            )}
            {v.pawns[s].map((n, j) => {
              const pt = pawnPoint(side, n, j),
                last = v.last?.seat === s && v.last.pawn === j;
              return (
                <g key={j} data-progress={n} data-last={last}>
                  {n !== 45 && (
                    <g
                      transform={`translate(${n ? pt.x : x + (j - 1) * 10} ${n ? pt.y : y + 3}) scale(.16)`}
                    >
                      {token(s, 0, 0, 25, last)}
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
      {label(29, 19, fill(boardText.deck, { n: v.deckLeft }), 5)}
      <g transform="translate(19 22)">
        <CardArt card={null} width={20} testId="deck" />
      </g>
      {label(81, 46, v.shown ? cardName(v.shown) : boardText.draw, 5, gold)}
      <g transform="translate(70 49)">
        {v.shown && (
          <>
            <rect x="-1" y="-1" width="24" height="33" rx="3" fill={gold} />
            <CardArt card={v.shown} width={22} testId="shown" />
          </>
        )}
      </g>
      {v.shownBy && <g transform="translate(81 89) scale(.16)">{token(v.shownBy, 0, 0, 25)}</g>}
      {label(29, 58, boardText.played, 4.4)}
      {v.played.map((card, i) => (
        <g key={i} transform={`translate(${12 + i * 11} 60)`}>
          <rect width="10" height="8" rx="1" fill={paper} />
          {label(
            5,
            5,
            card.kind === "step"
              ? card.steps
              : card.kind === "back"
                ? "−3"
                : card.kind === "swap"
                  ? "⇄"
                  : "↑",
            4.4,
            ink,
          )}
        </g>
      ))}
    </g>
  );
}
