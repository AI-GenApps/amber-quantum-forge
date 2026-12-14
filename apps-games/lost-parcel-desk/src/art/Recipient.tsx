import { useState } from "preact/hooks";
import { STAMP_FALL_MS } from "../motion/timing";
import { useArtManifest, useReducedMotion } from "../state/app";
import { t } from "../strings";
import { PALETTE as ink } from "../theme/tokens";
import { hasArt } from "./manifest";
import { Sprite } from "./Sprite";
import { slotUrl } from "./slots";

type Smile = [x: number, y: number, width: number, depth: number, tilt: number];

const expressions: Readonly<Record<string, Smile>> = {
  "townsfolk-1": [102, 97, 13, 11, -4],
  "townsfolk-2": [100, 119, 16, 13, -3],
  "townsfolk-3": [100, 104, 13, 7, -7],
  "townsfolk-4": [101, 106, 14, 11, -4],
  "townsfolk-5": [100, 104, 12, 8, 3],
  "townsfolk-6": [100, 114, 9, 6, 0],
  "townsfolk-7": [101, 96, 13, 10, -5],
  "townsfolk-8": [101, 105, 13, 8, 0],
  "townsfolk-9": [100, 111, 14, 10, 4],
  "townsfolk-10": [100, 104, 8, 6, 0],
  "townsfolk-11": [102, 100, 13, 9, -3],
  "townsfolk-12": [100, 92, 12, 7, 1],
};

function Signaller() {
  return (
    <g stroke={ink.ink} stroke-width="3" stroke-linejoin="round" fill="#d79053">
      <path d="M75 143V96H125V143" />
      <path d="M60 77Q35 65 48 100L64 110M140 77Q162 67 152 98L137 110" />
      <path d="M55 60Q100 30 145 60L137 112Q100 165 63 112Z" />
      <path d="M55 91L47 56H151L143 97L135 75L130 63L72 65L62 75L61 94Z" fill={ink.ink} />
      <path d="M43 52Q13 23 98 18Q187 23 158 52L147 62H52Z" fill={ink.tealDeep} />
      <path d="M49 44H153V55H49Z" fill={ink.mustard} />
      <path d="M56 56Q100 43 146 56Q134 70 98 66Q66 66 56 56Z" fill={ink.ink} />
      <circle cx="100" cy="40" r="10" fill={ink.mustardLight} />
      <path
        d="M70 78Q83 69 92 77M108 76Q121 69 130 78M100 83L94 101H105M88 111Q100 116 112 111"
        fill="none"
        stroke-linecap="round"
      />
      <path
        d="M69 85Q80 77 91 85Q80 94 69 85M109 85Q120 77 131 85Q120 94 109 85"
        fill={ink.cream}
        stroke-width="2"
      />
      <circle cx="80" cy="85" r="3" fill={ink.ink} />
      <circle cx="120" cy="85" r="3" fill={ink.ink} />
      <path
        d="M46 97q-14-26 7-25q10 2 4 14l-5 5"
        fill="none"
        stroke-width="6"
        stroke={ink.mustardLight}
        stroke-linecap="round"
      />
      <path
        d="M16 250L22 176Q23 154 73 140L100 154L127 140Q177 154 178 176L184 250Z"
        fill={ink.tealDeep}
      />
      <path d="M72 134L100 153L127 134L142 149L100 220L60 148Z" fill={ink.cream} />
      <path d="M88 156L100 148L113 156L105 168L117 208L100 225L84 208L95 168Z" fill={ink.brick} />
      <path
        d="M73 135L100 220L128 135L153 148L133 167L149 175L99 238L51 175L66 167L48 148Z"
        fill={ink.teal}
      />
      <circle cx="99" cy="238" r="5" fill={ink.mustard} />
    </g>
  );
}

export function Recipient({ slot, name }: { slot: string; name: string }) {
  const manifest = useArtManifest();
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const smile = expressions[slot];
  const label = t("portraitOf", { name });
  const signaller = slot === "townsfolk-9";
  if (failed || !smile || (!signaller && !hasArt(slot, manifest))) {
    return <Sprite slot={slot} label={label} size={80} manifest={[]} />;
  }
  const [x, y, w, d, tilt] = smile;
  return (
    <span class="lp-portrait" role="img" aria-label={label} data-expression={slot}>
      {!signaller && <img alt="" src={slotUrl(slot)} onError={() => setFailed(true)} />}
      <svg viewBox="0 0 200 267" aria-hidden="true">
        {signaller && <Signaller />}
        <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
          <g class={reduced ? "" : "lp-smile"} style={{ animationDelay: `${STAMP_FALL_MS}ms` }}>
            <path
              d={`M-${w} -1 Q0 4 ${w} -1 Q1 ${d * 2} -${w} -1Z`}
              fill={ink.cream}
              stroke={ink.ink}
              stroke-width="2.5"
              stroke-linejoin="round"
            />
            <g stroke={ink.brick} stroke-width="2.8" stroke-linecap="round" opacity=".7">
              <path d="M-21 -12l-3 5m8-5-3 5M21-12l-3 5m8-5-3 5" />
            </g>
          </g>
        </g>
      </svg>
    </span>
  );
}
