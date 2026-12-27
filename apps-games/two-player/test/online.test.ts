import { expect, it } from "vitest";
import { CATALOG, loadGame } from "../src/catalog";
import { enabled } from "../src/online/flags";

it("keeps all games local by default, including shared tables", async () => {
  const rows = await Promise.all(
    CATALOG.map(async (entry) => {
      const { core, Table, FullTable } = await loadGame(entry);
      expect(enabled(entry.slug, "")).toBe(false);
      if (FullTable || Table || core.passDevice)
        expect(enabled(entry.slug, entry.slug)).toBe(false);
      return [
        entry.id,
        entry.slug,
        core.kind,
        entry.archetype,
        entry.minTouchPoints,
        core.passDevice ? "handoff" : "public-or-review",
        FullTable ? "full" : Table ? "table" : "seat",
      ].join(" ");
    }),
  );
  expect(rows.join("\n")).toMatchSnapshot();
}, 30000);
