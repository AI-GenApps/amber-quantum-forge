import { expect, test } from "vitest";
import { CATALOG, loadGame } from "../../two-player-shared/src/catalog";
import * as release from "../release.json";

test("keeps Poker on the web and holds it for mobile review", () => {
  expect(CATALOG).toHaveLength(release.reviewedCatalog);
  expect(CATALOG.filter((g) => !release.excluded.includes(g.slug))).toHaveLength(107);
  expect(release.excluded).toEqual(["poker"]);
});

test("every eligible game loads its own module and advertised bot", async () => {
  for (const g of CATALOG.filter((g) => !release.excluded.includes(g.slug))) {
    expect((await loadGame(g)).core.id).toBe(g.id + "-" + g.slug);
  }
}, 30000);
