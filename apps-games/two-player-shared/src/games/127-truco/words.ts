import type { Seat } from "@web-games/two-player-core";
import {
  envidoStake,
  manilha,
  nextStake,
  SETS,
  type TrucoView,
  type Word,
} from "@web-games/two-player-core/games/127-truco";
import { rank40 } from "@web-games/two-player-core/kits/deck40";
import type { MatchMode } from "@web-games/two-player-core/match";
import { fill } from "../../i18n";
import { cardName } from "../../kits/deck40/names";
import { sideName, sideText } from "../../shell/seats";
import { text } from "./messages";

export const skinOf = (view: TrucoView) => (view.rules === "br" ? "french" : "spanish");

/** Whether the turned card makes this one of the four top cards. */
export const isTop = (view: TrucoView, id: number) =>
  view.vira !== null && rank40(id) === manilha(view.vira);

/** A card in words, saying when it is one of the top cards. */
export const cardLabel = (view: TrucoView, id: number) =>
  isTop(view, id) ? `${cardName(id, skinOf(view))}, ${text.manilha}` : cardName(id, skinOf(view));

/** A call by name; a raise is named after what the hand would then be worth. */
export const callName = (view: TrucoView, word: Word, to: number | null) =>
  word === "truco"
    ? ((view.rules === "br" ? text.raisesBr : text.raises)[
        SETS[view.rules].stakes.indexOf(to ?? 0) - 1
      ] as string)
    : text[word];

/** What a call means and what it pays, accepted or refused. */
export function callHelp(view: TrucoView, word: Word) {
  if (word === "truco") {
    const refused = view.raise?.to ?? view.value;
    const to = nextStake(view.rules, refused) as number;
    return { to, help: fill(text.helpRaise, { n: to }), yes: to, no: refused };
  }
  const { yes, no } = envidoStake([...view.chain, word], view.scores, view.target);
  const help =
    word === "envido"
      ? text.helpEnvido
      : word === "real"
        ? text.helpReal
        : fill(text.helpFalta, { n: yes });
  return { to: null, help, yes, no };
}

/** The envido counts said aloud, then who took the points. */
export function envidoLine(view: TrucoView, mode: MatchMode) {
  const { envido, starter } = view;
  if (!envido) return "";
  const said = (seat: Seat) => {
    const count = envido.said[seat];
    return count === null
      ? sideText(mode, seat, text.youGood, text.good)
      : fill(sideText(mode, seat, text.youSaid, text.said), { n: count });
  };
  const won = fill(text.wonEnvido, { name: sideName(mode, envido.winner), n: envido.points });
  if (envido.kind === "refused") return won;
  return `${said(starter)} ${said(starter === "p1" ? "p2" : "p1")} ${won}`;
}

/** What the last action was, in words. A card thrown is news only when it settles a trick. */
export function happened(view: TrucoView, mode: MatchMode) {
  const { last, tricks, table } = view;
  if (!last) {
    const { starter } = view;
    return fill(sideText(mode, starter, text.youFirstMark, text.firstMark), {
      name: sideName(mode, starter),
    });
  }
  const { seat, kind, word } = last;
  if (kind === "leave") return sideText(mode, seat, text.youLeft, text.left);
  if (kind === "say" && word)
    return fill(text.asks, { name: sideName(mode, seat), call: callName(view, word, last.to) });
  if (kind === "yes" || kind === "no") {
    const yes = kind === "yes";
    // An answer that is to no call is the hand of eleven.
    if (!word)
      return yes
        ? sideText(mode, seat, text.youElevenPlay, text.elevenPlay)
        : sideText(mode, seat, text.youLeft, text.left);
    const answer = yes
      ? sideText(mode, seat, text.youAccepted, text.accepted)
      : sideText(mode, seat, text.youRefused, text.refused);
    if (word === "truco") return answer;
    return yes ? envidoLine(view, mode) : `${answer} ${envidoLine(view, mode)}`;
  }
  const trick = tricks.at(-1);
  if (!trick || table.p1.length !== table.p2.length) return "";
  return trick === "tie" ? text.tiedTrick : sideText(mode, trick, text.youWonTrick, text.wonTrick);
}
