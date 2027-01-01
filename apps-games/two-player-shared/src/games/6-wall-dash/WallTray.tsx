import type { Seat } from "@web-games/two-player-core";
import { type Orient, WALLS_PER_SEAT } from "@web-games/two-player-core/games/6-wall-dash";
import { text } from "./messages";

export type Mode = "step" | "wall";

export interface WallTrayProps {
  seat: Seat;
  mode: Mode;
  orient: Orient;
  wallsLeft: number;
  enabled: boolean;
  top: number;
  left: number;
  width: number;
  onMode(mode: Mode): void;
  onOrient(orient: Orient): void;
}

const modes = () =>
  [
    { id: "step", label: text.step },
    { id: "wall", label: text.wall },
  ] as const;
const orients = () =>
  [
    { id: "flat", label: text.flat },
    { id: "upright", label: text.upright },
  ] as const;

interface SegProps<T extends string> {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  testId(id: T): string;
  disabled(id: T): boolean;
  glyph?: boolean;
  onPick(id: T): void;
}

/** A two-button switch; the pressed button is the current choice. */
function Seg<T extends string>({
  label,
  options,
  value,
  testId,
  disabled,
  glyph = false,
  onPick,
}: SegProps<T>) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a segmented control, not a form group
    <div class="wd-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          class="wd-seg__btn"
          aria-pressed={value === o.id}
          disabled={disabled(o.id)}
          data-testid={testId(o.id)}
          onClick={() => onPick(o.id)}
        >
          {glyph ? <span class={`wd-glyph wd-glyph--${o.id}`} aria-hidden="true" /> : null}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Under the board: the Step or Wall switch, the wall's direction, and the walls still in hand. */
export function WallTray({
  seat,
  mode,
  orient,
  wallsLeft,
  enabled,
  top,
  left,
  width,
  onMode,
  onOrient,
}: WallTrayProps) {
  return (
    <div class="wd-tray" style={{ top: `${top}px`, left: `${left}px`, width: `${width}px` }}>
      <Seg
        label={text.moveOrWall}
        options={modes()}
        value={mode}
        testId={(id) => `wd-mode-${seat}-${id}`}
        disabled={(id) => !enabled || (id === "wall" && wallsLeft === 0)}
        onPick={onMode}
      />
      {mode === "wall" ? (
        <Seg
          label={text.direction}
          options={orients()}
          value={orient}
          testId={(id) => `wd-orient-${seat}-${id}`}
          disabled={() => !enabled}
          glyph
          onPick={onOrient}
        />
      ) : null}
      <p class="wd-pips" data-testid={`wd-walls-${seat}`} data-left={wallsLeft}>
        <span class="wd-pips__label">{text.walls}</span>
        {Array.from({ length: WALLS_PER_SEAT }, (_, i) => (
          <span key={i} class={`wd-pip${i < wallsLeft ? " wd-pip--full" : ""}`} />
        ))}
      </p>
    </div>
  );
}
