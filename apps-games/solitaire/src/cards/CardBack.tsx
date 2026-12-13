import { useState } from "preact/hooks";
import { artUrl, backSlot } from "../art/slots";
import { CARD_H, CARD_W } from "./CardFace";

interface BackProps {
  readonly design: string;
}

/** Card back: generated art when the file exists, otherwise the code-drawn pattern. */
export function CardBackArt({ design }: BackProps) {
  const url = artUrl(backSlot(design));
  const [failed, setFailed] = useState(false);
  return (
    <>
      <svg
        class="card-svg"
        viewBox={`0 0 ${CARD_W} ${CARD_H}`}
        aria-hidden="true"
        focusable="false"
        data-back={design}
      >
        <rect class="card-back-edge" x="0.5" y="0.5" width="99" height="139" rx="7" />
        <rect
          x="5"
          y="5"
          width="90"
          height="130"
          rx="4"
          fill={`url(#bk-${design})`}
          class="card-back-fill"
        />
        <rect x="5" y="5" width="90" height="130" rx="4" class="card-back-frame" />
      </svg>
      {url !== undefined && !failed ? (
        <img
          class="card-back-img"
          src={url}
          alt=""
          draggable={false}
          data-art="loaded"
          onError={() => setFailed(true)}
        />
      ) : null}
    </>
  );
}
