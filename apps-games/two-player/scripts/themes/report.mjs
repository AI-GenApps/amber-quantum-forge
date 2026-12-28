import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";

const out = process.env.THEME_OUT || "test-results/themes";
mkdirSync(out, { recursive: true });
const ids = ["pop", "rush", "club", "puff", "byte"];
const inventory = readFileSync("../../tasks/epics/41-five-themes/inventory.csv", "utf8")
  .trim()
  .split("\n")
  .slice(1);
const evidence = [];
function inline(file) {
  const mime = file.endsWith(".svg") ? "svg+xml" : "png";
  return "data:image/" + mime + ";base64," + readFileSync(out + "/" + file).toString("base64");
}
const link = (file, label) =>
  existsSync(out + "/" + file)
    ? `<button type="button" data-frame="${file}" aria-label="View ${file}">${label}<img hidden alt="" src="${inline(file)}"></button>`
    : "";
const rows = inventory
  .map((row) => {
    const [id, slug, family, , , , , , , , , batch] = row.split(",");
    const cells = ids
      .map((theme) => {
        const base =
          "../two-player-shared/src/games/" + id + "-" + slug + "/artwork/" + theme + "/";
        const key = theme + "-" + slug;
        const cover = base + "cover.svg";
        const frames = ["ready", "360", "390", "pause", "result"].filter((state) =>
          existsSync(out + "/" + key + "-" + state + ".png"),
        );
        const status = !existsSync(cover)
          ? "backlog"
          : frames.includes("360") && frames.includes("390")
            ? "review"
            : "missing";
        const hash = createHash("sha256");
        if (existsSync(cover)) {
          for (const file of readdirSync(base).sort()) hash.update(readFileSync(base + file));
          for (const file of ["table.css", "games.css", "shell.css", "tokens.ts"])
            hash.update(readFileSync("../two-player-shared/src/themes/" + file));
          copyFileSync(cover, out + "/" + key + ".svg");
        }
        if (batch >= "05" && existsSync(cover))
          for (const file of ["arcade.css", "Arena.tsx"])
            hash.update(readFileSync("../two-player-shared/src/themes/" + file));
        const revision = existsSync(cover) ? hash.digest("hex") : "";
        evidence.push({
          id,
          slug,
          family,
          batch,
          theme,
          status,
          frames: frames.join("+"),
          revision,
          approval: "pending",
        });
        return status === "backlog"
          ? "<td>—</td>"
          : `<td><button type="button" data-frame="${key}.svg"><img alt="${theme} ${slug}" src="${inline(key + ".svg")}"></button><br>${status} · ${revision.slice(0, 7)}<br>${frames.map((f) => link(key + "-" + f + ".png", f)).join(" ")}</td>`;
      })
      .join("");
    return `<tr data-status="${cells.includes("missing") ? "missing" : cells.includes("review") ? "review" : "backlog"}"><th>${slug}<br><small>${family} · ${batch}</small></th>${cells}</tr>`;
  })
  .join("");
writeFileSync(out + "/coverage.json", JSON.stringify(evidence, null, 2));
writeFileSync(
  out + "/coverage.csv",
  [Object.keys(evidence[0]).join(","), ...evidence.map((r) => Object.values(r).join(","))].join(
    "\n",
  ) + "\n",
);
writeFileSync(
  out + "/index.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Thumbfoolery · Artwork review</title>
<style>body{margin:2%;color:#272034;background:#fff7e2;font:16px system-ui}table{width:100%;border-spacing:4px;table-layout:fixed;min-width:655px}td,th{overflow-wrap:anywhere;font-size:14px}td button:has(img:not([hidden])){width:100%}input,select{background:white;color:#282338}th,td{padding:5px;text-align:center;background:white;border-radius:10px}thead th{position:sticky;top:0;background:#272034;color:white;text-transform:capitalize}button{border:none;background:none;cursor:pointer;font:inherit;color:#5532a0;text-decoration:underline;padding:4px}thead button{color:#ffdc70}img{width:100%;max-width:175px;border-radius:8px}input,select{margin:4px;padding:10px;font:inherit}small{font-weight:400}.grid{overflow:auto;max-height:1160px}dialog{border:none;border-radius:16px;max-width:92%;padding:12px}dialog img{width:auto;display:block;max-height:700px;max-width:100%;margin:auto}dialog::backdrop{background:#151023bb}dialog button{float:right}dialog p{margin:4px 0 12px;font-weight:bold}</style>
<h1>Thumbfoolery · Artwork review</h1><p>${evidence.filter((e) => e.status === "review").length} of ${evidence.length} treatments captured at both phone sizes. All await approval. Select a cover or frame to enlarge it.</p>
<input placeholder="Game, family or batch" aria-label="Filter"><select aria-label="Status"><option value="">All games</option><option selected value="review">Awaiting review</option><option value="missing">Missing captures</option><option value="backlog">Backlog</option></select>
<div class="grid"><table><thead><tr><th>Game</th>${ids.map((t) => `<th>${t}<br>${link(t + "-home.png", "Home")} ${link(t + "-settings.png", "Settings")}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>
<dialog><form method="dialog"><button>Close</button></form><p></p><img alt="Selected frame"></dialog>
<script>function filter(){for(const tr of document.querySelectorAll("tbody tr"))tr.hidden=!tr.dataset.status.includes(document.querySelector("select").value)||!tr.firstChild.textContent.toLowerCase().includes(document.querySelector("input").value.toLowerCase())}document.oninput=filter;filter()
const viewer=document.querySelector("dialog")
for(const button of document.querySelectorAll("[data-frame]"))button.onclick=()=>{viewer.querySelector("p").textContent=button.dataset.frame.replace(/\\.[a-z]+$/,"").replaceAll("-"," ");viewer.querySelector("img").src=button.querySelector("img").src;viewer.showModal()}
</script></html>`,
);
const games = [...new Set(evidence.filter((e) => e.status === "review").map((e) => e.slug))];
const section = games
  .map(
    (slug) =>
      `<section><strong>${slug.replaceAll("-", " ")}</strong><div>${ids.map((theme) => `<img alt="${theme} ${slug}" src="${inline(theme + "-" + slug + ".svg")}">`).join("")}</div></section>`,
  )
  .join("");
writeFileSync(
  out + "/covers.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Five appearances</title><style>body{margin:0;color:var(--foreground, #282338);font:14px system-ui}div,header{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;text-align:center;text-transform:capitalize}header{position:sticky;top:0;padding:8px 0;background:var(--card,#fff);border-radius:var(--radius,8px)}strong{display:block;text-transform:capitalize;margin:14px 0 6px}img{width:100%;border-radius:var(--radius,9px)}</style><header>${ids.map((id) => "<b>" + id + "</b>").join("")}</header>${section}</html>`,
);
