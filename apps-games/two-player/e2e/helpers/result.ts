import type { Page } from "@playwright/test";

export interface MatchSnapshot {
  phase: "setup" | "countdown" | "playing" | "round-end" | "match-end";
  round: number;
  mode: string;
  /** Scores from the badges in the centre strip; null when the badges are not on screen. */
  scores: { p1: number; p2: number } | null;
}

/** What the match screen says right now. */
export const readMatch = async (page: Page): Promise<MatchSnapshot> => {
  const match = page.getByTestId("match");
  const phase = (await match.getAttribute("data-phase")) as MatchSnapshot["phase"] | null;
  if (phase === null) throw new Error("no match on screen");
  const read = async (seat: "p1" | "p2"): Promise<number | null> => {
    const badge = page.getByTestId(`score-${seat}`);
    if ((await badge.count()) === 0) return null;
    return Number(await badge.getAttribute("data-score"));
  };
  const p1 = await read("p1");
  const p2 = await read("p2");
  return {
    phase,
    round: Number(await match.getAttribute("data-round")),
    mode: (await match.getAttribute("data-mode")) ?? "",
    scores: p1 === null || p2 === null ? null : { p1, p2 },
  };
};

export interface WaitOptions {
  /** "round" resolves at the end of any round, "match" only when the match is over. Default "match". */
  until?: "round" | "match";
  timeoutMs?: number;
}

/**
 * Waits for a result screen, or throws a clear error naming the phase it was stuck in. A smoke
 * test calls this after its scripted inputs; a timeout means the game never reached a result.
 */
export const waitForResult = async (
  page: Page,
  options: WaitOptions = {},
): Promise<MatchSnapshot> => {
  const until = options.until ?? "match";
  const timeout = options.timeoutMs ?? 60_000;
  const phases = until === "round" ? ["round-end", "match-end"] : ["match-end"];
  try {
    await page.waitForFunction(
      (wanted) => {
        const el = document.querySelector("[data-testid='match']");
        return el !== null && wanted.includes(el.getAttribute("data-phase") ?? "");
      },
      phases,
      { timeout },
    );
  } catch {
    const last = await readMatch(page).catch(() => null);
    throw new Error(
      `no ${until} result within ${timeout} ms (last seen: ${last ? `${last.phase}, round ${last.round}` : "no match on screen"})`,
    );
  }
  return readMatch(page);
};
