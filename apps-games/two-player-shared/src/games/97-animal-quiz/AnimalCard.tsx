import type { Seat } from "@web-games/two-player-core";
import { ROSTER } from "@web-games/two-player-core/games/97-animal-quiz";
import { fill } from "../../i18n";
import { AnimalArt, animalName, tileColor } from "./AnimalArt";
import { type AqLayout, CARDS, cardOrigin } from "./layout";
import { text } from "./messages";

export const titleCase = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

type CardMode = "pick" | "guess" | "browse";

export interface GridProps {
  layout: AqLayout;
  seat: Seat;
  /** `layout[position]` is the animal shown there. */
  order: readonly number[];
  mode: CardMode;
  /** Animals this seat has not ruled out; cards outside it are dimmed (browse and guess). */
  candidates: readonly number[] | null;
  /** The animal tapped but not yet confirmed. */
  choice: number | null;
  /** The seat's own secret animal, framed while it is shown. */
  secret: number | null;
  /** Keys for the keyboard and screen readers; touch goes through the seat zone. */
  keys: boolean;
  onCard(animal: number): void;
}

/** The 24 animal cards of one seat: habitat tile with the drawing, and the name below it. */
export function Grid({
  layout,
  seat,
  order,
  mode,
  candidates,
  choice,
  secret,
  keys,
  onCard,
}: GridProps) {
  const lit = candidates === null ? null : new Set(candidates);
  const artH = layout.cardH - 14;
  return (
    <div class="aq-grid" data-testid={`aq-grid-${seat}`} data-mode={mode}>
      <div
        class="aq-table"
        style={{
          left: `${layout.gridLeft - 4}px`,
          top: `${layout.gridTop - 4}px`,
          width: `${layout.gridW + 8}px`,
          height: `${layout.gridH + 8}px`,
        }}
      />
      {Array.from({ length: CARDS }, (_, position) => {
        const animal = order[position] ?? position;
        const name = ROSTER[animal]?.name ?? "";
        const at = cardOrigin(layout, position);
        const dim = mode !== "pick" && lit !== null && !lit.has(animal);
        const state = choice === animal ? "chosen" : dim ? "out" : "open";
        return (
          <div
            key={animal}
            class={`aq-card aq-card--${state}${secret === animal ? " aq-card--secret" : ""}`}
            data-testid={`aq-card-${seat}-${animal}`}
            data-animal={name}
            data-state={state}
            data-position={position}
            style={{
              left: `${at.x}px`,
              top: `${at.y}px`,
              width: `${layout.cardW}px`,
              height: `${layout.cardH}px`,
              background: tileColor(name),
            }}
          >
            <div class="aq-card__art">
              <AnimalArt name={name} height={artH} />
            </div>
            <p class="aq-card__name">{titleCase(animalName(name))}</p>
            {keys ? (
              <button
                type="button"
                class="aq__key"
                data-testid={`aq-key-${seat}-${animal}`}
                aria-label={fill(mode === "guess" ? text.guessCard : text.pickCard, {
                  animal: animalName(name),
                })}
                onClick={() => onCard(animal)}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
