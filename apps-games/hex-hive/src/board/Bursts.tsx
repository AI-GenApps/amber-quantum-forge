import { easings, type Motion } from "@web-games/kit";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { BurstView } from "../game/session";
import { PALETTE } from "../theme/palette";
import { cellBox, HEX_POINTS, TILE_HEIGHT_PCT, TILE_WIDTH_PCT } from "./geometry";
import { BURST_MS, SLIDE_MS } from "./timings";

const SPARKS = 6;

function Spark({ burst, index, motion }: { burst: BurstView; index: number; motion: Motion }) {
  const element = useRef<HTMLSpanElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once when the burst mounts
  useLayoutEffect(() => {
    const el = element.current;
    if (!el) return;
    const angle = (index / SPARKS) * Math.PI * 2 + (burst.big ? 0 : Math.PI / SPARKS);
    const reach = burst.big ? 360 : 230;
    void motion.tween(
      el,
      [
        { opacity: 1, transform: "translate(0%, 0%) scale(0.4)" },
        {
          opacity: 1,
          transform: `translate(${Math.cos(angle) * reach * 0.6}%, ${Math.sin(angle) * reach * 0.6 - 30}%) scale(1)`,
          offset: 0.6,
        },
        {
          opacity: 0,
          transform: `translate(${Math.cos(angle) * reach}%, ${Math.sin(angle) * reach + 40}%) scale(0.5)`,
        },
      ],
      { duration: BURST_MS, delay: SLIDE_MS, easing: easings.easeOut },
    );
  }, []);
  return (
    <span ref={element} class="hh-spark" style={{ opacity: 0 }}>
      <svg viewBox="-1 -1 2 2" aria-hidden="true" focusable="false">
        <polygon points={HEX_POINTS} fill={index % 2 === 0 ? PALETTE.amber : PALETTE.cream} />
      </svg>
    </span>
  );
}

/**
 * Honey drops: six small hexagons fly off a merge of a high tier; a new highest tile throws them
 * further. The board skips them entirely under reduced motion.
 */
export function Bursts({
  bursts,
  seq,
  motion,
}: {
  bursts: readonly BurstView[];
  seq: number;
  motion: Motion;
}) {
  if (motion.reduced) return null;
  return (
    <>
      {bursts.map((burst) => {
        const { left, top } = cellBox(burst.cell);
        return (
          <span
            key={`${seq}-${burst.cell}`}
            class="hh-burst"
            aria-hidden="true"
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: `${TILE_WIDTH_PCT}%`,
              height: `${TILE_HEIGHT_PCT}%`,
            }}
          >
            {Array.from({ length: SPARKS }, (_, index) => (
              <Spark key={index} burst={burst} index={index} motion={motion} />
            ))}
          </span>
        );
      })}
    </>
  );
}
