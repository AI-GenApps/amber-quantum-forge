export function Arena() {
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{ position: "absolute", pointerEvents: "none" }}
    >
      <defs>
        <radialGradient id="foam" cx=".35" cy=".2" r=".8">
          <stop stop-color="white" stop-opacity=".38" />
          <stop offset=".7" stop-color="white" stop-opacity=".06" />
          <stop offset="1" stop-color="#381d61" stop-opacity=".16" />
        </radialGradient>
        {["sky", "field", "rail"].map((role) => (
          <pattern
            key={role}
            id={"arena-" + role}
            width=".2"
            height=".2"
            viewBox="0 0 64 64"
            preserveAspectRatio="none"
          >
            <rect width="64" height="64" fill={`var(--${role})`} />
            <g fill="white" opacity=".17">
              <g class="halftone">
                <circle cx="12" cy="12" r="4" />
                <circle cx="44" cy="44" r="4" />
                <path d="M44 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" />
              </g>
              <path class="lanes" d="M0 64 40 0h9L9 64zm14 0L54 0h3L17 64Z" />
              <path
                class="weave"
                fill="none"
                stroke="white"
                d="M0 32 32 0 64 32 32 64Z M8 32 32 8 56 32 32 56Z"
              />
              <path class="pixels" d="M8 8h8v8H8zM40 36h8v8h8v8h-8v8h-8v-8h-8v-8h8Z" />
            </g>
            <circle class="foam" cx="32" cy="32" r="31" fill="url(#foam)" />
          </pattern>
        ))}
      </defs>
    </svg>
  );
}
