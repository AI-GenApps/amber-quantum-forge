import type { CarromView } from "@web-games/two-player-core/games/86-carrom";

const subject = (view: CarromView, rival: string, me: string): string =>
  view.last?.seat === view.you ? me : rival;

/** What the last strike came to, in one short line. */
const resultText = (view: CarromView, rival: string, me: string): string => {
  const last = view.last;
  if (!last) return "Settled";
  const who = subject(view, rival, me);
  if (last.skipped) return who === "You" ? "Out of time" : `${who} ran out of time`;
  if (last.foul) return `${who}: foul, a puck goes back`;
  if (last.queen === "covered") return `${who} covered the queen`;
  if (last.queen === "returned") return "The queen goes back to the centre";
  if (last.queen === "potted") return `${who} potted the queen, cover next`;
  if (last.own > 0) return `${who} potted ${last.own}`;
  if (last.rival > 0) {
    return `${who} potted a puck of ${who === rival ? me : rival}`;
  }
  return "No pot";
};

/** One line that tells the seat what is going on. */
export const statusText = (
  view: CarromView,
  playing: boolean,
  isBot: boolean,
  rival: string,
  hint: string | null,
  me = "You",
): string => {
  if (view.winner !== null || view.draw) {
    if (view.draw) return "A draw";
    if (view.winner !== view.you) return `${rival} wins`;
    return me === "You" ? "You win" : `${me} wins`;
  }
  if (!playing) return "Get ready";
  if (view.stage === "roll") return "Pieces are rolling";
  if (view.stage === "beat") return resultText(view, rival, me);
  if (!view.yourTurn) return isBot ? "Wait for the player" : `${rival} is aiming`;
  if (isBot) return "Bot is aiming";
  if (view.held) return view.held.armed ? "Let go to strike" : "Pull back further";
  if (hint) return hint;
  if (view.queen.status === "pending" && view.queen.by === view.you) {
    return "Cover the queen with your next puck";
  }
  return view.stage === "slide" ? "Slide the striker, then pull it back" : "Pull the striker back";
};
