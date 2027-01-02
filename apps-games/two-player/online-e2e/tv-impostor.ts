import { type Browser, expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";
import { inspectLooks, selectLook, tvSizes, watching } from "./tv-layout";

const game = "impostor";
type View = {
  game: string;
  phase: string;
  round: number;
  rounds: number;
  impostor: number | null;
  word: string | null;
  card: { word: string | null } | null;
  mine: number | null;
  options: string[];
  rows: { seat: number; vote: number | null; gain: number }[];
};
type Frame = { raw: string; view?: View | undefined; seat?: number | undefined };

/** Keeps every message a page receives, also after it reloads. */
function listen(page: Page) {
  const frames: Frame[] = [];
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      const raw = String(payload);
      if (!raw.startsWith("{")) return void frames.push({ raw });
      const message = JSON.parse(raw);
      const view = message.table?.view ?? message.contest?.view;
      frames.push({
        raw,
        view: view?.game === game ? view : undefined,
        seat: message.members?.find((m: { id: string }) => m.id === message.you)?.seat,
      });
    }),
  );
  return frames;
}

/** Reads one match's messages: nobody may learn the word or the impostor before their time. */
function secrets(logs: Frame[][], from: number[], tv: number) {
  const shown = new Map<number, View>();
  for (const { view } of logs[tv]!.slice(from[tv]))
    if (view?.phase === "reveal") shown.set(view.round, view);
  expect(shown.size).toBeGreaterThanOrEqual(4);
  for (const [i, log] of logs.entries()) {
    const seat = log.find((f) => f.seat)?.seat;
    const frames = log.slice(from[i]);
    expect(frames.filter((f) => f.view).length).toBeGreaterThan(10);
    const revealed = new Set<number>();
    let current = 0;
    for (const { raw, view: v } of frames) {
      if (v) {
        current = v.round;
        if (v.phase === "reveal" || v.phase === "result") revealed.add(v.round);
        const told = ["guess", "reveal", "result"].includes(v.phase);
        const answer = shown.get(v.round)!;
        expect(v.impostor).toBe(told ? answer.impostor : null);
        if (v.phase !== "reveal" && v.phase !== "result") expect(v.word).toBeNull();
        if (i === tv) expect([v.card, v.mine, v.options]).toEqual([null, null, []]);
        else if (v.card) expect(v.card.word).toBe(seat === answer.impostor ? null : answer.word);
        if (seat !== answer.impostor) expect(v.options).toEqual([]);
      }
      for (const [round, { word, impostor }] of shown) {
        if (revealed.has(round)) continue;
        // The others may read it on their own card; the impostor only among the six choices.
        if (i !== tv && seat !== impostor && round === current) continue;
        if (v?.phase === "guess" && round === current && seat === impostor) continue;
        expect(raw).not.toContain(JSON.stringify(word));
      }
    }
  }
}

const panel = (p: Page) => p.locator(".contest.impostor");
const phase = (p: Page) =>
  panel(p)
    .getAttribute("data-phase", { timeout: 1000 })
    .catch(() => null);

/** The word on a phone's card, read with the keyboard. */
async function read(p: Page) {
  const card = p.locator(".hold-card");
  await expect(card.locator(".hold-line")).toHaveCount(0);
  await card.locator("button").press("Enter");
  const line = await card.locator(".hold-line").innerText();
  await card.locator("button").press("Enter");
  await expect(card.locator(".hold-line")).toHaveCount(0);
  await card.locator("button").blur();
  return line;
}

async function speak(phones: Page[], watch?: () => Promise<void>) {
  await expect(panel(phones[0]!)).toHaveAttribute("data-phase", "clues", { timeout: 35000 });
  await watch?.();
  while ((await phase(phones[0]!)) === "clues") {
    for (const p of phones) {
      const done = p.locator(
        '.impostor[data-phase=clues] .imp-action:text-matches("Done|Hecho|Feito")',
      );
      if (await done.isEnabled({ timeout: 100 }).catch(() => false))
        await done.click({ timeout: 500 }).catch(() => {});
    }
  }
  await expect(panel(phones[0]!)).toHaveAttribute("data-phase", "vote");
}

/** Plays one match. The impostor is caught in odd rounds and escapes in even ones. */
async function match(
  phones: Page[],
  tv: Page,
  hooks: Partial<
    Record<"look" | "clues" | "vote" | "guess" | "reveal", (impostor: number) => Promise<void>>
  >,
) {
  const words = new Set<string>();
  const rounds = phones.length === 5 ? 5 : 4;
  for (let round = 1; round <= rounds; round++) {
    for (const p of phones)
      await expect(panel(p)).toHaveAttribute("data-round", String(round), { timeout: 20000 });
    const lines: string[] = [];
    for (const p of phones) lines.push(await read(p));
    const impostor = lines.indexOf("Impostor");
    expect(lines.filter((l) => l === "Impostor")).toHaveLength(1);
    const word = lines.find((l) => l !== "Impostor")!;
    expect(new Set(lines).size).toBe(2);
    expect(words.has(word)).toBe(false);
    words.add(word);
    await hooks.look?.(impostor);
    for (const p of phones)
      if ((await phase(p)) === "look")
        await p
          .locator(".imp-action")
          .click({ timeout: 1000 })
          .catch(() => {});
    await speak(
      phones,
      round === 1 ? () => hooks.clues?.(impostor) ?? Promise.resolve() : undefined,
    );
    const caught = round % 2 === 1;
    const other = (impostor + 1) % phones.length;
    await hooks.vote?.(impostor);
    for (const [i, p] of phones.entries()) {
      let target = caught ? impostor : other;
      // Nobody votes for themselves.
      if (i === target) target = (i + 1) % phones.length;
      const options = p.locator(".imp-options button");
      await expect(options).toHaveCount(phones.length - 1);
      await options.nth(target > i ? target - 1 : target).click();
      await p.locator(".imp-action").click();
    }
    if (caught) {
      await expect(panel(phones[impostor]!)).toHaveAttribute("data-phase", "guess");
      await expect(phones[impostor]!.locator(".imp-words button")).toHaveCount(6);
      for (const [i, p] of phones.entries())
        if (i !== impostor) await expect(p.locator(".imp-words button")).toHaveCount(0);
      await hooks.guess?.(impostor);
      const right = phones[impostor]!.locator(".imp-words button").filter({ hasText: word });
      await (round === 1 ? right : phones[impostor]!.locator(".imp-words button").first()).click();
    }
    await expect(tv.locator(".tv-imp-word b")).toHaveText(word, { timeout: 15000 });
    await expect(panel(phones[0]!).locator(".imp-word strong")).toHaveText(word);
    await hooks.reveal?.(impostor);
  }
  await expect(tv.locator(".tv-win")).toBeVisible({ timeout: 20000 });
  for (const p of phones)
    await expect(p.locator(".match-overlay .duo-button--primary")).toBeVisible();
}

/** The longest names a player can choose. */
function lengthen(value: unknown) {
  if (!value || typeof value !== "object") return;
  const person = value as { seat?: number; profile?: { name?: string }; name?: string };
  const long = "Wwwwwwwwwwwwwwwwwww" + (person.seat ?? "");
  if (person.profile?.name !== undefined) person.profile.name = long.slice(0, 20);
  else if (person.seat && person.name) person.name = long;
  Object.values(value).forEach(lengthen);
}

async function open(browser: Browser, page: Page, count: number) {
  const phones = [
    page,
    ...(await Promise.all(
      Array.from({ length: count - 1 }, () =>
        browser.newPage({ viewport: { width: 390, height: 844 } }),
      ),
    )),
  ];
  const tv = await browser.newPage();
  const logs = [...phones, tv].map(listen);
  // Pictures show the settled screen, without a fade or points still counting up.
  if (process.env.TV_SHOTS)
    await Promise.all([...phones, tv].map((p) => p.emulateMedia({ reducedMotion: "reduce" })));
  return { phones, tv, logs };
}

/** Leaves the lobby for Settings, changes the language and comes back to the same room. */
async function speakIn(page: Page, language: string) {
  await button(page, "Back").click();
  await page.getByTestId("open-settings").click();
  await page.getByTestId("settings-language").click();
  await page.getByTestId("language-" + language).click();
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await page.getByTestId("settings-back").click();
  await page.getByTestId("settings-back").click();
  await page.locator(".home-actions button[aria-haspopup]").click();
  await page.locator(".your-open").click();
  await expect(page.locator(".room-title")).toBeVisible();
}

async function looks(phones: Page[], tv: Page) {
  if (process.env.THEME_ROOMS !== "1") return;
  await inspectLooks(phones, game);
  for (const [i, p] of phones.entries()) {
    await p.setViewportSize({ width: 360, height: 740 });
    await capture(p, "impostor-look" + i + "-360");
    await p.setViewportSize({ width: 390, height: 844 });
  }
  await tvSizes(tv, "impostor-themed");
}

test("Impostor needs three; three phones in three languages and a TV keep the secret", async ({
  page,
  browser,
}) => {
  test.setTimeout(300000);
  const { phones, tv, logs } = await open(browser, page, 3);
  const [host, spanish, portuguese] = phones as [Page, Page, Page];
  if (process.env.THEME_ROOMS === "1") await Promise.all(phones.map(selectLook));
  const link = await create(host);
  await enter(host, spanish, link);
  await tile(host, game).click();
  await expect(host.getByText("Impostor needs at least 3 players online.")).toBeVisible();
  await enter(host, portuguese, link);
  await speakIn(spanish, "es");
  await speakIn(portuguese, "pt-BR");
  await connect(tv, host);
  await tile(host, game).click();
  await expect(host.locator(".word-language select")).toHaveValue("en");
  await expect(spanish.locator(".word-language")).toHaveText("Palabras: English");
  await host.locator(".word-language select").selectOption("es");
  await expect(spanish.locator(".word-language")).toHaveText("Palabras: Español");
  await expect(portuguese.locator(".word-language")).toHaveText("Palavras: Español");
  await capture(host, "phone-impostor-ready");
  const from = logs.map((log) => log.length);
  for (const p of phones) await p.locator(".ready-panel .duo-button--primary").click();

  await match(phones, tv, {
    look: async (impostor) => {
      if ((await tv.locator(".tv-imp").getAttribute("data-number")) !== "1") return;
      const innocent = (impostor + 1) % 3;
      for (const [role, p] of [
        ["word", phones[innocent]!],
        ["impostor", phones[impostor]!],
      ] as const) {
        await capture(p, "phone-impostor-look-" + role);
        await p.locator(".hold-card button").hover();
        await p.mouse.down();
        await expect(p.locator(".hold-line")).toBeVisible();
        await capture(p, "phone-impostor-card-" + role);
        await p.mouse.up();
        await expect(p.locator(".hold-line")).toHaveCount(0);
      }
      await capture(tv, "impostor-look");
      // A reload brings the impostor's own card back.
      await phones[impostor]!.reload();
      await expect(phones[impostor]!.locator(".hold-card")).toBeVisible({ timeout: 15000 });
    },
    clues: async () => {
      await capture(tv, "impostor-clues");
      await Promise.all(phones.map((p, i) => capture(p, "phone-impostor-clues-" + i)));
    },
    vote: async (impostor) => {
      if ((await tv.locator(".tv-imp").getAttribute("data-number")) !== "1") return;
      await capture(tv, "impostor-vote");
      await Promise.all(phones.map((p, i) => capture(p, "phone-impostor-vote-" + i)));
      await capture(phones[impostor]!, "phone-impostor-vote");
    },
    guess: async (impostor) => {
      await capture(tv, "impostor-guess");
      await capture(phones[impostor]!, "phone-impostor-guess");
      await capture(phones[(impostor + 1) % 3]!, "phone-impostor-waiting");
    },
    reveal: async () => {
      if ((await tv.locator(".tv-imp").getAttribute("data-number")) !== "1") return;
      await tvSizes(tv, "impostor-reveal");
      await Promise.all(phones.map((p, i) => capture(p, "phone-impostor-reveal-" + i)));
    },
  });
  await tvSizes(tv, "impostor-result");
  await Promise.all(phones.map((p, i) => capture(p, "phone-impostor-result-" + i)));
  secrets(logs, from, 3);
  await looks(phones, tv);

  const again = logs.map((log) => log.length);
  for (const p of phones) await p.locator(".match-overlay .duo-button--primary").click();
  await expect(tv.locator(".tv-imp")).toHaveAttribute("data-number", "1", { timeout: 15000 });
  for (const p of phones) await expect(p.locator(".hold-card")).toBeVisible();
  expect(logs[3]!.slice(again[3]).some((f) => f.view?.word)).toBe(false);
  await watching(browser, host, link, ".imp-watching");
  await Promise.all([spanish, portuguese, tv].map((p) => p.close()));
});

test("Impostor plays five rounds with five phones, a TV, long names and high scores", async ({
  page,
  browser,
}) => {
  test.setTimeout(300000);
  const { phones, tv, logs } = await open(browser, page, 5);
  await Promise.all(
    [...phones, tv].map((p) =>
      p.routeWebSocket(/\/signal/, (socket) => {
        socket.connectToServer().onMessage((raw) => {
          if (raw === "pong") return socket.send(raw);
          const message = JSON.parse(String(raw));
          const view = message.table?.view ?? message.contest?.view;
          // Two-digit scores, to check that nothing is cut. A real match reaches 15 at most.
          if (view?.game === game)
            for (const row of view.rows) row.points = Math.min(15, row.points + 10);
          lengthen(message);
          socket.send(JSON.stringify(message));
        });
      }),
    ),
  );
  if (process.env.THEME_ROOMS === "1") await Promise.all(phones.map(selectLook));
  const link = await create(page);
  for (const p of phones.slice(1)) await enter(page, p, link);
  await connect(tv, page);
  await tile(page, game).click();
  const from = logs.map((log) => log.length);
  for (const p of phones) await p.locator(".ready-panel .duo-button--primary").click();
  const fits = async () => {
    for (const size of [
      { width: 320, height: 568 },
      { width: 360, height: 740 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      expect(
        await panel(page).evaluate((root) => ({
          wide: root.scrollWidth > root.clientWidth + 1,
          small: [...root.querySelectorAll("button")]
            .filter((b) => b.getClientRects().length && b.getBoundingClientRect().height < 44)
            .map((b) => b.className),
          action:
            (root.querySelector(".imp-action")?.getBoundingClientRect().bottom ?? 0) > innerHeight,
        })),
      ).toEqual({ wide: false, small: [], action: false });
      await capture(page, "phone-impostor-five-" + (await phase(page)) + "-" + size.width);
    }
  };
  let round = 0;
  await match(phones, tv, {
    look: async () => {
      if (++round > 1) return;
      await fits();
      const card = page.locator(".hold-card");
      await card.locator("button").press("Enter");
      await card.locator(".hold-line").evaluate((el) => (el.textContent = "Mmmmmmmmmmmmmmmm"));
      expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await card.locator("button").press("Enter");
    },
    vote: async () => {
      if (round === 1) {
        await fits();
        await capture(tv, "impostor-five-vote");
      }
    },
    reveal: async () => {
      if (round === 1) {
        await fits();
        await tvSizes(tv, "impostor-five-reveal");
      }
    },
  });
  await tvSizes(tv, "impostor-five-result");
  secrets(logs, from, 5);
  await looks(phones, tv);
  await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
});
