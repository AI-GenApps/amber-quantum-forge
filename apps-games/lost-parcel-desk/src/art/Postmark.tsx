export function Postmark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 42"
      width="100"
      height="42"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
    >
      {[10, 17, 24, 31].map((y) => (
        <path key={y} d={`M2 ${y}q10-7 19 0t19 0t19 0`} />
      ))}
      <circle cx="78" cy="21" r="19" />
      <circle cx="78" cy="21" r="15" />
      <path d="M68 15h20v12H68zM68 15l10 8 10-8" />
    </svg>
  );
}
