// biome-ignore-all lint/a11y/noAriaHiddenOnFocusable: decorative svg groups
import { SQUARE_UNITS } from "./layout";
import type { BoardPalette, MarkPaint } from "./themes";

interface MarkProps {
  readonly paint: MarkPaint;
  readonly thick: boolean;
}

const unit = (thick: boolean): number => (thick ? 1.6 : 1);

export function LegalDot({ paint, thick }: MarkProps) {
  const k = unit(thick);
  if (paint.ring) {
    return (
      <g class="ch-mark ch-mark--dot ch-mark--ring" data-legal-dot="move">
        <circle cx={50} cy={50} r={16 * k} fill="none" stroke={paint.halo} stroke-width={10 * k} />
        <circle cx={50} cy={50} r={16 * k} fill="none" stroke={paint.core} stroke-width={5.5 * k} />
      </g>
    );
  }
  return (
    <circle
      class="ch-mark ch-mark--dot"
      data-legal-dot="move"
      cx={50}
      cy={50}
      r={13 * k}
      fill={paint.core}
      stroke={paint.halo}
      stroke-width={4 * k}
    />
  );
}

export function CaptureRing({ paint, thick }: MarkProps) {
  const k = unit(thick);
  return (
    <g class="ch-mark ch-mark--capture" data-legal-dot="capture">
      <circle cx={50} cy={50} r={42} fill="none" stroke={paint.halo} stroke-width={11 * k} />
      <circle cx={50} cy={50} r={42} fill="none" stroke={paint.core} stroke-width={5 * k} />
    </g>
  );
}

export function CheckRing({ paint, thick }: MarkProps) {
  const k = unit(thick);
  return (
    <g class="ch-mark ch-mark--check" data-check="true">
      <circle cx={50} cy={50} r={44} fill="none" stroke={paint.halo} stroke-width={12 * k} />
      <circle cx={50} cy={50} r={44} fill="none" stroke={paint.core} stroke-width={7 * k} />
    </g>
  );
}

const CORNERS = ["M4 24V4H24", "M76 4H96V24", "M96 76V96H76", "M24 96H4V76"] as const;

export function LastMoveMark({
  paint,
  thick,
  plain = false,
}: MarkProps & { readonly plain?: boolean }) {
  const k = unit(thick);
  if (plain) return <g class="ch-mark ch-mark--last" data-last-move="true" />;
  return (
    <g class="ch-mark ch-mark--last" data-last-move="true">
      <rect width={SQUARE_UNITS} height={SQUARE_UNITS} fill={paint.halo} opacity={0.28} />
      {CORNERS.map((d) => (
        <g key={d}>
          <path
            d={d}
            fill="none"
            stroke={paint.halo}
            stroke-width={9 * k}
            stroke-linecap="square"
          />
          <path
            d={d}
            fill="none"
            stroke={paint.core}
            stroke-width={4.5 * k}
            stroke-linecap="square"
          />
        </g>
      ))}
    </g>
  );
}

export function SelectMark({ paint, thick }: MarkProps) {
  const k = unit(thick);
  return (
    <g class="ch-mark ch-mark--select" data-selected="true">
      <rect
        x={5}
        y={5}
        width={90}
        height={90}
        fill="none"
        stroke={paint.halo}
        stroke-width={10 * k}
      />
      <rect
        x={5}
        y={5}
        width={90}
        height={90}
        fill="none"
        stroke={paint.core}
        stroke-width={5 * k}
      />
    </g>
  );
}

export function FocusRing({ thick }: { readonly thick: boolean }) {
  return (
    <rect
      class="ch-mark ch-focus-ring"
      data-focus-ring="true"
      x={3}
      y={3}
      width={94}
      height={94}
      fill="none"
      stroke="var(--wg-color-focus)"
      stroke-width={thick ? 8 : 5}
      stroke-dasharray="14 8"
    />
  );
}

export function HintSquare({ paint, thick }: MarkProps) {
  const k = unit(thick);
  return (
    <g class="ch-mark ch-mark--hint" data-hint-square="true">
      <rect
        x={8}
        y={8}
        width={84}
        height={84}
        rx={14}
        fill="none"
        stroke={paint.halo}
        stroke-width={11 * k}
        stroke-dasharray="18 9"
      />
      <rect
        x={8}
        y={8}
        width={84}
        height={84}
        rx={14}
        fill="none"
        stroke={paint.core}
        stroke-width={5 * k}
        stroke-dasharray="18 9"
      />
    </g>
  );
}

export interface ArrowProps extends MarkProps {
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
}

export function HintArrow({ from, to, paint, thick }: ArrowProps) {
  const k = unit(thick);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const head = 30 * k;
  const tipX = to.x - ux * 12;
  const tipY = to.y - uy * 12;
  const baseX = tipX - ux * head;
  const baseY = tipY - uy * head;
  const wing = 16 * k;
  const points = `${tipX},${tipY} ${baseX - uy * wing},${baseY + ux * wing} ${baseX + uy * wing},${baseY - ux * wing}`;
  const startX = from.x + ux * 20;
  const startY = from.y + uy * 20;
  return (
    <g class="ch-mark ch-mark--arrow" data-hint-arrow="true">
      <line
        x1={startX}
        y1={startY}
        x2={baseX}
        y2={baseY}
        stroke={paint.halo}
        stroke-width={20 * k}
        stroke-linecap="round"
      />
      <polygon
        points={points}
        fill={paint.halo}
        stroke={paint.halo}
        stroke-width={8 * k}
        stroke-linejoin="round"
      />
      <line
        x1={startX}
        y1={startY}
        x2={baseX}
        y2={baseY}
        stroke={paint.core}
        stroke-width={10 * k}
        stroke-linecap="round"
      />
      <polygon points={points} fill={paint.core} />
    </g>
  );
}

export interface CoordinateProps {
  readonly palette: BoardPalette;
  readonly light: boolean;
  readonly file: string | null;
  readonly rank: string | null;
}

export function Coordinates({ palette, light, file, rank }: CoordinateProps) {
  const fill = light ? palette.coordOnLight : palette.coordOnDark;
  return (
    <g class="ch-coords" fill={fill} aria-hidden="true">
      {rank === null ? null : (
        <text class="ch-coord" data-coord="rank" x={6} y={22} font-size={20}>
          {rank}
        </text>
      )}
      {file === null ? null : (
        <text class="ch-coord" data-coord="file" x={94} y={94} font-size={20} text-anchor="end">
          {file}
        </text>
      )}
    </g>
  );
}
