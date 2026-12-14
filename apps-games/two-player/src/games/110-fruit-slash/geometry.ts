import type { Size } from "@web-games/two-player-core";

export const HEAD = 44;
/** Height kept at the bottom for the blade. */
export const BLADE_ZONE = 110;

export interface SlashLayout {
  readonly width: number;
  readonly height: number;
  /** Medallion centre and radius, in the seat's frame. */
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  /** Top of the label under the medallion. */
  readonly labelTop: number;
}

/** The medallion is as large as the half allows (65 at most, so about 130 across), the blade sits under it. */
export const slashLayout = ({ width, height }: Size): SlashLayout => {
  const room = height - HEAD - BLADE_ZONE - 40;
  const radius = Math.max(42, Math.min(65, room / 2, width / 3));
  const cy = HEAD + 12 + radius;
  return { width, height, cx: width / 2, cy, radius, labelTop: cy + radius + 12 };
};
