// UI audit: node scripts/audit-shots.cjs <width> <height> <workers> <outDir>, with vite already serving on PORT.
const fs = require("fs");
const { chromium } = require("@playwright/test");
const [, , W, H, N, out] = process.argv;
fs.mkdirSync(out, { recursive: true });
const URL_ = "http://127.0.0.1:" + (process.env.PORT || 4077);
const audit = () => {
  const r = { small: [], tiny: [], off: [], clip: [] };
  const vw = innerWidth,
    vh = innerHeight;
  const id = (e) =>
    (e.getAttribute("data-testid") || e.getAttribute("class") || e.tagName).toString().slice(0, 40);
  for (const e of document.querySelectorAll("#app *, body > * *")) {
    const b = e.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    const s = getComputedStyle(e);
    if (s.visibility === "hidden" || +s.opacity === 0) continue;
    const txt = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const act = e.matches("button,[role=button],input,a[href]");
    if (act && Math.min(b.width, b.height) < 44)
      r.small.push(`${id(e)} ${Math.round(b.width)}x${Math.round(b.height)}`);
    if (txt) {
      const svg = e instanceof SVGElement;
      // SVG text is sized in viewBox units: the on-screen size is the font size times the drawing's scale.
      const m = svg ? e.getScreenCTM?.() : null;
      const px = parseFloat(s.fontSize) * (m ? Math.hypot(m.a, m.b) : 1);
      if (px < 11.95)
        r.tiny.push(`${id(e)} ${px.toFixed(1)}px "${e.textContent.trim().slice(0, 20)}"`);
      if (!svg && s.overflow !== "visible" && e.scrollWidth > e.clientWidth + 1)
        r.clip.push(`${id(e)} "${e.textContent.trim().slice(0, 30)}"`);
    }
    if ((txt || act) && (b.right > vw + 1 || b.left < -1 || b.bottom > vh + 1 || b.top < -1))
      r.off.push(`${id(e)} [${[b.left, b.top, b.right, b.bottom].map(Math.round)}]`);
  }
  for (const k in r) r[k] = [...new Set(r[k])].slice(0, 8);
  const sc = document.scrollingElement;
  r.scroll = sc.scrollHeight > vh + 1 || sc.scrollWidth > vw + 1;
  return r;
};
(async () => {
  const br = await chromium.launch();
  const res = {},
    errs = {};
  const ctx = () =>
    br.newContext({
      viewport: { width: +W, height: +H },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
    });
  const c0 = await ctx(),
    p0 = await c0.newPage();
  await p0.goto(URL_);
  await p0.locator("[data-game]").first().waitFor();
  const games = await p0.$$eval("[data-testid='catalog'] [data-game]", (e) =>
    e.map((x) => x.dataset.game),
  );
  await p0.screenshot({ path: out + "/_home.png" });
  res._home = await p0.evaluate(audit);
  await p0.getByTestId("open-settings").click();
  await p0.waitForTimeout(400);
  await p0.screenshot({ path: out + "/_settings.png" });
  res._settings = await p0.evaluate(audit);
  await c0.close();
  let i = 0;
  await Promise.all(
    [...Array(+N)].map(async () => {
      while (i < games.length) {
        const g = games[i++];
        const c = await ctx(),
          p = await c.newPage();
        p.on("pageerror", (e) => {
          errs[g] ??= [];
          errs[g].push(e.message);
        });
        try {
          await p.goto(URL_);
          await p.locator(`[data-game='${g}'] button.catalog__open`).click({ timeout: 20000 });
          await p.getByTestId("pregame-title").waitFor();
          const card = await p.evaluate(audit);
          await p.screenshot({ path: `${out}/${g}-card.png` });
          await p.getByTestId("mode-friend").click();
          await p.getByTestId("start").click();
          await p
            .locator("[data-testid='match'][data-phase='playing']")
            .waitFor({ timeout: 20000 });
          await p.waitForTimeout(1500);
          await p.screenshot({ path: `${out}/${g}-play.png` });
          res[g] = { card, play: await p.evaluate(audit) };
        } catch (e) {
          res[g] = { error: e.message.split("\n")[0] };
        }
        await c.close();
      }
    }),
  );
  fs.writeFileSync(out + "/metrics.json", JSON.stringify({ games, res, errs }, null, 1));
  await br.close();
  console.log(
    W + "x" + H,
    games.length,
    "games; failed:",
    Object.values(res).filter((x) => x.error).length,
    "pageerrors:",
    Object.keys(errs).length,
  );
})();
