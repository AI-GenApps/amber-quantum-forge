import { SHAPES_SHEET } from "@web-games/two-player-core/games/89-dice-sheet-2";
import { text as sheetText } from "../../../games/10-dice-sheet/messages";
import { fill } from "../../../i18n";
import { plural } from "../../../i18n/format";
import { color, dice, gold, ink, label, paper, seats, tile, token, type View } from "./art";
import { boardText } from "./messages/board";

export function sheet(v: View<"dice-sheet-2">, names: string[]) {
  return (
    <>
      {dice(v.dice, 12, v.held, v.changed)}
      {seats.map((side, i) => label(329 + i * 169, 145, names[i]!, 25, color[side], 112))}
      {SHAPES_SHEET.rows.map(({ key }, row) => (
        <g key={key} transform={`translate(12 ${158 + row * 39})`}>
          <rect width="576" height="36" rx="8" fill={row % 2 ? "#2d3059" : tile} />
          <text x="12" y="27" fill={paper} font-size="24" font-weight="700">
            {sheetText.rows[key as keyof typeof sheetText.rows]}
          </text>
          {seats.map((side, i) => {
            const last = v.scored?.row === row && v.scored.seat === side;
            const n = v.sheets[side][row];
            return (
              <g key={side} data-entry={n ?? ""} data-last={last}>
                <rect
                  x={238 + i * 169}
                  width="158"
                  height="36"
                  rx="7"
                  fill={last ? gold : ink}
                  fill-opacity={last ? 1 : 0.48}
                />
                {label(
                  317 + i * 169,
                  28,
                  n ?? "–",
                  27,
                  last ? ink : n === null ? "#9ca1ce" : paper,
                )}
              </g>
            );
          })}
        </g>
      ))}
    </>
  );
}
export function box(v: View<"shut-the-box">, names: string[]) {
  return (
    <>
      {seats.map((side, i) => (
        <g key={side} transform={`translate(0 ${i * 341})`}>
          {label(300, 39, names[i]!, 29, color[side], 380)}
          {Array.from({ length: 12 }, (_, j) => {
            const n = j + 1,
              open = v.open[side].includes(n),
              last = v.shut?.seat === side && v.shut.tiles.includes(n);
            return (
              <g
                key={n}
                data-open={open}
                data-last={last}
                transform={`translate(${17 + (j % 6) * 96} ${53 + Math.floor(j / 6) * 95})`}
              >
                <rect
                  width="85"
                  height="86"
                  rx="13"
                  fill={open ? paper : tile}
                  stroke={last ? gold : "none"}
                  stroke-width="5"
                />
                {label(42, 59, n, 46, open ? ink : "#bbc1e4")}
                {!open && (
                  <path
                    d="M12 72 73 14"
                    stroke={last ? gold : paper}
                    stroke-width="6"
                    stroke-linecap="round"
                  />
                )}
              </g>
            );
          })}
        </g>
      ))}
      {dice(v.dice ?? [0, 0], 263)}
      {v.dice && label(459, 315, "= " + (v.dice[0]! + v.dice[1]!), 40, gold)}
    </>
  );
}
export function backgammon(v: View<"backgammon">, names: string[]) {
  return (
    <>
      {seats.map((s, i) => (
        <g key={s}>
          {label(
            300,
            i ? 36 : 579,
            plural(boardText.pips, v.pips[s], {
              name:
                Array.from(names[i]!).length > 9
                  ? Array.from(names[i]!).slice(0, 8).join("") + "…"
                  : names[i]!,
              bar: v.bar[s],
            }),
            24,
            color[s],
          )}
          {v.bar[s] > 0 && token(s, 300, i ? 92 : 508, 18)}
          {v.bar[s] > 0 && label(300, i ? 148 : 468, v.bar[s], 26)}
        </g>
      ))}
      {v.points.map((value, i) => {
        const top = i >= 12,
          col = top ? i - 12 : 11 - i,
          x = 35 + 44 * col + (col >= 6 ? 46 : 0);
        const last = v.landing === i;
        return (
          <g
            key={i}
            transform={`translate(${x} ${top ? 57 : 543})`}
            data-point={value}
            data-last={last}
          >
            <path
              d="M-21 0H21L0 196Z"
              transform={top ? "" : "scale(1 -1)"}
              fill={i % 2 ? "#51588d" : "#a5a9d1"}
              stroke={last ? gold : "none"}
              stroke-width="4"
            />
            {Array.from({ length: Math.min(5, Math.abs(value)) }, (_, j) =>
              token(
                value > 0 ? "p1" : "p2",
                0,
                (top ? 1 : -1) * (22 + j * 38),
                19,
                last && j === 0,
              ),
            )}
            {Math.abs(value) > 5 && (
              <>
                <circle cy={top ? 174 : -174} r="16" fill={paper} />
                {label(0, top ? 182 : -166, Math.abs(value), 23, ink)}
              </>
            )}
          </g>
        );
      })}
      {dice(v.roll?.dice ?? [0, 0], 264)}
      {label(105, 309, boardText.roll, 27)}
      {label(
        490,
        309,
        v.roll?.blocked
          ? boardText.blocked
          : v.remaining.length
            ? fill(boardText.leftDice, {
                dice:
                  v.remaining.length > 1 && v.remaining.every((n) => n === v.remaining[0])
                    ? v.remaining[0] + " × " + v.remaining.length
                    : v.remaining.join(" · "),
              })
            : v.landing === "off"
              ? boardText.borneOff
              : "–",
        23,
        gold,
      )}
    </>
  );
}
