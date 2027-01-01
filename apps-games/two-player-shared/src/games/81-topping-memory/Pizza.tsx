import { fill } from "../../i18n";
import { text } from "./messages";
import { ToppingShape, toppingName } from "./Toppings";

/** Where the four spots sit on a 200 by 200 pizza: 1 at the top, then clockwise. */
export const SPOTS: readonly (readonly [number, number])[] = [
  [100, 46],
  [154, 100],
  [100, 154],
  [46, 100],
];
const GLYPH = 46;

export interface PizzaProps {
  /** Toppings on spots 1.. in order. */
  toppings: readonly number[];
  /** How many spots the round uses (3 or 4); the others stay greyed. */
  k: number;
  /** Draw a dome over each placed topping instead of the topping (the bot's pizza while it builds). */
  covered: boolean;
  mark: "right" | "wrong" | null;
  size: number;
  animate: boolean;
  testId: string;
}

/** A round pizza: butter crust, coral sauce, pale cheese and four soft spots. */
export function Pizza({ toppings, k, covered, mark, size, animate, testId }: PizzaProps) {
  return (
    <svg
      class={`tm-pizza${mark ? ` tm-pizza--${mark}` : ""}`}
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={fill(text.pizza, { placed: toppings.length, total: k })}
      data-testid={testId}
      data-count={toppings.length}
    >
      <circle cx="100" cy="100" r="96" class="tm-pizza__crust" />
      <circle cx="100" cy="100" r="82" class="tm-pizza__sauce" />
      <circle cx="100" cy="100" r="72" class="tm-pizza__cheese" />
      {SPOTS.map(([x, y], spot) => {
        const topping = toppings[spot];
        const unused = spot >= k;
        return (
          <g key={`${spot}-${topping ?? "empty"}`}>
            <circle
              cx={x}
              cy={y}
              r="25"
              class={`tm-spot${unused ? " tm-spot--unused" : ""}`}
              data-spot={spot + 1}
            />
            {topping === undefined ? null : (
              <g
                data-testid={`${testId}-spot-${spot + 1}`}
                data-topping={covered ? "hidden" : toppingName(topping)}
                transform={`translate(${x - GLYPH / 2} ${y - GLYPH / 2})`}
              >
                {/* The drop animation sets a CSS transform, so it sits on its own group. */}
                <g class={`tm-placed${animate ? " tm-placed--drop" : ""}`}>
                  {covered ? (
                    <circle cx={GLYPH / 2} cy={GLYPH / 2} r="20" class="tm-dome" />
                  ) : (
                    <g transform={`scale(${GLYPH / 40})`}>
                      <ToppingShape topping={topping} />
                    </g>
                  )}
                </g>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
