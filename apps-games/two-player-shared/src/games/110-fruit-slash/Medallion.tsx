import { ICON_TICKS, type SlashView } from "@web-games/two-player-core/games/110-fruit-slash";
import { IconArt } from "./IconArt";

export interface MedallionProps {
  view: SlashView;
  /** Colour of the seat whose slash won the fruit, if any. */
  slicer: string;
  radius: number;
}

/** The round medallion: a ring that runs down while an icon shows, the icon, and the slash across a sliced fruit. */
export function Medallion({ view, slicer, radius }: MedallionProps) {
  const scale = radius / 56;
  const ring = radius + 8;
  const circumference = 2 * Math.PI * ring;
  const left = view.phase === "icon" && view.iconAge !== null ? 1 - view.iconAge / ICON_TICKS : 0;
  const sliced = view.phase === "sliced" && view.icon !== null;
  return (
    <g>
      <circle r={radius} fill="#23264a" stroke="#363a6b" stroke-width="4" />
      <circle
        r={ring}
        fill="none"
        stroke={view.phase === "icon" ? "var(--duo-butter, #ffd166)" : "#363a6b"}
        stroke-width="5"
        stroke-linecap="round"
        stroke-dasharray={
          view.phase === "icon" ? `${circumference * left} ${circumference}` : "4 10"
        }
        transform="rotate(-90)"
        opacity={view.phase === "icon" ? 0.9 : 0.5}
      />
      {view.icon !== null ? (
        <g transform={`scale(${scale})`} data-testid="fruit-icon-art">
          {sliced ? (
            <>
              <g transform="translate(-4 3)">
                <IconArt name={view.icon.name} />
              </g>
              <g transform="translate(4 -3)" opacity="0.85">
                <IconArt name={view.icon.name} />
              </g>
            </>
          ) : (
            <IconArt name={view.icon.name} />
          )}
        </g>
      ) : null}
      {sliced ? (
        <>
          <path
            d={`M ${-radius} ${-radius * 0.7} L ${radius} ${radius * 0.7}`}
            stroke="#fff"
            stroke-width="7"
            stroke-linecap="round"
          />
          <text
            y={-radius - 20}
            text-anchor="middle"
            font-size="26"
            font-weight="800"
            fill={slicer}
            class="fruit__plus"
          >
            +1
          </text>
        </>
      ) : null}
    </g>
  );
}
