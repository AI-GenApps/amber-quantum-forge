import type { MatchMode, Seat } from "@web-games/two-player-core";
import type { Exchange } from "@web-games/two-player-core/games/2-mystery-faces";
import { QUESTION_LABELS, ROSTER } from "@web-games/two-player-core/games/97-animal-quiz";
import { otherSeat, sidePossessive } from "../../shell/seats";
import { AnimalArt, tileColor } from "./AnimalArt";
import { titleCase } from "./AnimalCard";
import { type AqLayout, CARDS } from "./layout";

const nameOf = (animal: number): string => ROSTER[animal]?.name ?? "";

/** The half that must show nothing while the rival plays. No grid, no secret, no answer. */
export function Cover({ seat, who }: { seat: Seat; who: string }) {
  return (
    <div class="aq-cover" data-testid={`aq-cover-${seat}`}>
      <p class="aq-cover__big">Look away</p>
      <p class="aq-cover__small">{who} is playing</p>
    </div>
  );
}

/** The bot's half: how it is doing, never its animal and never what it still thinks possible. */
export function BotPanel({
  seat,
  say,
  asked,
}: {
  seat: Seat;
  say: string;
  /** What the bot asked about the player's animal, in order. */
  asked: readonly Exchange[];
}) {
  const last = asked[asked.length - 1];
  return (
    <div class="aq-bot" data-testid={`aq-bot-${seat}`}>
      <p class="aq-bot__big">{say}</p>
      <p class="aq-bot__small" data-testid={`aq-bot-count-${seat}`}>
        Bot's questions: {asked.length} of {QUESTION_LABELS.length}
      </p>
      <p class="aq-bot__small">{last ? `Last: ${QUESTION_LABELS[last.question]}` : " "}</p>
    </div>
  );
}

/** The big yes or no, with an icon, and the question it answers. */
export function AnswerCard({
  layout,
  seat,
  exchange,
  left,
}: {
  layout: AqLayout;
  seat: Seat;
  exchange: Exchange;
  /** Animals still possible. */
  left: number;
}) {
  const yes = exchange.answer;
  return (
    <div
      class={`aq-answer aq-answer--${yes ? "yes" : "no"}`}
      data-testid={`aq-answer-${seat}`}
      data-answer={yes ? "yes" : "no"}
      style={{
        top: `${layout.gridTop}px`,
        left: `${layout.margin}px`,
        right: `${layout.margin}px`,
      }}
    >
      <svg class="aq-answer__icon" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx={20} cy={20} r={18} class="aq-answer__disc" />
        {yes ? (
          <path d="M10 21 L17 28 L30 12" class="aq-answer__mark" />
        ) : (
          <path d="M12 12 L28 28 M28 12 L12 28" class="aq-answer__mark" />
        )}
      </svg>
      <div class="aq-answer__text">
        <p class="aq-answer__word">{yes ? "Yes" : "No"}</p>
        <p class="aq-answer__q">{QUESTION_LABELS[exchange.question]}</p>
        <p class="aq-answer__left" data-testid={`aq-left-${seat}`}>
          {left} {left === 1 ? "animal" : "animals"} still possible
        </p>
      </div>
    </div>
  );
}

/** A small strip of all 24 animals under the answer: the ones ruled out are dimmed. */
export function MiniGrid({
  layout,
  seat,
  order,
  candidates,
  top,
}: {
  layout: AqLayout;
  seat: Seat;
  order: readonly number[];
  candidates: readonly number[];
  top: number;
}) {
  const lit = new Set(candidates);
  const cols = layout.columns === 8 ? 12 : 8;
  const gap = 3;
  const w = Math.floor((layout.width - layout.margin * 2 - gap * (cols - 1)) / cols);
  const h = Math.min(
    40,
    Math.floor(w * 0.9),
    cols === 12 ? Math.floor((layout.barTop - top - 8) / 2) : Infinity,
  );
  return (
    <div class="aq-mini" data-testid={`aq-mini-${seat}`} style={{ top: `${top}px` }}>
      {Array.from({ length: CARDS }, (_, position) => {
        const animal = order[position] ?? position;
        const name = nameOf(animal);
        return (
          <div
            key={animal}
            class={`aq-mini__tile${lit.has(animal) ? "" : " aq-mini__tile--out"}`}
            data-testid={`aq-mini-${seat}-${animal}`}
            data-state={lit.has(animal) ? "open" : "out"}
            style={{
              left: `${layout.margin + (position % cols) * (w + gap)}px`,
              top: `${Math.floor(position / cols) * (h + gap)}px`,
              width: `${w}px`,
              height: `${h}px`,
              background: tileColor(name),
            }}
          >
            <AnimalArt name={name} height={h - 2} />
          </div>
        );
      })}
    </div>
  );
}

/** "Is it this one?" with the animal large and two big buttons. */
export function GuessConfirm({
  seat,
  animal,
  onYes,
  onNo,
}: {
  seat: Seat;
  animal: number;
  onYes(): void;
  onNo(): void;
}) {
  const name = nameOf(animal);
  return (
    <div
      class="aq-confirm"
      role="dialog"
      aria-label="Confirm your guess"
      data-testid={`aq-confirm-${seat}`}
    >
      <p class="aq-confirm__big">Is it this one?</p>
      <div class="aq-confirm__art" style={{ background: tileColor(name) }}>
        <AnimalArt name={name} height={76} />
      </div>
      <p class="aq-confirm__name" data-testid={`aq-confirm-name-${seat}`}>
        {titleCase(name)}
      </p>
      <div class="aq-confirm__buttons">
        <button
          type="button"
          class="duo-button aq-confirm__no"
          data-testid={`aq-confirm-no-${seat}`}
          onClick={onNo}
        >
          Not yet
        </button>
        <button
          type="button"
          class="duo-button duo-button--primary aq-confirm__yes"
          data-testid={`aq-confirm-yes-${seat}`}
          onClick={onYes}
        >
          Guess it!
        </button>
      </div>
    </div>
  );
}

/** Both secrets once a round is decided, and what the deciding guess was. */
export function Reveal({
  seat,
  mine,
  theirs,
  guessLine,
  mode,
}: {
  seat: Seat;
  mine: number | null;
  theirs: number | null;
  guessLine: string;
  mode: MatchMode;
}) {
  const card = (label: string, animal: number | null, id: string) => (
    <div
      class="aq-reveal__card"
      data-testid={`aq-reveal-${id}-${seat}`}
      data-animal={animal === null ? undefined : nameOf(animal)}
    >
      <p class="aq-reveal__label">{label}</p>
      {animal === null ? null : (
        <div class="aq-reveal__art" style={{ background: tileColor(nameOf(animal)) }}>
          <AnimalArt name={nameOf(animal)} height={62} />
        </div>
      )}
      <p class="aq-reveal__name">{animal === null ? "" : titleCase(nameOf(animal))}</p>
    </div>
  );
  return (
    <div class="aq-reveal" data-testid={`aq-reveal-${seat}`}>
      <div class="aq-reveal__row">
        {card(`${sidePossessive(mode, seat)} animal`, mine, "mine")}
        {card(`${sidePossessive(mode, otherSeat(seat))} animal`, theirs, "theirs")}
      </div>
      <p class="aq-reveal__guess">{guessLine}</p>
    </div>
  );
}
