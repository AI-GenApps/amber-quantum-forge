import { readFileSync } from "node:fs";
import { components, toRaster } from "/Users/ashutosh/Dev/W3DevMobile/aqf-wt/merge-tide-tiles/apps-games/tide-tiles/scripts/art-alpha";
for (const f of process.argv.slice(2)) {
  const r = await toRaster(readFileSync(f));
  const { boxes } = components(r);
  const big = Math.max(...boxes.map((b) => b.area));
  console.log(f.split("/").slice(-2).join("/"), `${r.width}x${r.height}`, "components", boxes.length,
    boxes.map((b) => `${b.left},${b.top} ${b.width}x${b.height} a=${b.area}`).filter((_, i) => boxes[i]!.area > big * 0.001 || boxes.length < 12).join(" | "));
}
