import type { BladeTossView } from "@web-games/two-player-core/games/113-blade-toss";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BladeTossView,
  playing: boolean,
  isBot: boolean,
  rival: string,
  me = "You",
): string => {
  if (view.winner !== null || view.draw) {
    if (view.draw) return "A draw";
    if (view.winner !== view.you) return `${rival} wins`;
    return me === "You" ? "You win" : `${me} wins`;
  }
  if (!playing) return "Get ready";
  if (isBot) return view.ready ? "Bot has its blade" : "Bot's blade is away";
  if (view.ready) return "Slide to guard, swipe up to throw";
  return view.me.blade.mode === "flight" ? "Blade away" : "Reloading";
};
