/**
 * Builds the map file from the two raw sources.
 *
 *   bun run tool/build-map.ts --buildings <bld.json> --streets <osm.json> [--out <file>] [--preview <file.svg>]
 *   bun run tool/build-map.ts --download <folder>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import { buildMap } from "./map/build";
import { LOWER_MANHATTAN } from "./map/config";
import { download } from "./map/download";
import { preview } from "./map/preview";
import { serialise } from "./map/write";

const { values } = parseArgs({
  options: {
    buildings: { type: "string" },
    streets: { type: "string" },
    out: { type: "string" },
    preview: { type: "string" },
    download: { type: "string" },
  },
});

if (values.download) {
  await download(values.download);
  console.log(`saved bld.json and osm.json in ${values.download}`);
} else {
  if (!values.buildings || !values.streets) {
    console.error("usage: build-map --buildings <bld.json> --streets <osm.json>");
    process.exit(1);
  }
  const map = buildMap(
    readFileSync(values.buildings, "utf8"),
    readFileSync(values.streets, "utf8"),
    LOWER_MANHATTAN,
  );
  const text = serialise(map);
  const out = values.out
    ? resolve(values.out)
    : join(import.meta.dirname, "..", "content", "maps", `${map.id}.json`);
  writeFileSync(out, text);
  if (values.preview) writeFileSync(values.preview, preview(map));
  const triangles = Object.entries(map.surfaces)
    .map(([kind, { tri }]) => `${kind} ${tri.length / 3}`)
    .join(", ");
  console.log(`${out}`);
  console.log(`${text.length} bytes, ${gzipSync(text).length} gzipped`);
  console.log(`${map.buildings.length} buildings; triangles: ${triangles}`);
  console.log(`${map.trees.length / 3} trees, ${map.lamps.length / 2} lamps`);
}
