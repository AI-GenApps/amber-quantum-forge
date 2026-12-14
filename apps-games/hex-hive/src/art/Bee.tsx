import { useId } from "preact/hooks";
import type { Pose } from "../game/reaction";

export function Bee({ pose }: { pose: Pose }) {
  const id = useId();
  const happy = pose === "pleased" || pose === "crowned";
  const worried = pose === "concerned";
  const closed = happy || pose === "relieved";
  const ink = "#391e12";
  const honey = `url(#${id}-honey)`;
  return (
    <svg
      viewBox="0 0 128 116"
      class={`hh-bee hh-bee--${pose}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`${id}-honey`} cx=".4" cy=".27" r=".75">
          <stop stop-color="#fff5ab" />
          <stop offset=".54" stop-color="#ffd353" />
          <stop offset="1" stop-color="#ee8717" />
        </radialGradient>
      </defs>
      <g stroke={ink} stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        {[-1, 1].map((side) => (
          <g key={side} transform={`translate(64 0) scale(${side} 1)`}>
            <g class="hh-wing">
              <path d="M27 67C77 71 60 99 32 84L17 76" fill="#97d7e9" />
              <path d="M24 64C41 26 68 35 58 55Q53 67 22 73Z" fill="#dcf8ff" />
              <path d="M34 65L52 50" stroke="#90cdda" stroke-width="3" />
            </g>
            <path d="M13 38Q15 16 32 14" fill="none" />
            <circle cx="32" cy="14" r="5" fill="#ffb331" />
            <path d="M14 93L22 102" stroke-width="7" />
          </g>
        ))}
        <path d="M58 98L64 110L71 98" fill={ink} />
        <ellipse cx="64" cy="82" rx="25" ry="21" fill={honey} />
        <path d="M41 84Q64 95 87 84L85 93Q64 103 43 93Z" fill={ink} stroke="none" />
        <path d="M24 58C24 36 42 23 64 23S104 36 104 58Q104 84 64 84T24 58Z" fill={honey} />
        <path d="M38 40Q44 33 55 32" stroke="#fff9cd" stroke-width="5" />
        {[45, 83].map((x) => (
          <g key={x} transform={`translate(${x} 55)`}>
            <ellipse cy="10" rx="8" ry="4.5" fill="#fa8752" stroke="none" />
            {closed ? (
              <path d={happy ? "M-6 2Q0-8 6 2" : "M-6-1Q0 6 6-1"} fill="none" />
            ) : (
              <g>
                <ellipse rx="5" ry="7" stroke="none" fill={ink} />
                <circle cx="-1" cy="-2" r="2" fill="white" stroke="none" />
              </g>
            )}
            {worried && <path d={x === 45 ? "M-6-11L4-15" : "M-4-15L6-11"} />}
          </g>
        ))}
        {happy ? (
          <path d="M55 63Q64 66 73 63Q64 82 55 63Z" fill="#d45147" />
        ) : (
          <path d={worried ? "M60 68Q64 63 68 68" : "M57 64Q64 72 71 64"} fill="none" />
        )}
        {pose === "crowned" && (
          <g>
            <path d="M48 30L42 9L55 17L64 3L73 17L86 9L80 30Z" fill={honey} />
            <path d="M64 16L68 22L64 27L60 22Z" fill="#cc417c" stroke-width="1.5" />
          </g>
        )}
        {pose === "encouraging" ? (
          <g>
            <path d="M64 102L46 88C33 75 54 67 64 81C74 67 95 75 82 88Z" fill="#ff7566" />
            <path d="M42 84L49 90M86 84L79 90" stroke-width="8" />
          </g>
        ) : (
          <path d="M42 81L48 86M86 81L80 86" stroke-width="7" />
        )}
      </g>
    </svg>
  );
}
