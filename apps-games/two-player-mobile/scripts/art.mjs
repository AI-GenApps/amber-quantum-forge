import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage();
const res = "android/app/src/main/res/";
const icons = "ios/App/App/Assets.xcassets/";
async function draw(path, kind = "icon", w, h) {
  if (!w) {
    const png = readFileSync(path);
    w = png.readUInt32BE(16);
    h = png.readUInt32BE(20);
  }
  const url = await page.evaluate(
    ({ kind, w, h }) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const c = canvas.getContext("2d", { alpha: kind === "foreground" || kind === "round" });
      if (kind === "round") {
        c.beginPath();
        c.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
        c.clip();
      }
      const gradient = c.createLinearGradient(0, 0, w, h);
      gradient.addColorStop(0, "#343866");
      gradient.addColorStop(1, "#14162b");
      c.fillStyle = kind === "splash" ? "#14162b" : gradient;
      if (kind !== "foreground") c.fillRect(0, 0, w, h);
      if (kind === "feature") {
        c.fillStyle = "#fff6d8";
        c.font = "900 74px sans-serif";
        c.fillText("Thumb", 425, 235);
        c.fillStyle = "#ffdc76";
        c.fillText("foolery", 425, 312);
        c.fillStyle = "#87efd3";
        c.font = "bold 25px sans-serif";
        c.fillText("ONE PHONE OR A ROOM FULL", 427, 375);
      }
      c.translate(kind === "feature" ? 235 : w / 2, h / 2);
      const size =
        (Math.min(w, h) * ({ splash: 0.28, foreground: 0.62, feature: 0.75 }[kind] ?? 1)) / 100;
      c.scale(size, size);
      function tile(x, y, a, color, cross) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.beginPath();
        c.roundRect(-22, -25, 44, 50, 10);
        c.fillStyle = color;
        c.shadowColor = "#090c2299";
        c.shadowBlur = 4 * size;
        c.shadowOffsetY = 3 * size;
        c.fill();
        c.shadowColor = "transparent";
        c.strokeStyle = "#181932";
        c.lineCap = "round";
        c.lineWidth = 6.5;
        c.beginPath();
        if (cross) {
          c.moveTo(-9, -9);
          c.lineTo(9, 9);
          c.moveTo(9, -9);
          c.lineTo(-9, 9);
        } else c.arc(0, 0, 11, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      tile(-16, -7, -0.26, "#ffdc76", true);
      tile(16, 7, 0.2, "#7deaca", false);
      c.fillStyle = "#ff8997";
      for (const [x, y] of [
        [22, -31],
        [-24, 32],
      ]) {
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? 3 : 9;
          c.lineTo(x + r * Math.sin((i * Math.PI) / 4), y + r * Math.cos((i * Math.PI) / 4));
        }
        c.fill();
      }
      if (w === 1024) {
        document.body.style.margin = "0";
        document.body.replaceChildren(canvas);
      }
      return canvas.toDataURL();
    },
    { kind, w, h },
  );
  if (w === 1024) {
    await page.locator("canvas").screenshot({ path });
    return;
  }
  writeFileSync(path, Buffer.from(url.split(",")[1], "base64"));
}
try {
  await draw("store-assets/feature.png", "feature", 1024, 500);
  await draw("store-assets/icon.png", "icon", 512, 512);
  await draw(icons + "AppIcon.appiconset/AppIcon-512@2x.png");
  for (const file of readdirSync(icons + "Splash.imageset"))
    if (file.endsWith(".png")) await draw(icons + "Splash.imageset/" + file, "splash");
  for (const file of readdirSync(res, { recursive: true }))
    if (file.endsWith(".png"))
      await draw(
        res + file,
        file.includes("splash")
          ? "splash"
          : file.includes("foreground")
            ? "foreground"
            : file.includes("round")
              ? "round"
              : "icon",
      );
} finally {
  await browser.close();
}
