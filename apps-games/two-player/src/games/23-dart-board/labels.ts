import type { DartView, Throw } from "@web-games/two-player-core/games/23-dart-board";

/** What a dart is called on the board: "T20", "D16", "18", "Bull", "25" or "Miss". */
export const throwLabel = (dart: Throw): string => {
  switch (dart.ring) {
    case "bull":
      return "Bull";
    case "outer-bull":
      return "25";
    case "treble":
      return `T${dart.sector}`;
    case "double":
      return `D${dart.sector}`;
    case "single":
      return String(dart.sector);
    default:
      return "Miss";
  }
};

/** The text that floats over a dart that just landed. */
export const popupText = (dart: Throw): string => {
  if (dart.bust) return "Bust";
  if (dart.finish) return "Finish!";
  if (dart.sudden) return "Closest?";
  if (dart.value === 0) return "Miss";
  return dart.ring === "single" ? `+${dart.value}` : `${throwLabel(dart)}  +${dart.value}`;
};

/** The sound and spark a landed dart earns. */
export const feelOf = (dart: Throw): "win" | "hit" | "score" | "miss" => {
  if (dart.finish) return "win";
  if (dart.bust || dart.value === 0) return "miss";
  return dart.ring === "treble" || dart.ring === "double" || dart.ring === "bull" ? "hit" : "score";
};

/** One line that tells the seat what is going on. */
export const statusText = (view: DartView, playing: boolean, isBot: boolean): string => {
  if (view.winner !== null) {
    if (view.winner === "draw") return "A draw";
    return view.winner === view.you ? "You win" : "Rival wins";
  }
  if (!playing) return "Get ready";
  const last = view.lastThrow;
  if (view.phase === "beat" && last) {
    const mine = last.seat === view.you;
    if (last.bust) return mine ? "Bust: turn lost" : "Rival busts";
    if (last.finish) return mine ? "You finish!" : "Rival finishes";
    if (last.value === 0) return mine ? "Missed the board" : "Rival missed";
    return mine ? `You scored ${last.value}` : `Rival scored ${last.value}`;
  }
  if (view.yourTurn) {
    if (isBot) return "Bot is aiming";
    return view.press ? "Lift to throw" : "Press and drag to aim";
  }
  return isBot ? "Wait for the player" : "Rival is aiming";
};
