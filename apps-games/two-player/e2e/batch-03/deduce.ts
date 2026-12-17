import type { Page } from "@playwright/test";
import type { Drive } from "../batch-01/play";
import { enabledIds, press, seatsOf } from "../batch-01/play";
import { pick, tapId } from "../batch-02/touch";
import { tapEnabled } from "./dice";

/** The names a deduction game's controls go by; Mystery Faces and Animal Quiz differ only here. */
interface Names {
  /** The cards of the grid a seat may touch now (pick or guess). */
  card: (seat: string) => string;
  /** The confirm-the-secret button. */
  confirm: (seat: string) => string;
  ask: (seat: string) => string;
  guess: (seat: string) => string;
  question: (seat: string) => string;
  yes: (seat: string) => string;
  done: (seat: string) => string;
  /** Test id of the card behind a touchable control, for its `data-state`. */
  stateOf: (id: string) => string;
}

/** The ids of touchable cards that are not ruled out. */
const livePicks = async (page: Page, ids: readonly string[], names: Names): Promise<string[]> => {
  const out: string[] = [];
  for (const id of ids) {
    const state = await page.getByTestId(names.stateOf(id)).getAttribute("data-state");
    if (state !== "out") out.push(id);
  }
  return out;
};

const deduction =
  (names: Names): Drive =>
  async ({ page, mode, n, cdp }) => {
    let sent = 0;
    // The device hand-off between two players shows a cover the seat must dismiss.
    if (await press(page, "pass-device-ready")) sent += 1;
    for (const seat of seatsOf(mode)) {
      const cards = await enabledIds(page, names.card(seat));
      if (await page.getByTestId(names.confirm(seat)).count()) {
        // Pick phase: touch one card, then confirm.
        const id = pick(cards, n, 7);
        if (id && (await tapId(page, cdp, id))) sent += 1;
        await page.waitForTimeout(150);
        if (await tapEnabled(page, cdp, names.confirm(seat))) sent += 1;
        continue;
      }
      if (await tapEnabled(page, cdp, names.done(seat))) {
        sent += 1;
        await page.waitForTimeout(300);
        continue;
      }
      if (await tapEnabled(page, cdp, names.yes(seat))) {
        sent += 1;
        await page.waitForTimeout(500);
        continue;
      }
      if (cards.length > 0) {
        // Guess mode: touch a card that is still possible, then the confirm button appears.
        const id = pick(await livePicks(page, cards, names), n, 3);
        if (id && (await tapId(page, cdp, id))) sent += 1;
        await page.waitForTimeout(200);
        continue;
      }
      const question = pick(await enabledIds(page, names.question(seat)), n, 5);
      if (question) {
        if (await tapId(page, cdp, question)) sent += 1;
        await page.waitForTimeout(300);
        continue;
      }
      // Ask phase: every fourth turn guess, otherwise open the question list.
      const button = n % 4 === 3 ? names.guess(seat) : names.ask(seat);
      if (await tapEnabled(page, cdp, button)) sent += 1;
      await page.waitForTimeout(250);
    }
    return sent;
  };

/** #2 Mystery Faces: pick a face, ask questions, guess now and then; hand the device over. */
export const mysteryFaces: Drive = deduction({
  card: (seat) => `mf-card-${seat}-`,
  confirm: (seat) => `mf-confirm-${seat}`,
  ask: (seat) => `mf-ask-${seat}`,
  guess: (seat) => `mf-guess-${seat}`,
  question: (seat) => `mf-q-${seat}-`,
  yes: (seat) => `mf-guess-yes-${seat}`,
  done: (seat) => `mf-done-${seat}`,
  stateOf: (id) => id,
});

/** #97 Animal Quiz: the same flow over the animal grid. */
export const animalQuiz: Drive = deduction({
  card: (seat) => `aq-key-${seat}-`,
  confirm: (seat) => `aq-confirm-pick-${seat}`,
  ask: (seat) => `aq-ask-${seat}`,
  guess: (seat) => `aq-guess-${seat}`,
  question: (seat) => `aq-q-${seat}-`,
  yes: (seat) => `aq-confirm-yes-${seat}`,
  done: (seat) => `aq-done-${seat}`,
  stateOf: (id) => id.replace("aq-key-", "aq-card-"),
});
