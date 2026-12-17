import type { BladeTossView } from "@web-games/two-player-core/games/113-blade-toss";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BladeTossView,
  playing: boolean,
  isBot: boolean,
  rival: string,
): string => {
  if (view.winner !== null || view.draw) {
    if (view.draw) return "A draw";
    return view.winner === view.you ? "You win" : `${rival} wins`;
  }
  if (!playing) return "Get ready";
  if (isBot) return view.ready ? "Bot has its blade" : "Bot's blade is away";
  if (view.ready) return "Slide to guard, swipe up to throw";
  return view.me.blade.mode === "flight" ? "Blade away" : "Reloading";
};
