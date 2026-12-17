import type { Page } from "@playwright/test";
import type { PlayMode } from "../helpers/index";

/** Which seat takes this pass: red and blue alternate in a friend match, red alone against a bot. */
export const dealerSeat = (mode: PlayMode, n: number): "p1" | "p2" =>
  mode === "friend" && n % 2 === 1 ? "p2" : "p1";

interface Glyph {
  shape: string;
  tint: string;
}

export interface SnapDeal {
  card: readonly Glyph[];
  tray: readonly Glyph[];
}

/** The card and tray of Shape Snap as red's seat draws them; null while no card is open. */
export const readSnapDeal = (page: Page): Promise<SnapDeal | null> =>
  page.evaluate(() => {
    const glyph = (el: Element): Glyph => ({
      shape: el.getAttribute("data-shape") ?? "",
      tint: el.getAttribute("data-tint") ?? "",
    });
    const card = [...document.querySelectorAll("[data-testid='snap-card-p1'] [data-shape]")];
    const tray = [0, 1, 2, 3, 4].map((i) =>
      document.querySelector(`[data-testid='snap-item-p1-${i}'] [data-shape]`),
    );
    if (card.length === 0 || tray.some((el) => el === null)) return null;
    return { card: card.map(glyph), tray: tray.map((el) => glyph(el as Element)) };
  });

/** The rule of the game: the one item equal to a card item, else the one sharing nothing with it. */
export const solveSnap = ({ card, tray }: SnapDeal): number => {
  const same = (a: Glyph, b: Glyph) => a.shape === b.shape && a.tint === b.tint;
  const equal = tray.flatMap((item, i) => (card.some((c) => same(c, item)) ? [i] : []));
  if (equal.length === 1) return equal[0] ?? 0;
  const shapes = new Set(card.map((c) => c.shape));
  const tints = new Set(card.map((c) => c.tint));
  const absent = tray.flatMap((item, i) =>
    !shapes.has(item.shape) && !tints.has(item.tint) ? [i] : [],
  );
  return absent[0] ?? 0;
};

export interface MathQuestion {
  answerIndex: number;
}

/** Reads the open sum and the three answer pills of Quick Math; null between questions. */
export const readQuestion = async (page: Page): Promise<MathQuestion | null> => {
  const read = await page.evaluate(() => {
    const text = document.querySelector("[data-testid='qm-expr-p1']")?.getAttribute("data-text");
    const values = [0, 1, 2].map(
      (i) =>
        document
          .querySelector(`[data-testid='qm-pill-p1-${i}'] .qm-pill__value`)
          ?.textContent?.trim() ?? "",
    );
    return { text: text ?? "", values };
  });
  const parts = /^(\d+) ([+\-x]) (\d+)$/.exec(read.text);
  if (!parts) return null;
  const a = Number(parts[1]);
  const b = Number(parts[3]);
  const answer = parts[2] === "+" ? a + b : parts[2] === "-" ? a - b : a * b;
  const answerIndex = read.values.indexOf(String(answer));
  return answerIndex === -1 ? null : { answerIndex };
};
