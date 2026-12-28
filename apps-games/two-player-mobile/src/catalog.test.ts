import { expect, test } from "vitest";
import { CATALOG } from "../../two-player-shared/src/catalog";
import release from "../release.json";

test("keeps Poker on the web and holds it for mobile review", () => {
  expect(CATALOG).toHaveLength(release.reviewedCatalog);
  expect(CATALOG.filter((g) => !release.excluded.includes(g.slug))).toHaveLength(103);
  expect(release.excluded).toEqual(["poker"]);
});
