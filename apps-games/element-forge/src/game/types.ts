/** What the end-of-game sheet shows. */
export interface GameResult {
  /** "over": no swipe left. "ended": the player ended the game. */
  readonly kind: "over" | "ended";
  readonly score: number;
  readonly tier: number;
  readonly moves: number;
  /** Elements found in this game (1..12). */
  readonly found: number;
  readonly newBest: boolean;
}

export type SheetName = "none" | "menu" | "result" | "win" | "end";
