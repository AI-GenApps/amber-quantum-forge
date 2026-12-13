import { Glyph } from "../art/glyphs";

const TileSwatch = ({ tier }: { readonly tier: number }) => (
  <span
    class="tt-swatch"
    style={{ "--tt-bg": `var(--tt-tile-${tier})`, color: `var(--tt-ink-${tier})` }}
  >
    <Glyph tier={tier} />
  </span>
);

/** Two equal finds become the next one up the ladder. */
export function MergeDiagram() {
  return (
    <div class="tt-diagram" role="img" aria-label="Two pebbles merge into twin pebbles">
      <TileSwatch tier={1} />
      <span class="tt-op" aria-hidden="true">
        +
      </span>
      <TileSwatch tier={1} />
      <span class="tt-op" aria-hidden="true">
        =
      </span>
      <TileSwatch tier={2} />
    </div>
  );
}

const MINI: ReadonlyArray<number> = [0, 2, 0, 0, 1, 1, 0, 3, 0, 0, 0, 0, 4, 0, 5, 0];

/** A small board with the bottom row under water. */
export function TideDiagram() {
  return (
    <div
      class="tt-diagram"
      role="img"
      aria-label="A board whose bottom row is under water and frozen"
    >
      <div class="tt-mini">
        {MINI.map((tier, cell) => (
          <span key={cell} class={`tt-mini-cell${cell >= 12 ? " tt-mini-cell--wet" : ""}`}>
            {tier > 0 ? <TileSwatch tier={tier} /> : null}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The whole ladder, fifteen finds. */
export function Ladder({
  names,
  values,
}: {
  readonly names: readonly string[];
  readonly values: readonly number[];
}) {
  return (
    <ol class="tt-ladder">
      {names.map((name, index) => (
        <li key={name} class="tt-ladder-item">
          <TileSwatch tier={index + 1} />
          <span class="tt-ladder-name">{name}</span>
          <span class="tt-muted">{values[index]}</span>
        </li>
      ))}
    </ol>
  );
}

export { TileSwatch };
