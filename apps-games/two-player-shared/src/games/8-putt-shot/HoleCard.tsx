import type { HoleResult, PuttView } from "@web-games/two-player-core/games/8-putt-shot";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { VIEW_W } from "./frame";
import { text } from "./messages";
import type { PuttSkin } from "./skin";

const SEAT_VAR = { p1: "var(--duo-red, #ff6b57)", p2: "var(--duo-blue, #4f9dff)" } as const;

const rowText = (skin: PuttSkin, result: HoleResult, seat: "p1" | "p2"): string => {
  const tries = result.used[seat];
  const points = result.points[seat];
  switch (skin.config.scoring) {
    case "strokes":
      return plural(text.strokes, result.strokes[seat]);
    case "hole-points":
      return `${plural(text.strokes, result.strokes[seat])}${points > 0 ? `  +${points}` : ""}`;
    default:
      return result.holed[seat] ? `${plural(text.kicks, tries)}  +${points}` : text.notHoled;
  }
};

/** The card that shows between holes: both seats' result on the hole just played. */
export function HoleCard({
  view,
  skin,
  labels,
}: {
  view: PuttView;
  skin: PuttSkin;
  labels: { readonly own: string; readonly rival: string };
}) {
  const result = view.history[view.history.length - 1];
  if (view.stage !== "card" || !result) return null;
  const rival = view.you === "p1" ? "p2" : "p1";
  const rows: readonly (readonly ["p1" | "p2", string])[] = [
    [view.you, labels.own],
    [rival, labels.rival],
  ];
  return (
    <g data-testid="hole-card" data-hole={view.history.length}>
      <rect x="50" y="116" width={VIEW_W - 100} height="130" rx="18" class="pt-card" />
      <text x={VIEW_W / 2} y="148" text-anchor="middle" class="pt-card__title">
        {fill(text.cardTitle, { n: view.history.length })}
      </text>
      {rows.map(([seat, label], i) => (
        <g key={seat} data-testid={`card-${seat}`}>
          <circle cx="82" cy={180 + i * 30} r="6" fill={SEAT_VAR[seat]} />
          <text x="98" y={185 + i * 30} class="pt-card__name">
            {label}
          </text>
          <text x={VIEW_W - 82} y={185 + i * 30} text-anchor="end" class="pt-card__value">
            {rowText(skin, result, seat)}
          </text>
        </g>
      ))}
    </g>
  );
}
