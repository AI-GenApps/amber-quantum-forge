import {
  CART_RADIUS,
  type CartView,
  type Deck,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "@web-games/two-player-core/games/104-bumper-arena";
import { buoysOf, degrees, RIPPLES, seamsOf } from "./field";

/** The lagoon: bright aqua with a lighter glow under the deck and slow ripples. */
export function Water({ seat }: { seat: string }) {
  return (
    <g data-testid={`bumper-water-${seat}`}>
      <defs>
        <radialGradient id={`bumper-glow-${seat}`} cx="50%" cy="50%" r="60%">
          <stop offset="0%" stop-color="#5fe0ee" />
          <stop offset="100%" stop-color="#1fa6cf" />
        </radialGradient>
      </defs>
      <rect
        x="-40"
        y="-40"
        width={WORLD_WIDTH + 80}
        height={WORLD_HEIGHT + 80}
        fill={`url(#bumper-glow-${seat})`}
      />
      {RIPPLES.map((ripple, i) => (
        <path
          key={i}
          class="bumper-ripple"
          style={{ animationDelay: `${ripple.delay.toFixed(2)}s` }}
          d={`M${ripple.x.toFixed(1)} ${ripple.y.toFixed(1)}q${(ripple.size / 4).toFixed(1)} -1.6 ${(ripple.size / 2).toFixed(1)} 0t${(ripple.size / 2).toFixed(1)} 0`}
        />
      ))}
    </g>
  );
}

/** The wooden deck of planks with a rope rim and buoys, at the size the squeeze has left it. */
export function DeckArt({ deck, seat }: { deck: Deck; seat: string }) {
  const clip = `bumper-clip-${seat}`;
  const left = deck.x - deck.hx;
  const top = deck.y - deck.hy;
  return (
    <g
      data-testid={`bumper-deck-${seat}`}
      data-hx={deck.hx.toFixed(1)}
      data-hy={deck.hy.toFixed(1)}
    >
      <defs>
        <clipPath id={clip}>
          <rect x={left} y={top} width={deck.hx * 2} height={deck.hy * 2} rx={deck.corner} />
        </clipPath>
      </defs>
      <rect
        class="bumper-foam"
        x={left - 2.6}
        y={top - 2.6}
        width={deck.hx * 2 + 5.2}
        height={deck.hy * 2 + 5.2}
        rx={deck.corner + 2.6}
      />
      <rect
        class="bumper-deck-side"
        x={left}
        y={top + 1.6}
        width={deck.hx * 2}
        height={deck.hy * 2}
        rx={deck.corner}
      />
      <rect
        class="bumper-deck"
        x={left}
        y={top}
        width={deck.hx * 2}
        height={deck.hy * 2}
        rx={deck.corner}
      />
      <g clip-path={`url(#${clip})`}>
        {seamsOf(deck).map((y, i) => (
          <g key={i}>
            <line class="bumper-seam" x1={left} y1={y} x2={left + deck.hx * 2} y2={y} />
            <line
              class="bumper-seam bumper-seam--end"
              x1={left + ((i * 23) % (deck.hx * 2))}
              y1={y - 8}
              x2={left + ((i * 23) % (deck.hx * 2))}
              y2={y}
            />
          </g>
        ))}
        <line
          class="bumper-centre"
          x1={deck.x}
          y1={top + 4}
          x2={deck.x}
          y2={top + deck.hy * 2 - 4}
        />
      </g>
      <rect
        class="bumper-rope"
        x={left - 1.2}
        y={top - 1.2}
        width={deck.hx * 2 + 2.4}
        height={deck.hy * 2 + 2.4}
        rx={deck.corner + 1.2}
      />
      {buoysOf(deck).map((buoy, i) => (
        <g key={i} transform={`translate(${buoy.x.toFixed(2)} ${buoy.y.toFixed(2)})`}>
          <circle class="bumper-buoy" r="2.1" />
          <rect class="bumper-buoy__band" x="-2.1" y="-0.5" width="4.2" height="1" />
        </g>
      ))}
    </g>
  );
}

export interface CartProps {
  readonly cart: CartView;
  readonly colour: string;
  readonly heading: number;
  readonly testId: string;
  readonly motion: boolean;
  /** Drawn with a pulsing warning ring: this cart is close to the edge. */
  readonly danger: boolean;
}

/** A round bumper cart: a thick fender ring, a rounded body and a small canopy toward its heading. */
export function Cart({ cart, colour, heading, testId, motion, danger }: CartProps) {
  const speed = Math.hypot(cart.vx, cart.vy);
  const streak = motion && speed > 28 && !cart.fallen;
  const ux = speed > 0 ? cart.vx / speed : 0;
  const uy = speed > 0 ? cart.vy / speed : 0;
  return (
    <g
      class="bumper-cart"
      data-testid={testId}
      data-x={cart.x.toFixed(2)}
      data-y={cart.y.toFixed(2)}
      data-fallen={cart.fallen ? "true" : "false"}
      data-stun={cart.stun > 0 ? "true" : "false"}
      transform={`translate(${cart.x.toFixed(2)} ${cart.y.toFixed(2)})`}
    >
      {cart.fallen ? (
        <g class="bumper-splash" data-testid={`${testId}-splash`}>
          <circle class="bumper-splash__ring" r="6" />
          <circle class="bumper-splash__ring bumper-splash__ring--late" r="6" />
        </g>
      ) : null}
      <g
        class={cart.fallen ? "bumper-cart__inner bumper-cart__inner--fallen" : "bumper-cart__inner"}
      >
        {streak ? (
          <g class="bumper-streaks">
            <line x1={-ux * 7} y1={-uy * 7} x2={-ux * 13} y2={-uy * 13} />
            <line
              x1={-ux * 7 - uy * 3}
              y1={-uy * 7 + ux * 3}
              x2={-ux * 11 - uy * 3}
              y2={-uy * 11 + ux * 3}
            />
            <line
              x1={-ux * 7 + uy * 3}
              y1={-uy * 7 - ux * 3}
              x2={-ux * 11 + uy * 3}
              y2={-uy * 11 - ux * 3}
            />
          </g>
        ) : null}
        <ellipse
          class="bumper-cart__shadow"
          cx="0.8"
          cy="1.6"
          rx={CART_RADIUS}
          ry={CART_RADIUS * 0.9}
        />
        {danger ? <circle class="bumper-cart__danger" r={CART_RADIUS + 2.2} /> : null}
        <circle class="bumper-cart__fender" r={CART_RADIUS} />
        <circle class="bumper-cart__body" r={CART_RADIUS - 1.5} fill={colour} />
        <circle class="bumper-cart__rim" r={CART_RADIUS - 1.5} />
        <g transform={`rotate(${degrees(heading).toFixed(1)})`}>
          <ellipse class="bumper-cart__canopy" cx="0.9" cy="0" rx="2.5" ry="1.9" />
          <circle class="bumper-cart__lamp" cx="3.6" cy="-1.5" r="0.55" />
          <circle class="bumper-cart__lamp" cx="3.6" cy="1.5" r="0.55" />
        </g>
        {cart.stun > 0 ? (
          <g class={motion ? "bumper-dizzy bumper-dizzy--spin" : "bumper-dizzy"}>
            <circle cx="-4" cy="-6.6" r="0.9" />
            <circle cx="0" cy="-7.4" r="0.9" />
            <circle cx="4" cy="-6.6" r="0.9" />
          </g>
        ) : null}
      </g>
    </g>
  );
}
