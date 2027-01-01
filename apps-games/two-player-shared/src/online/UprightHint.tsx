import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { onlineText } from "./messages/online";
import { uprightHint } from "./shape";
import type { StageGame } from "./stage";

const landscapePhone =
  "(pointer: coarse) and (orientation: landscape) and (max-height: 500px) and (max-width: 1000px) and (min-aspect-ratio: 3/2)";

export function UprightHint({ game, playing }: { game: StageGame; playing: boolean }) {
  const side = uprightHint(game);
  const [phone, setPhone] = useState(false);
  const announced = useRef(false);
  const [notice, setNotice] = useState("");
  useLayoutEffect(() => {
    if (!side) return;
    const query = window.matchMedia(landscapePhone);
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [side]);
  const visible = playing && phone && !!side;
  useEffect(() => {
    if (!visible) setNotice("");
    else if (!announced.current) {
      announced.current = true;
      setNotice(onlineText.uprightPhone);
    }
  }, [visible]);
  if (!side) return null;
  return (
    <>
      <span role="status" class="sr-only">
        {notice}
      </span>
      {visible && (
        <span class="upright-hint" data-side={side} aria-hidden="true">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="10" y="2" width="12" height="20" rx="3" />
            <path d="M15 19h2M3 16v-4a6 6 0 0 1 4-6M3 5l4 1-1 4" />
          </svg>
          {onlineText.uprightPhone}
        </span>
      )}
    </>
  );
}
