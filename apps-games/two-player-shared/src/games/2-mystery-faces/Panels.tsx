import type { DeductionView, Exchange } from "@web-games/two-player-core/games/2-mystery-faces";
import { FACES, positionLabel } from "@web-games/two-player-core/games/2-mystery-faces";
import { fill } from "../../i18n";
import { FaceArt } from "./FaceArt";
import { text } from "./messages";

/** The half that must show nothing while the rival plays: no grid, no face, no answer. */
export function Cover({ seat, name }: { seat: string; name: string }) {
  return (
    <div class="mf-cover" data-testid={`mf-cover-${seat}`}>
      <p class="mf-cover__big">{text.lookAway}</p>
      <p class="mf-cover__small">{fill(text.playing, { name })}</p>
    </div>
  );
}

const botLine = (view: DeductionView): string => {
  if (view.phase === "pick") return text.botChoosing;
  return view.phase === "answered" ? text.botReading : text.botAsking;
};

/** The bot's half: no cards, only how the bot is doing. */
export function BotPanel({ seat, view }: { seat: string; view: DeductionView }) {
  return (
    <div class="mf-cover mf-cover--bot" data-testid={`mf-bot-${seat}`}>
      <p class="mf-cover__big" role="status">
        {botLine(view)}
      </p>
      <p class="mf-cover__small" data-testid={`mf-bot-count-${seat}`}>
        {fill(text.asked, { count: view.asked.length })}
      </p>
    </div>
  );
}

/** A yes or a no, big, with a tick or a cross so it never rests on colour alone. */
export function Answer({ exchange, seat }: { exchange: Exchange; seat: string }) {
  return (
    <div
      class={`mf-answer mf-answer--${exchange.answer ? "yes" : "no"}`}
      data-testid={`mf-answer-${seat}`}
      data-answer={exchange.answer ? "yes" : "no"}
    >
      <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
        {exchange.answer ? (
          <path
            d="M4 12.5L9.5 18L20 6.5"
            fill="none"
            stroke="currentColor"
            stroke-width="3.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        ) : (
          <path
            d="M5 5L19 19M19 5L5 19"
            fill="none"
            stroke="currentColor"
            stroke-width="3.4"
            stroke-linecap="round"
          />
        )}
      </svg>
      <span>{exchange.answer ? text.yes : text.no}</span>
    </div>
  );
}

export const questionLabel = (exchange: Exchange | undefined): string =>
  exchange === undefined ? "" : (text.questions[exchange.question] ?? "");

interface RevealProps {
  seat: string;
  view: DeductionView;
  names: { you: string; rival: string };
}

/** After the round: both secret faces, face up, and the guess that decided it. */
export function Reveal({ seat, view, names }: RevealProps) {
  const reveal = view.reveal;
  if (reveal === null) return null;
  const rival = seat === "p1" ? "p2" : "p1";
  const show = (id: number, name: string, who: string) => {
    const face = FACES[id];
    return face ? (
      <figure class="mf-reveal__item" data-testid={`mf-reveal-${seat}-${who}`} data-face={id}>
        <FaceArt
          face={face}
          index={id}
          size={96}
          title={fill(text.faceOf, { name, card: positionLabel(view.layout.indexOf(id)) })}
        />
        <figcaption>
          {fill(text.revealed, { name, card: positionLabel(view.layout.indexOf(id)) })}
        </figcaption>
      </figure>
    ) : null;
  };
  return (
    <div class="mf-reveal">
      {show(reveal[seat as "p1" | "p2"], names.you, "you")}
      {show(reveal[rival], names.rival, "rival")}
    </div>
  );
}
