import { expect, type Page } from "@playwright/test";
import { button } from "./group-helpers";

// The local Worker sometimes never answers an asset request, so read the same build from disk.
export async function localAssets(...pages: Page[]) {
  for (const p of pages)
    await p.route("**/assets/*.{js,css}", (route) =>
      route.fulfill({ path: `dist${new URL(route.request().url()).pathname}` }),
    );
}
export async function capture(page: Page, name: string) {
  const dir = process.env.TRUCO_CAPTURES ?? process.env.RUMMY_CAPTURES;
  if (!dir) return;
  const size = page.viewportSize()!;
  // Let the buttons come out of their short pause.
  await page.waitForTimeout(900);
  for (const [width, height, suffix] of [
    [390, 844, ""],
    [360, 740, "-360"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `${dir}/${name}${suffix}.png`, animations: "disabled" });
  }
  await page.setViewportSize(size);
}

export type Seen = {
  you: "p1" | "p2";
  phase: string;
  hand: number[];
  table: Record<"p1" | "p2", number[]>;
  envido: { cards: number[] } | null;
  deal: number;
  rules: "ar" | "br";
  target: number;
  vira: number | null;
};
export function trucoViews(page: Page) {
  const views: Seen[] = [];
  const find = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if ("sizes" in value && "tricks" in value) views.push(value as unknown as Seen);
    else for (const child of Object.values(value)) find(child);
  };
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      if (typeof payload === "string" && payload.startsWith("{")) find(JSON.parse(payload));
    }),
  );
  return views;
}

/** What the server has said about the table: a selection alone does not change it. */
const table = (page: Page) =>
  page.evaluate(() =>
    [
      document.querySelector(".tr")?.getAttribute("data-turn"),
      document.querySelector('[data-testid="tr-status"]')?.textContent,
      document.querySelector('[data-testid="tr-value"]')?.textContent,
      document.querySelectorAll('[data-testid="tr-table"] [data-card]').length,
      document.querySelectorAll('[data-testid="tr-next"]').length,
      document.querySelectorAll('[data-testid="tr-accept"]').length,
    ].join("/"),
  );

/** One action on whichever phone may act: the next hand, a call, an answer or a card. */
async function turn(page: Page, action: number) {
  const before = await table(page);
  const next = page.getByTestId("tr-next");
  const accept = page.getByTestId("tr-accept");
  const call = page.getByTestId("tr-call");
  if (await next.isVisible()) await next.click();
  else if (await accept.isVisible()) {
    await (action % 5 === 0 ? page.getByTestId("tr-refuse") : accept).click();
  } else if (action % 3 === 0 && (await call.isVisible())) {
    await call.click();
    await page.locator(".tr-say").first().click();
  } else {
    await page.locator(".tr-card").first().click();
    await page.getByTestId("tr-play").click();
  }
  // Long enough for a phone to reconnect to the local Worker.
  await expect
    .poll(() => table(page), { intervals: [20, 50, 100], timeout: 20000 })
    .not.toBe(before);
}

/** Both phones ready up, then the match is played on whichever may act until there is a result. */
export async function playMatch(
  host: Page,
  guest: Page,
  { ready, shot }: { ready: string; shot: string },
) {
  await button(host, ready).click({ timeout: 15000 });
  await button(guest, "Ready").click({ timeout: 15000 });
  for (const p of [host, guest]) await expect(p.locator(".tr")).toBeVisible();
  await expect(host.locator("[data-live=true]")).toBeVisible();

  const over = host.locator(".match-overlay");
  const mayAct = '.tr[data-enabled="true"], [data-testid="tr-next"]:enabled';
  let actions = 1;
  let reloaded = false;
  const shots = new Set<string>();
  const once = async (page: Page, name: string, when: boolean) => {
    if (!when || shots.has(name)) return;
    shots.add(name);
    await capture(page, name);
  };
  for (; actions < 500; actions++) {
    let active: Page | undefined;
    await expect
      .poll(
        async () => {
          if (await over.isVisible()) return true;
          for (const p of [host, guest])
            if (await p.locator(mayAct).first().isVisible()) active = p;
          return !!active;
        },
        { intervals: [20, 50, 100], timeout: 20000 },
      )
      .toBe(true);
    if (!active) break;
    await once(active, shot, actions > 2 && (await active.getByTestId("tr-call").isVisible()));
    await once(active, `${shot}-question`, await active.getByTestId("tr-accept").isVisible());
    await once(active, `${shot}-hand-end`, await active.getByTestId("tr-next").isVisible());
    if (!reloaded && actions >= 8 && (await active.locator(".tr-hand").isVisible())) {
      reloaded = true;
      const cards = await active.locator(".tr-card").count();
      await active.reload({ waitUntil: "domcontentloaded" });
      await expect(active.locator(mayAct).first()).toBeVisible({ timeout: 20000 });
      expect(await active.locator(".tr-card").count()).toBe(cards);
    }
    await turn(active, actions);
  }
  expect(reloaded).toBe(true);
  for (const p of [host, guest]) await expect(p.locator(".match-overlay")).toBeVisible();
  await expect(guest.locator(".match-overlay")).toContainText(/You win!|wins/i);
  await capture(host, `${shot}-result`);
  await capture(guest, `${shot}-result-guest`);
}

/** Every card one phone held and never played stayed off the other phone. */
export function expectPrivate(seen: Seen[][]) {
  for (const [mine, other] of [
    [seen[0]!, seen[1]!],
    [seen[1]!, seen[0]!],
  ] as const) {
    expect(mine.length).toBeGreaterThan(5);
    const held = new Map<number, Set<number>>();
    for (const view of mine)
      for (const card of view.hand)
        held.set(view.deal, (held.get(view.deal) ?? new Set()).add(card));
    for (const view of other) {
      const shown = new Set([
        ...view.table.p1,
        ...view.table.p2,
        ...(view.phase === "play" ? [] : (view.envido?.cards ?? [])),
      ]);
      for (const card of [...view.hand, ...(view.envido?.cards ?? [])])
        if (held.get(view.deal)?.has(card)) expect(shown).toContain(card);
    }
  }
}
