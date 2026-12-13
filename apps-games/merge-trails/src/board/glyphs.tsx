/** Code-drawn key and lock (art slots in G5 may replace them with generated art). */
export function KeyGlyph() {
  return (
    <svg class="mt-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="8" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2.4" />
      <path
        d="M12.5 12h9M18 12v4M21 12v3"
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function LockGlyph() {
  return (
    <svg class="mt-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
      />
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" />
      <circle cx="12" cy="15.5" r="1.7" fill="#2A1F08" />
    </svg>
  );
}
