import { type Browser, expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";
import { inspectLooks, selectLook, tvSizes, watching } from "./tv-layout";

const game = "charades";
type View = {
  game: string;
  phase: string;
  number: number;
  actor: number;
  word: string | null;
  card: { word: string } | null;
};
type Frame = { raw: string; view?: View | undefined; seat?: number | undefined };
type Turn = { word: string; skipped: string[]; actor: number };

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

/**
 * Reads one match's messages: only the actor learns the word before the reveal, and nobody else
 * ever learns a word that was changed.
 */
function secrets(logs: Frame[][], from: number[], tv: number, turns: Turn[]) {
  for (const [i, log] of logs.entries()) {
    const seat = log.find((f) => f.seat)?.seat;
    const frames = log.slice(from[i]);
    expect(frames.filter((f) => f.view).length).toBeGreaterThan(10);
    const revealed = new Set<number>();
    for (const { raw, view: v } of frames) {
      expect(raw).not.toMatch(/c-(actions|animals|jobs|sports|things|moments|feelings)-\d\d/);
      if (v) {
        const turn = turns[v.number - 1]!;
        expect(v.actor).toBe(turn.actor);
        if (v.phase === "reveal") revealed.add(v.number);
        expect(v.word).toBe(v.phase === "reveal" ? turn.word : null);
        if (i === tv || seat !== turn.actor || v.phase === "reveal" || v.phase === "result")
          expect(v.card).toBeNull();
      }
      for (const [n, turn] of turns.entries()) {
        if (i !== tv && seat === turn.actor) continue;
        for (const word of turn.skipped) expect(raw).not.toContain(JSON.stringify(word));
        if (!revealed.has(n + 1)) expect(raw).not.toContain(JSON.stringify(turn.word));
      }
    }
  }
}

const panel = (p: Page) => p.locator(".contest.charades");
const inPhase = (p: Page, name: string) =>
  expect(panel(p)).toHaveAttribute("data-phase", name, { timeout: 75000 });

/** The word on the actor's card, read with the keyboard. */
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

type Moment = "ready" | "act" | "credit" | "reveal";
type Scene = { turn: number; actor: Page; others: Page[]; word: string };

/**
 * Plays one match. The first other player guesses, except on turn 4, where time runs out.
 * Turn 1 stops and resumes the clock, turn 2 corrects the pick and turn 3 changes the word twice.
 */
async function match(
  phones: Page[],
  tv: Page,
  hooks: Partial<Record<Moment, (scene: Scene) => Promise<void>>> = {},
) {
  const turns: Turn[] = [];
  const seats = new Map<Page, number>();
  const scores = new Map<Page, number>(phones.map((p) => [p, 0]));
  const total = phones.length === 3 ? 9 : phones.length === 4 ? 8 : 10;
  for (let n = 1; n <= total; n++) {
    for (const p of phones)
      await expect(panel(p)).toHaveAttribute("data-number", String(n), { timeout: 20000 });
    await expect
      .poll(async () => {
        let acting = 0;
        for (const p of phones) acting += await p.locator(".charades[data-actor=true]").count();
        return acting;
      })
      .toBe(1);
    let actor = phones[0]!;
    for (const p of phones) if ((await panel(p).getAttribute("data-actor")) === "true") actor = p;
    const others = phones.filter((p) => p !== actor);
    for (const p of others) await expect(p.locator(".hold-card")).toHaveCount(0);
    const skipped: string[] = [];
    let word = await read(actor);
    const change = async () => {
      skipped.push(word);
      await actor.locator(".cha-skip").click();
      await expect(actor.locator(".cha-skip")).toContainText(String(2 - skipped.length));
      word = await read(actor);
      expect(skipped).not.toContain(word);
    };
    if (n === 1 || n === 3) {
      await change();
      await expect(others[0]!.locator(".cha-new")).toBeVisible();
    }
    if (n === 3) {
      await change();
      await expect(actor.locator(".cha-skip")).toBeDisabled();
    }
    const scene = { turn: n, actor, others, word };
    await hooks.ready?.(scene);
    await actor.locator(".cha-action").click();
    await inPhase(actor, "act");
    await hooks.act?.(scene);
    const guesser = others[0]!;
    if (n !== 4) {
      await actor.locator(".cha-action").click();
      await inPhase(actor, "credit");
      if (n === 1) {
        await actor.locator(".cha-resume").click();
        await inPhase(actor, "act");
        await actor.locator(".cha-action").click();
        await inPhase(actor, "credit");
      }
      await expect(actor.locator(".cha-names button")).toHaveCount(phones.length - 1);
      await hooks.credit?.(scene);
      await actor
        .locator(".cha-names button")
        .nth(n === 2 ? 1 : 0)
        .click();
    }
    await inPhase(actor, "reveal");
    if (n === 2) {
      // A correction: the second name, then the first.
      await actor.locator(".cha-names button").first().click();
      await expect(actor.locator(".cha-names button").first()).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }
    await expect(tv.locator(".tv-cha-word b")).toHaveText(word, { timeout: 15000 });
    await expect(guesser.locator(".cha-word strong")).toHaveText(word);
    await hooks.reveal?.(scene);
    if (n !== 4) {
      scores.set(guesser, scores.get(guesser)! + 2);
      scores.set(actor, scores.get(actor)! + 1);
    }
    const seat = Number(
      await tv.locator(".tv-cha .tv-standing[data-actor=true]").getAttribute("data-seat"),
    );
    seats.set(actor, seat);
    turns.push({ word, skipped, actor: seat });
  }
  await expect(tv.locator(".tv-win")).toBeVisible({ timeout: 20000 });
  for (const p of phones)
    await expect(p.locator(".match-overlay .duo-button--primary")).toBeVisible();
  // Points are added once, also after a correction.
  for (const [p, seat] of seats)
    await expect(tv.locator(`.tv-cha .tv-standing[data-seat="${seat}"] strong`)).toHaveText(
      String(scores.get(p)),
    );
  expect(new Set(turns.flatMap((t) => [t.word, ...t.skipped])).size).toBe(total + 3);
  return turns;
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

async function open(browser: Browser, page: Page, count: number, locale = "en-US") {
  const phones = [
    page,
    ...(await Promise.all(
      Array.from({ length: count - 1 }, () =>
        browser.newPage({ viewport: { width: 390, height: 844 } }),
      ),
    )),
  ];
  const tv = await browser.newPage({ locale });
  const logs = [...phones, tv].map(listen);
  // Pictures show the settled screen, without a fade or a jump.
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

/** A phone picture at the usual size and at a small common one. */
async function shot(p: Page, name: string) {
  if (!process.env.TV_SHOTS) return;
  await capture(p, "phone-charades-" + name);
  await p.setViewportSize({ width: 360, height: 740 });
  await capture(p, "phone-charades-" + name + "-360");
  await p.setViewportSize({ width: 390, height: 844 });
}

test("Charades needs three; three phones in three languages and a TV keep the word", async ({
  page,
  browser,
}) => {
  test.setTimeout(420000);
  const { phones, tv, logs } = await open(browser, page, 3);
  const [host, spanish, portuguese] = phones as [Page, Page, Page];
  if (process.env.THEME_ROOMS === "1") await Promise.all(phones.map(selectLook));
  const link = await create(host);
  await enter(host, spanish, link);
  await tile(host, game).click();
  await expect(host.getByText("Charades needs at least 3 players online.")).toBeVisible();
  await enter(host, portuguese, link);
  await speakIn(spanish, "es");
  await speakIn(portuguese, "pt-BR");
  await connect(tv, host);
  await tile(host, game).click();
  await expect(host.locator(".word-language select")).toHaveValue("en");
  await host.locator(".word-language select").selectOption("es");
  await expect(spanish.locator(".word-language")).toHaveText("Palabras: Español");
  await expect(portuguese.locator(".word-language")).toHaveText("Palavras: Español");
  await shot(host, "ready-panel");
  const from = logs.map((log) => log.length);
  for (const p of phones) await p.locator(".ready-panel .duo-button--primary").click();

  const turns = await match(phones, tv, {
    ready: async ({ turn, actor, others }) => {
      if (turn !== 1 && turn !== 2) return;
      await expect(tv.locator(".tv-cha-body h3")).toBeVisible();
      await shot(actor, "actor-ready-" + turn);
      await shot(others[0]!, "guesser-ready-" + turn);
      await capture(tv, "charades-ready-" + turn);
      if (turn === 1 && process.env.TV_SHOTS) {
        await actor.locator(".hold-card button").hover();
        await actor.mouse.down();
        await expect(actor.locator(".hold-line")).toBeVisible();
        await shot(actor, "card");
        await actor.mouse.up();
        await expect(actor.locator(".hold-line")).toHaveCount(0);
      }
    },
    act: async ({ turn, actor, others, word }) => {
      if (turn !== 1 && turn !== 2) return;
      await shot(actor, "actor-" + turn);
      await shot(others[0]!, "guesser-" + turn);
      await shot(others[1]!, "guesser-b-" + turn);
      await capture(tv, "charades-acting-" + turn);
      if (turn === 1) {
        // A reload brings the actor's card back.
        await actor.reload();
        await expect(actor.locator(".hold-card")).toBeVisible({ timeout: 15000 });
        expect(await read(actor)).toBe(word);
      }
    },
    credit: async ({ turn, actor, others }) => {
      if (turn !== 1 && turn !== 2) return;
      await shot(actor, "credit-" + turn);
      await shot(others[0]!, "choosing-" + turn);
      await capture(tv, "charades-credit-" + turn);
    },
    reveal: async ({ turn, actor, others }) => {
      if (turn !== 1 && turn !== 2) return;
      await shot(actor, "actor-reveal-" + turn);
      await shot(others[0]!, "reveal-" + turn);
      await shot(others[1]!, "reveal-b-" + turn);
      await capture(tv, "charades-reveal-" + turn);
    },
  });
  await tvSizes(tv, "charades-result");
  await Promise.all(phones.map((p, i) => capture(p, "phone-charades-result-" + i)));
  // The result card closes to show the final scores underneath.
  if (process.env.TV_SHOTS)
    for (const [i, p] of phones.entries()) {
      await p.locator(".match-overlay").evaluate((el) => (el.style.visibility = "hidden"));
      await shot(p, "final-" + i);
      await p.locator(".match-overlay").evaluate((el) => (el.style.visibility = ""));
    }
  secrets(logs, from, 3, turns);
  if (process.env.THEME_ROOMS === "1") await inspectLooks(phones, game);

  const again = logs.map((log) => log.length);
  for (const p of phones) await p.locator(".match-overlay .duo-button--primary").click();
  await expect(tv.locator(".tv-cha")).toHaveAttribute("data-number", "1", { timeout: 15000 });
  await expect(panel(host)).toHaveAttribute("data-number", "1");
  expect(logs[3]!.slice(again[3]).some((f) => f.view?.word)).toBe(false);
  await watching(browser, host, link, ".cha-watching");
  await Promise.all([spanish, portuguese, tv].map((p) => p.close()));
});

test("Charades plays ten turns with five phones, a TV, long names and high scores", async ({
  page,
  browser,
}) => {
  test.setTimeout(420000);
  const { phones, tv, logs } = await open(browser, page, 5, "pt-BR");
  let high = false;
  await Promise.all(
    [...phones, tv].map((p) =>
      p.routeWebSocket(/\/signal/, (socket) => {
        socket.connectToServer().onMessage((raw) => {
          if (raw === "pong") return socket.send(raw);
          const message = JSON.parse(String(raw));
          const view = message.table?.view ?? message.contest?.view;
          // Two-digit scores, to check that nothing is cut.
          if (high && view?.game === game)
            for (const row of view.rows) row.points = Math.min(20, row.points + 10);
          // The longest category title.
          if (view?.game === game) view.category = "moments";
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
  const fits = async (p: Page, name: string) => {
    for (const size of [
      { width: 320, height: 568 },
      { width: 360, height: 740 },
      { width: 390, height: 844 },
    ]) {
      await p.setViewportSize(size);
      expect(
        await panel(p).evaluate((root) => ({
          wide: root.scrollWidth > root.clientWidth + 1,
          small: [...root.querySelectorAll("button")]
            .filter((b) => b.getClientRects().length && b.getBoundingClientRect().height < 44)
            .map((b) => b.className),
          action:
            (root.querySelector(".cha-action")?.getBoundingClientRect().bottom ?? 0) > innerHeight,
        })),
      ).toEqual({ wide: false, small: [], action: false });
      await capture(p, "phone-charades-five-" + name + "-" + size.width);
    }
  };
  /** The Portuguese title, a changed word and the longest name all stay apart and in sight. */
  const roomy = async () => {
    await expect(tv.locator(".tv-cha-new")).toBeVisible();
    for (const width of [1920, 1280]) {
      await tv.setViewportSize({ width, height: (width * 9) / 16 });
      await tv.evaluate(() => document.fonts.ready);
      expect(
        await tv.locator(".tv-cha-stage").evaluate((stage) => {
          const box = (selector: string) => stage.querySelector(selector)!.getBoundingClientRect();
          const title = stage.querySelector("h2")!;
          const body = stage.querySelector(".tv-cha-body")!;
          return {
            lines: Math.round(
              title.clientHeight / Number.parseFloat(getComputedStyle(title).lineHeight),
            ),
            overlap: box(".tv-cha-ring").top < box(".tv-cha-head").bottom,
            overflow: body.scrollHeight > body.clientHeight + 1,
            below: box("h3").bottom > innerHeight * 0.95,
          };
        }),
      ).toEqual({ lines: 1, overlap: false, overflow: false, below: false });
    }
    await capture(tv, "charades-five-moments");
    await tv.setViewportSize({ width: 1280, height: 720 });
  };
  const turns = await match(phones, tv, {
    ready: async ({ turn, actor, others }) => {
      if (turn === 3) await roomy();
      if (turn !== 5) return;
      await fits(actor, "actor-ready");
      await fits(others[0]!, "guesser-ready");
    },
    act: async ({ turn, actor, others }) => {
      if (turn !== 5) return;
      high = true;
      await fits(actor, "actor-act");
      await fits(others[0]!, "guesser-act");
      await capture(tv, "charades-five-acting");
    },
    credit: async ({ turn, actor }) => {
      if (turn === 5) await fits(actor, "credit");
    },
    reveal: async ({ turn, actor, others }) => {
      if (turn !== 5) return;
      await fits(actor, "actor-reveal");
      await fits(others[0]!, "reveal");
      await tvSizes(tv, "charades-five-reveal");
      // The longest word and guesser's name still leave the category in sight.
      await tv.locator(".tv-cha-word").evaluate((el) => {
        el.setAttribute("data-long", "true");
        el.querySelector("b")!.textContent = "Wwwwwwwwwww wwwwwwwwwwww";
      });
      expect(
        await tv.locator(".tv-cha-body").evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
      ).toBe(true);
      await capture(tv, "charades-longest");
      high = false;
    },
  });
  await tvSizes(tv, "charades-five-result");
  secrets(logs, from, 5, turns);
  if (process.env.THEME_ROOMS === "1") await inspectLooks(phones, game);
  await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
});
