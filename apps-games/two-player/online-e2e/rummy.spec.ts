import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, localAssets } from "./truco-helpers";

test.skip(process.env.DUO_PARTY_TEST !== "1", "Requires multi-phone rooms");

type Seen = {
  you: "p1" | "p2";
  phase: string;
  step: string;
  deal: number;
  turns: number;
  hand: number[];
  pile: number[];
  known: number[];
  last: { card: number | null } | null;
  result: unknown;
};

function rummyViews(page: Page) {
  const views: Seen[] = [];
  const find = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if ("canClose" in value && "pile" in value) views.push(value as unknown as Seen);
    else for (const child of Object.values(value)) find(child);
  };
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      if (typeof payload === "string" && payload.startsWith("{")) find(JSON.parse(payload));
    }),
  );
  return views;
}

/** No frame on one phone names a card the other held unseen at the same moment. */
function expectPrivate([first, second]: [Seen[], Seen[]]) {
  for (const [mine, other] of [
    [first, second],
    [second, first],
  ] as const) {
    expect(mine.length).toBeGreaterThan(5);
    const at = (view: Seen) => `${view.deal}-${view.turns}-${view.step}`;
    const held = new Map(mine.map((view) => [at(view), view.hand]));
    let checked = 0;
    for (const view of other) {
      if (view.phase !== "play") continue;
      expect(view.result).toBeNull();
      const named = [...view.hand, ...view.pile, ...view.known, view.last?.card];
      for (const card of held.get(at(view)) ?? []) {
        checked++;
        if (!view.known.includes(card)) expect(named).not.toContain(card);
      }
    }
    expect(checked).toBeGreaterThan(20);
  }
}

/** What the server has said about the table: a picked card alone does not change it. */
const table = (page: Page) =>
  page.evaluate(() =>
    [
      document.querySelector(".rm")?.getAttribute("data-turn"),
      document.querySelector('[data-testid="rm-pile"]')?.getAttribute("aria-label"),
      document.querySelector('[data-testid="rm-stock"]')?.textContent,
      document.querySelectorAll(".rm-card").length,
      document.querySelectorAll('[data-testid="rm-summary"]').length,
      document.querySelectorAll('[data-testid="rm-next"]').length,
    ].join("/"),
  );

/** One action: next deal, close when possible, discard the dearest loose card, or draw. */
async function turn(page: Page) {
  const before = await table(page);
  const next = page.getByTestId("rm-next");
  const close = page.getByTestId("rm-close");
  if (await next.isVisible()) await next.click();
  else if (!(await close.isVisible())) await page.getByTestId("rm-stock").click();
  else if (await page.locator(".rm-card[data-closes]").count()) {
    await close.click();
    if (await close.isVisible()) await close.click();
  } else {
    const free = '.rm-card[aria-disabled="false"]:not([data-taken])';
    const loose = page.locator(".rm-hand > .rm-row").nth(1).locator(free);
    await ((await loose.count()) ? loose.last() : page.locator(free).last()).click();
    await page.getByTestId("rm-drop").click();
  }
  // Long enough for a phone to reconnect to the local Worker.
  await expect
    .poll(() => table(page), { intervals: [20, 50, 100], timeout: 20000 })
    .not.toBe(before);
}

test("two phones play Rummy to a result and never see each other's cards", async ({
  page: host,
  browser,
}) => {
  test.setTimeout(600000);
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await localAssets(host, guest);
  const seen: [Seen[], Seen[]] = [rummyViews(host), rummyViews(guest)];
  await enter(host, guest, await create(host));
  await tile(host, "rummy").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  for (const p of [host, guest]) await expect(p.locator(".rm")).toBeVisible();
  await expect(host.locator("[data-live=true]")).toBeVisible();

  const over = host.locator(".match-overlay");
  const mayAct = '.rm[data-enabled="true"], [data-testid="rm-next"]:enabled';
  let reloaded = false;
  const shots = new Set<string>();
  const once = async (page: Page, name: string, when: boolean) => {
    if (!when || shots.has(name)) return;
    shots.add(name);
    await capture(page, name);
  };
  for (let actions = 0; actions < 600; actions++) {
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
    await once(active, "room", actions > 5 && (await active.getByTestId("rm-drop").isVisible()));
    await once(active, "room-deal-end", await active.getByTestId("rm-next").isVisible());
    if (!reloaded && actions >= 7 && (await active.locator(".rm-hand").isVisible())) {
      reloaded = true;
      const cards = await active.locator(".rm-card").count();
      await active.reload({ waitUntil: "domcontentloaded" });
      await expect(active.locator(mayAct).first()).toBeVisible({ timeout: 20000 });
      expect(await active.locator(".rm-card").count()).toBe(cards);
    }
    await turn(active);
  }
  expect(reloaded).toBe(true);
  for (const p of [host, guest]) await expect(p.locator(".match-overlay")).toBeVisible();
  const words = await Promise.all(
    [host, guest].map((p) => p.locator(".match-overlay").innerText()),
  );
  expect(words.join(" ")).toMatch(/You win!|wins|draw/i);
  await capture(host, "room-result");
  expectPrivate(seen);
  await guest.close();
});
