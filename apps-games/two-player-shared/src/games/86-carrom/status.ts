import type { CarromView } from "@web-games/two-player-core/games/86-carrom";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { playText } from "../messages/play";
import { text } from "./messages";

const subject = (view: CarromView, rival: string, me: string): string =>
  view.last?.seat === view.you ? me : rival;

/** What the last strike came to, in one short line. */
const resultText = (view: CarromView, rival: string, me: string): string => {
  const last = view.last;
  if (!last) return text.settled;
  const name = subject(view, rival, me);
  const line = (you: string, other: string): string =>
    fill<string>(name === seatText.you ? you : other, {
      name,
      count: last.own,
      other: name === rival ? me : rival,
    } as never);
  if (last.skipped) return line(text.outOfTime, text.ranOut);
  if (last.foul) return line(text.youFoul, text.foul);
  if (last.queen === "covered") return line(text.youCovered, text.covered);
  if (last.queen === "returned") return text.queenBack;
  if (last.queen === "potted") return line(text.youQueen, text.queen);
  if (last.own > 0) return line(text.youPotted, text.potted);
  if (last.rival > 0) return line(text.youPottedTheirs, text.pottedTheirs);
  return text.noPot;
};

/** One line that tells the seat what is going on. */
export const statusText = (
  view: CarromView,
  playing: boolean,
  isBot: boolean,
  rival: string,
  hint: string | null,
  me: string = seatText.you,
): string => {
  if (view.winner !== null || view.draw) {
    if (view.draw) return seatText.aDraw;
    if (view.winner !== view.you) return fill(seatText.wins, { name: rival });
    return me === seatText.you ? seatText.youWin : fill(seatText.wins, { name: me });
  }
  if (!playing) return playText.getReady;
  if (view.stage === "roll") return text.rolling;
  if (view.stage === "beat") return resultText(view, rival, me);
  if (!view.yourTurn)
    return isBot ? playText.waitForPlayer : fill(seatText.aiming, { name: rival });
  if (isBot) return playText.botAiming;
  if (view.held) return view.held.armed ? text.letGo : text.pull;
  if (hint) return hint;
  if (view.queen.status === "pending" && view.queen.by === view.you) {
    return text.coverQueen;
  }
  return view.stage === "slide" ? text.slide : text.pullStriker;
};
