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
const link = (file, label) =>
  existsSync(out + "/" + file) ? `<a href="${file}">${label}</a>` : "";
const rows = inventory
  .map((row) => {
    const [id, slug, family, , , , , , , , , batch] = row.split(",");
    const cells = ids
      .map((theme) => {
        const base = "src/games/" + id + "-" + slug + "/artwork/" + theme + "/";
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
            hash.update(readFileSync("src/themes/" + file));
          copyFileSync(cover, out + "/" + key + ".svg");
        }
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
          : `<td><a href="${key}.svg"><img alt="${theme} ${slug}" loading="lazy" src="${key}.svg"></a><br>${status} · ${revision.slice(0, 7)}<br>${frames.map((f) => link(key + "-" + f + ".png", f)).join(" ")}</td>`;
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
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Thumbfoolery · Pilot review</title>
<style>body{margin:3vw;background:#fff7e2;color:#272034;font:16px system-ui}table{width:100%;border-spacing:6px}th,td{padding:10px;text-align:center;background:white;border-radius:10px}thead th{position:sticky;top:0;background:#272034;color:white}a{color:#6941bf}img{width:min(13vw,165px);border-radius:8px}input,select{padding:10px;font:inherit}small{font-weight:400}</style>
<h1>Thumbfoolery · Pilot review</h1><p>${evidence.filter((e) => e.status === "review").length} of ${evidence.length} treatments captured at both phone sizes. All await approval. Open a cover or frame to inspect it.</p>
<input placeholder="Game, family or batch" aria-label="Filter"><select aria-label="Status"><option value="">All games</option><option selected value="review">Awaiting review</option><option value="missing">Missing captures</option><option value="backlog">Backlog</option></select>
<table><thead><tr><th>Game</th>${ids.map((t) => `<th>${t}<br>${link(t + "-home.png", "Home")} ${link(t + "-settings.png", "Settings")}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
<script>function filter(){for(const tr of document.querySelectorAll("tbody tr"))tr.hidden=!tr.dataset.status.includes(document.querySelector("select").value)||!tr.firstChild.textContent.toLowerCase().includes(document.querySelector("input").value.toLowerCase())}document.oninput=filter;filter()</script>`.replace(
    "a{color:#6941bf}",
    "a{color:#6941bf}thead a{color:#ffdc70}",
  ),
);
