import { KNIGHT, makePiece, WHITE } from "@web-games/chess-core";
import { PieceGlyph } from "../board/pieces/PieceGlyph";
import type { PieceSetPaint } from "../board/themes";
import { t } from "../strings";

const STUDIO_KNIGHT_PAINT = {
  id: "studio",
  white: {
    fill: "var(--wg-color-accent)",
    stroke: "var(--wg-color-background)",
    opacity: 1,
  },
  black: {
    fill: "var(--wg-color-accent)",
    stroke: "var(--wg-color-background)",
    opacity: 1,
  },
} satisfies PieceSetPaint;

export function StudioKnightArtwork({ className }: { readonly className: string }) {
  return (
    <svg
      class={className}
      data-studio-artwork="knight"
      viewBox="0 0 320 320"
      role="img"
      aria-label={t("studio.knightArt")}
      focusable="false"
    >
      <rect width="320" height="320" fill="var(--wg-color-surface)" />
      {Array.from({ length: 64 }, (_, index) => {
        const x = (index % 8) * 40;
        const y = Math.floor(index / 8) * 40;
        const dark = ((index % 8) + Math.floor(index / 8)) % 2 === 0;
        return (
          <rect
            key={index}
            x={x}
            y={y}
            width="40"
            height="40"
            fill={dark ? "var(--wg-color-background)" : "var(--wg-color-accent)"}
            opacity={dark ? 0.23 : 0.07}
          />
        );
      })}
      <g transform="translate(90 -5) scale(3.2)">
        <PieceGlyph
          piece={makePiece(WHITE, KNIGHT)}
          paint={STUDIO_KNIGHT_PAINT}
          x={0}
          y={0}
          thick
        />
      </g>
      <text
        x="16"
        y="299"
        fill="var(--wg-color-text-muted)"
        font-family="var(--wg-font-body)"
        font-size="10"
        letter-spacing="2"
      >
        N · 01
      </text>
    </svg>
  );
}
