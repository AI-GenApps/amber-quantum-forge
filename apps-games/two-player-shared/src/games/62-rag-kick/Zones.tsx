import { text } from "./messages";
/** The two faint tap zones: above the line hops forward (toward the rival), below it hops back. */
export function Zones({ height }: { height: number }) {
  const half = height / 2;
  return (
    <div class="rag__zones" aria-hidden="true" data-testid="rag-zones">
      <div class="rag-zone rag-zone--fwd" style={{ height: `${half}px` }}>
        <svg viewBox="0 0 24 24" class="rag-zone__arrow">
          <title>{text.arrow}</title>
          <path d="M 4 16 L 12 7 L 20 16" />
        </svg>
        <span>{text.forward}</span>
      </div>
      <div class="rag-zone rag-zone--back" style={{ height: `${half}px` }}>
        <span>{text.back}</span>
        <svg viewBox="0 0 24 24" class="rag-zone__arrow">
          <title>{text.arrow}</title>
          <path d="M 4 8 L 12 17 L 20 8" />
        </svg>
      </div>
    </div>
  );
}
