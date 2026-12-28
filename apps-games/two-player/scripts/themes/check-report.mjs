import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const out = process.env.THEME_OUT || "test-results/themes";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ offline: true });
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  for (const filename of ["index.html", "covers.html"]) {
    await page.goto(pathToFileURL(resolve(out, filename)).href);
    const count = await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll("img[src]"));
      await Promise.all(imgs.map((img) => img.decode()));
      if (!imgs.every((img) => img.src.startsWith("data:image/") && img.naturalWidth > 0))
        throw Error("Images must be embedded and decodable");
      return imgs.length;
    });
    console.log(filename, count, "embedded images decoded offline");
    assert(count > 0);
    if (filename === "index.html") {
      const opened = await page.evaluate(async () => {
        const dialog = document.querySelector("dialog");
        const img = dialog.querySelector("img");
        const buttons = document.querySelectorAll("button[data-frame]");
        for (const button of buttons) {
          button.click();
          await img.decode();
          if (!dialog.open || img.src !== button.querySelector("img").src)
            throw Error(button.dataset.frame);
          dialog.close();
        }
        return buttons.length;
      });
      assert.equal(opened, count);
    }
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
