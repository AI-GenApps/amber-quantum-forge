import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { pairGames, tables } from "@repo/duo-protocol/games";
import { expect, it } from "vitest";
import { ROOM_GAMES as CATALOG, loadGame } from "../../two-player-shared/src/catalog";

it("inventories each loaded game and its current renderer", async () => {
  const folder = "../../tasks/epics/41-five-themes/";
  const rows = [
    "id,slug,family,bot,renderer,orientation,private,multiplayer,art,hardcodedPaint,themeReferences,batch,owner,fixtures",
  ];
  const batches = new Map<string, string[]>();
  for (let n = 1; n <= 8; n++) {
    for (const line of readFileSync(folder + "wave-" + String(n).padStart(2, "0") + ".csv", "utf8")
      .trim()
      .split("\n")
      .slice(1)) {
      const [, batch, id, , slug, , , theme] = line.split(",");
      if (!slug || !batch || !theme) throw Error(line);
      const key = id + "-" + slug;
      batches.set(key, [...(batches.get(key) ?? []), batch + theme]);
    }
  }
  for (const entry of CATALOG) {
    const { id, slug, archetype, hasBot } = entry;
    const key = id + "-" + slug;
    const mod = entry.roomOnly ? null : await loadGame(entry);
    if (mod) expect(mod.core.id).toBe(key);
    const group = batches.get(key);
    if (!group) throw Error(key + " requires five tracker entries");
    expect(group?.length, key).toBe(5);
    const text = readdirSync("../two-player-shared/src/games/" + key, { recursive: true })
      .filter((f) => /\.(tsx?|css)$/.test(String(f)))
      .map((f) => "../two-player-shared/src/games/" + key + "/" + f)
      .filter((f) => !f.includes("test"))
      .map((f) => readFileSync(f, "utf8"))
      .join("\n");
    const refs = [
      ["svg", /<svg|<path/],
      ["canvas", /canvas|getContext/],
      ["image", /\.webp|\.png|<img/],
      ["font", /font/],
    ] as const;
    const room = pairGames.some((g) => g === slug)
      ? "pair+room"
      : tables.some((g) => g === slug) || entry.roomOnly || slug === "snakes-ladders"
        ? "room"
        : "local";
    rows.push(
      [
        id,
        slug,
        archetype,
        hasBot,
        !mod ? "room" : mod.FullTable ? "full" : mod.Table ? "seat+table" : "seat",
        !mod ? "room" : mod.FullTable ? "shared" : "opposed",
        !!mod?.core.passDevice ||
          slug === "sketch-guess" ||
          slug === "quiz-night" ||
          slug === "impostor" ||
          slug === "charades" ||
          slug === "crazy-eights" ||
          slug === "housie" ||
          slug === "poker",
        room,
        ["dom", ...refs.filter(([, rx]) => rx.test(text)).map(([k]) => k)].join("+"),
        text.match(/#[a-f0-9]{3,8}\b|fillStyle|strokeStyle/gi)?.length ?? 0,
        text.match(/PALETTE|--duo-/g)?.length ?? 0,
        group?.[0]?.slice(0, 5),
        "unassigned",
        "ready+active+pause+result",
      ].join(","),
    );
  }
  if (process.env.THEME_INVENTORY) writeFileSync(folder + "inventory.csv", rows.join("\n") + "\n");
}, 30000);
