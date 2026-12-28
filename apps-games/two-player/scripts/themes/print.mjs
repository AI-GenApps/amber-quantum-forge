import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const out = process.env.THEME_OUT || "test-results/themes";
const rows = JSON.parse(readFileSync(resolve(out, "coverage.json"), "utf8"));
const games = [...new Set(rows.filter((row) => row.status === "review").map((row) => row.slug))];
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ offline: true });
  await page.goto(pathToFileURL(resolve(out, "index.html")).href);
  await page.evaluate((games) => {
    const images = new Map(
      Array.from(document.querySelectorAll("button[data-frame]"), (button) => [
        button.dataset.frame,
        button.querySelector("img").src,
      ]),
    );
    const pages = [];
    for (const game of games)
      for (const width of [360, 390]) {
        const tiles = ["pop", "rush", "club", "puff", "byte"].map((theme) => {
          const key = theme + "-" + game;
          const cover = images.get(key + ".svg");
          const board = images.get(key + "-" + width + ".png");
          if (!cover || !board) throw Error("Incomplete comparison for " + key);
          return `<article><b>${theme}</b><img class="cover" src="${cover}"><img src="${board}"></article>`;
        });
        pages.push(
          `<section><header><strong>${game.replaceAll("-", " ")}</strong><span>Thumbfoolery &nbsp; / &nbsp; ${width} × ${width === 360 ? 740 : 844} &nbsp; / &nbsp; ${pages.length + 1}</span></header><main>${tiles.join("")}</main></section>`,
        );
      }
    document.head.innerHTML = `<style>@page{size:A4 landscape;margin:10mm}body{margin:0;font:15px system-ui;color:#302741}section{break-before:page}header{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px}strong{font-size:26px;text-transform:capitalize}main{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}article{text-align:center;text-transform:capitalize}img{width:100%;display:block;border-radius:10px}.cover{width:135px;margin:12px auto 16px}</style>`;
    document.body.innerHTML = pages.join("");
    return Promise.all(Array.from(document.images, (img) => img.decode()));
  }, games);
  await page.pdf({
    path: resolve(out, "theme-review.pdf"),
    preferCSSPageSize: true,
    printBackground: true,
  });
} finally {
  await browser.close();
}
