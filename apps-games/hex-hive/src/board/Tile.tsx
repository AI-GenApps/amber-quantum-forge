import { easings, type Motion } from "@web-games/kit";
import { useLayoutEffect, useRef } from "preact/hooks";
import { resolveSlot, type SlotSource } from "../art/slots";
import { tileLabel } from "../game/labels";
import type { GhostView, TileView } from "../game/tiles";
import { PALETTE, type PaletteName, tileColors } from "../theme/palette";
import {
  cellBox,
  offsetBetween,
  scaledHexPoints,
  TILE_HEIGHT_PCT,
  TILE_WIDTH_PCT,
} from "./geometry";
import { POP_MS, SLIDE_MS, SPAWN_MS } from "./timings";

interface FaceProps {
  readonly tier: number;
  readonly palette: PaletteName;
  readonly files?: ReadonlyMap<string, string> | undefined;
}

/**
 * The hexagon of a tile: generated art when the slot has a file, else drawn here. The safe
 * (colour-blind or high contrast) palette always draws the tile so its luminance ramp shows.
 */
export function TileFace({ tier, palette, files }: FaceProps) {
  const colors = tileColors(tier, palette);
  const resolved = resolveSlot(`tile-${tier}`, files);
  const art: SlotSource = palette === "safe" ? { kind: "fallback" } : resolved;
  const digits = String(tier).length;
  return (
    <svg class="hh-tile-svg" viewBox="-1 -0.866 2 1.732" focusable="false" aria-hidden="true">
      {art.kind === "file" ? (
        <image href={art.url} x="-1" y="-0.866" width="2" height="1.732" />
      ) : (
        <>
          <polygon
            points={scaledHexPoints(0.95)}
            fill={colors.fill}
            stroke={colors.edge}
            stroke-width="0.07"
            stroke-linejoin="round"
          />
          <polygon
            points={scaledHexPoints(0.72)}
            fill="#FFFFFF"
            fill-opacity="0.16"
            stroke={colors.text}
            stroke-opacity={tier >= 10 ? 0.9 : 0.28}
            stroke-width={tier >= 10 ? 0.07 : 0.04}
          />
        </>
      )}
      <text
        x="0"
        y="0.04"
        text-anchor="middle"
        dominant-baseline="central"
        font-size={digits > 1 ? 0.62 : 0.78}
        font-weight="800"
        fill={art.kind === "file" ? PALETTE.cream : colors.text}
        stroke={art.kind === "file" ? PALETTE.brown : "none"}
        stroke-width="0.05"
        paint-order="stroke"
        font-family="var(--wg-font-display)"
      >
        {tier}
      </text>
    </svg>
  );
}

const place = (cell: number): Record<string, string> => {
  const { left, top } = cellBox(cell);
  return {
    left: `${left}%`,
    top: `${top}%`,
    width: `${TILE_WIDTH_PCT}%`,
    height: `${TILE_HEIGHT_PCT}%`,
  };
};

export interface TileProps extends Omit<FaceProps, "tier"> {
  readonly tile: TileView;
  readonly seq: number;
  readonly motion: Motion;
}

export function Tile({ tile, seq, motion, palette, files }: TileProps) {
  const element = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the animation belongs to one move (seq)
  useLayoutEffect(() => {
    const el = element.current;
    if (!el) return;
    if (tile.fresh === "spawn") {
      void motion.tween(
        el,
        [
          { opacity: 0, transform: "scale(0.3)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: SPAWN_MS, delay: SLIDE_MS, easing: easings.overshoot },
      );
    } else if (tile.fresh === "merge") {
      void motion.tween(
        el,
        [
          { opacity: 0, transform: "scale(0.7)" },
          { opacity: 1, transform: "scale(1.2)", offset: 0.55 },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: POP_MS, delay: SLIDE_MS * 0.85, easing: easings.easeOut },
      );
    } else if (tile.from !== null) {
      void motion.tween(
        el,
        [{ transform: offsetBetween(tile.from, tile.cell) }, { transform: "translate(0%, 0%)" }],
        { duration: SLIDE_MS, easing: easings.easeOut },
      );
    }
  }, [seq, tile.id]);
  return (
    <div
      ref={element}
      class="hh-tile"
      data-tier={tile.tier}
      data-cell={tile.cell}
      role="img"
      aria-label={tileLabel(tile.tier, tile.cell)}
      style={place(tile.cell)}
    >
      <TileFace tier={tile.tier} palette={palette} files={files} />
    </div>
  );
}

export interface GhostProps extends Omit<FaceProps, "tier"> {
  readonly ghost: GhostView;
  readonly seq: number;
  readonly motion: Motion;
}

/** A tile swallowed by a merge: slides onto the merge cell and fades; hidden from assistive tech. */
export function Ghost({ ghost, seq, motion, palette, files }: GhostProps) {
  const element = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: one animation per move
  useLayoutEffect(() => {
    const el = element.current;
    if (!el) return;
    const there = offsetBetween(ghost.to, ghost.from);
    void motion.tween(
      el,
      [
        { transform: "translate(0%, 0%)", opacity: 1 },
        { transform: there, opacity: 1, offset: 0.7 },
        { transform: there, opacity: 0 },
      ],
      { duration: SLIDE_MS + 70, easing: easings.easeOut },
    );
  }, [seq, ghost.id]);
  return (
    <div
      ref={element}
      class="hh-tile hh-ghost"
      data-tier={ghost.tier}
      aria-hidden="true"
      style={place(ghost.from)}
    >
      <TileFace tier={ghost.tier} palette={palette} files={files} />
    </div>
  );
}
