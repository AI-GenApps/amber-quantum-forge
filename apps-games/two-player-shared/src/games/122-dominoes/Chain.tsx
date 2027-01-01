import type { End, Link } from "@web-games/two-player-core/games/122-dominoes";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { chainLayout, fit } from "./layout";
import { text } from "./messages";
import { TileFace } from "./Tile";

/** How far from the middle of a lit end a tap still counts, in pixels. */
const REACH = 32;

export function Chain({
  chain,
  opening,
  last,
  aim,
  onEnd,
}: {
  chain: readonly Link[];
  opening: number;
  /** The tile just laid, which drops in. */
  last: number | null;
  /** The ends the selected tile can go to. */
  aim: readonly End[];
  /** A tap on or near a lit end. */
  onEnd: (end: End) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 336, height: 240 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth && el.clientHeight)
        setSize({ width: el.clientWidth - 16, height: el.clientHeight - 16 });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const placed = chainLayout(chain, opening);
  const view = fit(placed, size.width, size.height);
  const u = view.unit;
  const left = placed[0]?.halves[0],
    right = placed.at(-1)?.halves[1];
  // The nearest lit end wins, as the two can be closer together than a finger is wide.
  const tap = (event: MouseEvent) => {
    let reach = REACH;
    let found: End | undefined;
    for (const el of box.current?.querySelectorAll<SVGElement>(".dom-end--aim") ?? []) {
      const r = el.getBoundingClientRect();
      const far = Math.hypot(
        event.clientX - r.left - r.width / 2,
        event.clientY - r.top - r.height / 2,
      );
      if (far <= reach) {
        reach = far;
        found = el.dataset.end as End;
      }
    }
    if (found) onEnd(found);
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the buttons under the table do the same.
    <div ref={box} class="dom-felt" onClick={tap}>
      {left && right ? (
        <svg
          class="dom-chain"
          data-testid="dom-chain"
          role="img"
          aria-label={fill(text.chain, { n: chain.length, a: left.value, b: right.value })}
          width={view.width * u}
          height={view.height * u}
          viewBox={`${view.x * u} ${view.y * u} ${view.width * u} ${view.height * u}`}
        >
          {placed.map(({ tile, halves: [a, b] }) => (
            <g key={tile} class={tile === last ? "dom-link dom-link--new" : "dom-link"}>
              <TileFace
                a={{ n: a.value, x: a.x * u, y: a.y * u }}
                b={{ n: b.value, x: b.x * u, y: b.y * u }}
                size={u}
              />
            </g>
          ))}
          {(
            [
              ["left", left],
              ["right", right],
            ] as const
          ).map(([end, half]) => (
            <rect
              key={end}
              class={aim.includes(end) ? "dom-end dom-end--aim" : "dom-end"}
              data-end={end}
              x={half.x * u - 1}
              y={half.y * u - 1}
              width={u + 2}
              height={u + 2}
              rx={u * 0.25}
            />
          ))}
        </svg>
      ) : (
        <div class="dom-slot" data-testid="dom-chain" role="img" aria-label={text.empty} />
      )}
    </div>
  );
}
