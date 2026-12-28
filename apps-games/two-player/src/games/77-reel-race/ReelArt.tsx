import type { Fish, Jelly } from "@web-games/two-player-core/games/77-reel-race";
import { ANCHOR, toStage } from "./pond";

const FISH_TONES = ["#FFD166", "#2EC4B6"] as const;

/** A calm violet pond with soft lighter ripples that breathe slowly. */
export function Water({ seat, tick }: { seat: string; tick: number }) {
  const id = `rr-water-${seat}`;
  const pulse = (n: number) => 1 + 0.06 * Math.sin((tick + n * 40) / 50);
  const ripples = [
    { x: 70, y: 120, r: 38 },
    { x: 300, y: 230, r: 52 },
    { x: 150, y: 340, r: 44 },
    { x: 320, y: 410, r: 30 },
  ];
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#5A46B0" />
          <stop offset="1" stop-color="#352577" />
        </linearGradient>
      </defs>
      <rect x="-300" y="-300" width="990" height="1090" fill={`url(#${id})`} />
      {ripples.map((ripple, n) => (
        <g key={ripple.x} class="rr-ripple">
          <ellipse
            cx={ripple.x}
            cy={ripple.y}
            rx={ripple.r * pulse(n)}
            ry={ripple.r * 0.38 * pulse(n)}
          />
          <ellipse
            cx={ripple.x}
            cy={ripple.y}
            rx={ripple.r * 0.55 * pulse(n)}
            ry={ripple.r * 0.21 * pulse(n)}
          />
        </g>
      ))}
    </g>
  );
}

/** A plump rounded teardrop with a triangle tail; big fish carry a stripe. Faces right unless `dir` is -1. */
export function FishArt({
  r,
  tone,
  big,
  dir,
}: {
  r: number;
  tone: string;
  big: boolean;
  dir: number;
}) {
  return (
    <g class="rr-fish__art" transform={`scale(${dir} 1)`}>
      <path
        class="rr-fish__tail"
        fill={tone}
        d={`M${-r * 0.8} 0 L${-r * 1.65} ${-r * 0.65} L${-r * 1.65} ${r * 0.65} Z`}
      />
      <path
        class="rr-fish__body"
        fill={tone}
        d={`M${r * 1.1} 0 C${r * 1.1} ${-r * 0.95} ${-r * 0.4} ${-r * 0.95} ${-r * 0.95} 0 C${-r * 0.4} ${r * 0.95} ${r * 1.1} ${r * 0.95} ${r * 1.1} 0 Z`}
      />
      {big ? (
        <path
          class="rr-fish__stripe"
          d={`M${r * 0.1} ${-r * 0.82} Q${-r * 0.15} 0 ${r * 0.1} ${r * 0.82}`}
        />
      ) : null}
      <circle class="rr-fish__eye" cx={r * 0.6} cy={-r * 0.18} r={Math.max(2, r * 0.13)} />
    </g>
  );
}

export function SwimmingFish({ fish }: { fish: Fish }) {
  const at = toStage(fish.x, fish.y);
  const r = fish.big ? 26 : 16;
  return (
    <g
      data-testid="reel-fish"
      data-big={fish.big ? "true" : "false"}
      transform={`translate(${at.x} ${at.y})`}
    >
      <FishArt
        r={r}
        big={fish.big}
        dir={Math.sign(fish.vx) || 1}
        tone={fish.big ? "#2EC4B6" : (FISH_TONES[fish.id % 2] ?? "#FFD166")}
      />
    </g>
  );
}

/** A translucent pink dome with wavy arms; the arms sway with the clock unless motion is reduced. */
export function JellyArt({ jelly, tick, still }: { jelly: Jelly; tick: number; still: boolean }) {
  const at = toStage(jelly.x, jelly.y);
  const sway = (n: number) => (still ? 0 : 4 * Math.sin((tick + n * 17) / 9));
  return (
    <g data-testid="reel-jelly" transform={`translate(${at.x} ${at.y})`}>
      {[-15, -5, 5, 15].map((x, n) => (
        <path key={x} class="rr-jelly__arm" d={`M${x} 0 q${sway(n)} 9 0 17 t0 17`} />
      ))}
      <path class="rr-jelly__dome" d="M-24 2 A24 22 0 0 1 24 2 Q12 8 0 4 Q-12 8 -24 2 Z" />
      <circle class="rr-jelly__spot" cx="-8" cy="-9" r="3.5" />
      <circle class="rr-jelly__spot" cx="9" cy="-5" r="2.5" />
    </g>
  );
}

/** The rod mount at the seat's edge: a half disc in the seat colour. */
export function RodMount({ colour }: { colour: string }) {
  return (
    <g class="rr-mount">
      <path
        class="rr-boat"
        d={`M${ANCHOR.x - 78} ${ANCHOR.y + 38} h156 q-10 26 -36 26 h-84 q-26 0 -36 -26 Z`}
      />
      <ellipse class="rr-angler" cx={ANCHOR.x} cy={ANCHOR.y + 36} rx="30" ry="20" fill={colour} />
      <circle class="rr-angler__head" cx={ANCHOR.x} cy={ANCHOR.y + 18} r="16" />
      <path
        class="rr-angler"
        fill={colour}
        d={`M${ANCHOR.x - 22} ${ANCHOR.y + 14} q22 -30 44 0 Z`}
      />
      <circle class="rr-mount__hub" cx={ANCHOR.x} cy={ANCHOR.y} r="7" />
    </g>
  );
}

/** A round bobber in the seat colour with a small curved hook under it. */
export function Bobber({ x, y, colour }: { x: number; y: number; colour: string }) {
  return (
    <g data-testid="reel-bobber" transform={`translate(${x} ${y})`}>
      <path class="rr-hook" d="M0 8 v6 a5 5 0 0 1 -9 2" />
      <circle class="rr-bobber__bottom" r="9" />
      <path class="rr-bobber__top" fill={colour} d="M-9 0 A9 9 0 0 1 9 0 Z" />
      <circle class="rr-bobber__ring" r="9" />
    </g>
  );
}

/** Rings that spread where a fish was landed. */
export function SplashRings({ since }: { since: number }) {
  const t = Math.min(1, since / 30);
  return (
    <g class="rr-splash" data-testid="reel-splash" opacity={1 - t}>
      <ellipse cx={ANCHOR.x} cy={ANCHOR.y - 6} rx={22 + 50 * t} ry={8 + 18 * t} />
      <ellipse cx={ANCHOR.x} cy={ANCHOR.y - 6} rx={10 + 30 * t} ry={4 + 10 * t} />
    </g>
  );
}

/** A spark ring where a jellyfish zapped the line. */
export function ZapSpark({ left }: { left: number }) {
  return (
    <g class="rr-zap" data-testid="reel-zap" opacity={Math.min(1, 0.4 + left / 40)}>
      {[0, 1, 2, 3, 4, 5].map((n) => {
        const a = (n * Math.PI) / 3 + left / 8;
        return (
          <path
            key={n}
            d={`M${ANCHOR.x + Math.cos(a) * 20} ${ANCHOR.y - 6 + Math.sin(a) * 14} l${Math.cos(a + 0.8) * 12} ${Math.sin(a + 0.8) * 9}`}
          />
        );
      })}
    </g>
  );
}
