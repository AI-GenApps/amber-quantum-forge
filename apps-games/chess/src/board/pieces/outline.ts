export type Segment =
  | readonly ["L", number, number]
  | readonly ["C", number, number, number, number, number, number];

export interface HalfOutline {
  readonly start: readonly [number, number];
  readonly segments: readonly Segment[];
}

const CENTRE = 50;

const mirrorX = (x: number): number => 2 * CENTRE - x;

const fmt = (value: number): string => String(Math.round(value * 100) / 100);

const point = (x: number, y: number): string => `${fmt(x)} ${fmt(y)}`;

const endOf = (segment: Segment): readonly [number, number] =>
  segment[0] === "L" ? [segment[1], segment[2]] : [segment[5], segment[6]];

export const closedOutline = (half: HalfOutline): string => {
  const parts: string[] = [`M${point(...half.start)}`];
  const points: Array<readonly [number, number]> = [half.start];
  for (const segment of half.segments) {
    points.push(endOf(segment));
    if (segment[0] === "L") parts.push(`L${point(segment[1], segment[2])}`);
    else {
      parts.push(
        `C${point(segment[1], segment[2])} ${point(segment[3], segment[4])} ${point(segment[5], segment[6])}`,
      );
    }
  }
  for (let index = half.segments.length - 1; index >= 0; index -= 1) {
    const segment = half.segments[index] as Segment;
    const target = points[index] as readonly [number, number];
    if (segment[0] === "L") {
      if (index > 0 || target[0] !== CENTRE) parts.push(`L${point(mirrorX(target[0]), target[1])}`);
    } else {
      parts.push(
        `C${point(mirrorX(segment[3]), segment[4])} ${point(mirrorX(segment[1]), segment[2])} ${point(mirrorX(target[0]), target[1])}`,
      );
    }
  }
  parts.push("Z");
  return parts.join("");
};

export const circlePath = (cx: number, cy: number, r: number): string =>
  `M${fmt(cx - r)} ${fmt(cy)}a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(2 * r)} 0a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(-2 * r)} 0Z`;
