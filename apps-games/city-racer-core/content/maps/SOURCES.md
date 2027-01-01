# Sources of the `lower-manhattan` files

`lower-manhattan.json` (Harbor Loop), `lower-manhattan-hudson-run.json` and `lower-manhattan-seaport-dash.json` are made from the same two downloads and differ in their circuit.

Area asked for: latitude 40.7000 to 40.7135, longitude -74.0190 to -74.0015. Both read on 2027-01-01.

## Streets, parks, piers and shoreline

- OpenStreetMap through the Overpass API (`https://overpass-api.de/api/interpreter`). Snapshot time in the reply: 2027-01-01T09:42:59Z.
- Query (`OVERPASS_QUERY` in `tool/map/download.ts`): ways with `highway`, `leisure=park`, `natural=coastline` or `man_made=pier` inside the area, `out geom tags`.
- Licence: Open Database License 1.0. Credit: "© OpenStreetMap contributors", with a link to openstreetmap.org/copyright.

## Building footprints and heights

- "BUILDING" footprints, NYC Open Data dataset `5zhs-2jue`, City of New York, Office of Technology and Innovation (`https://data.cityofnewyork.us/d/5zhs-2jue`). Rows last updated 2026-12-29.
- GeoJSON with a `within_box` filter on the area (`BUILDINGS_URL` in `tool/map/download.ts`). The read used here returned 608 records.
- Terms: NYC Open Data terms of use (`https://opendata.cityofnewyork.us/overview/#termsofuse`). The City makes no promise about accuracy and does not endorse this game.

## The map files

Made from both, so they are offered under the Open Database License 1.0. The raw files are not committed.

Changed from the sources: outlines simplified; heights under 2.5 m guessed from neighbours; footprints under 12 m² dropped; road widths set by road class and lane count; paving, kerbs, markings and shade generated; the raised highway drawn as one deck, moved off the circuit. Hudson Run leaves out the footbridge over Trinity Place, which the city's data holds as a building.

Trees and lamps are decoration placed by rule. They are not surveyed positions.

## Rebuilding

From the repository root:

```bash
bun run --filter @city-racer/core map:build -- --buildings <bld.json> --streets <osm.json> [--route hudson-run]
```

`--route` is `harbor-loop` when left out. Paths must be absolute, because the script runs in the package folder. `--preview <file.svg>` draws a top view. `--download <folder>` fetches both sources fresh. The same input gives the same bytes.
