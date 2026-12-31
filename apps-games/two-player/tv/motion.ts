type Pose = { x: number; y: number; transform: string };
const last = new WeakMap<SVGGraphicsElement, Pose>();
export function smooth(root: HTMLElement) {
  for (const el of root.querySelectorAll<SVGGraphicsElement>(
    "svg g[transform],svg circle[cx][cy],svg ellipse[cx][cy],svg rect[x][y]",
  )) {
    const group = el.tagName === "g";
    const matrix = group ? el.transform.baseVal.consolidate()?.matrix : null;
    const x = matrix?.e ?? Number(el.getAttribute("cx") ?? el.getAttribute("x"));
    const y = matrix?.f ?? Number(el.getAttribute("cy") ?? el.getAttribute("y"));
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const transform = matrix
      ? `matrix(${matrix.a},${matrix.b},${matrix.c},${matrix.d},${x},${y})`
      : "";
    const prev = last.get(el);
    last.set(el, { x, y, transform });
    if (!prev || (prev.x === x && prev.y === y && prev.transform === transform)) continue;
    const box = el.ownerSVGElement?.viewBox.baseVal;
    if (!box || Math.abs(x - prev.x) > box.width * 0.36 || Math.abs(y - prev.y) > box.height * 0.36)
      continue;
    if (group) el.animate([{ transform: prev.transform }, { transform }], 100);
    else if (el.tagName === "rect")
      el.animate(
        [
          { x: prev.x + "px", y: prev.y + "px" },
          { x: x + "px", y: y + "px" },
        ],
        100,
      );
    else
      el.animate(
        [
          { cx: prev.x + "px", cy: prev.y + "px" },
          { cx: x + "px", cy: y + "px" },
        ],
        100,
      );
  }
}
