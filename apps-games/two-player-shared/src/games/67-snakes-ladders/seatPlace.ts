/** Where a point of an SVG view box lands in the seat's own frame, in pixels. */
export interface ViewBox {
  readonly width: number;
  readonly height: number;
}

/**
 * The svg fills its parent and is drawn with "meet" scaling, centred in its box. `offset*` are
 * layout metrics, which ignore the half-turn the shell gives the top seat, so the result is in the
 * seat's upright frame. (SVG elements have no offsetLeft, so the walk starts at the parent.)
 */
export const placeInSeat = (
  svg: SVGSVGElement | null,
  box: ViewBox,
  point: { readonly x: number; readonly y: number },
  fallback: { readonly width: number; readonly height: number },
): { x: number; y: number } => {
  const width = svg?.clientWidth ?? 0;
  const height = svg?.clientHeight ?? 0;
  if (!svg || width === 0 || height === 0) {
    return { x: (point.x / box.width) * fallback.width, y: fallback.height * 0.35 };
  }
  const scale = Math.min(width / box.width, height / box.height);
  const left = (width - box.width * scale) / 2;
  const top = (height - box.height * scale) / 2;
  let x = left + point.x * scale;
  let y = top + point.y * scale;
  let node: HTMLElement | null = svg.parentElement;
  // Walk up to the seat face (the positioned frame) adding layout offsets.
  while (node && !node.classList.contains("duo-face")) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
};
