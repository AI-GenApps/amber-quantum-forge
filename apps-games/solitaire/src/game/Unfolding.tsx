import { SUIT_SYMBOL_ID } from "../cards/glyphs";

interface UnfoldingProps {
  readonly reduced: boolean;
  readonly stars: number;
}

const SUITS = [3, 2, 1, 0] as const;
const PER_FAN = 13;

/**
 * "The Unfolding": each foundation fans open like a paper fan, the cards give up their faces to warm
 * embers that drift up and inward, and the embers gather into a brass medallion. Pure CSS motion.
 */
export function Unfolding({ reduced, stars }: UnfoldingProps) {
  return (
    <div
      class={`unfolding${reduced ? " unfolding--reduced" : ""}`}
      data-testid="unfolding"
      aria-hidden="true"
    >
      {reduced
        ? null
        : SUITS.map((suit, fan) => (
            <div key={suit} class="unfold-fan" style={{ "--fan": fan }}>
              {Array.from({ length: PER_FAN }, (_, i) => (
                <span key={i} class={`unfold-card sc-${suit}`} style={{ "--i": i, "--n": PER_FAN }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <use href={`#${SUIT_SYMBOL_ID(suit)}`} width="24" height="24" />
                  </svg>
                </span>
              ))}
            </div>
          ))}
      <div class="unfold-medallion">
        <span>{"★".repeat(Math.max(1, stars))}</span>
      </div>
    </div>
  );
}
