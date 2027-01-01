/** Fetches fresh copies of both sources. A build never does this on its own. */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const AGENT = "map-build/1.0";
const [SOUTH, WEST, NORTH, EAST] = [40.7, -74.019, 40.7135, -74.0015];

const box = `(${SOUTH},${WEST},${NORTH},${EAST})`;
const OVERPASS_QUERY = `[out:json][timeout:120];(way["highway"]${box};way["leisure"="park"]${box};way["natural"="coastline"]${box};way["man_made"="pier"]${box};);out geom tags;`;

const BUILDINGS_URL = `https://data.cityofnewyork.us/resource/5zhs-2jue.geojson?$where=${encodeURIComponent(
  `within_box(the_geom,${NORTH},${WEST},${SOUTH},${EAST})`,
)}&$limit=5000`;

async function fetchTo(file: string, url: string, init: RequestInit = {}): Promise<void> {
  const response = await fetch(url, { ...init, headers: { "User-Agent": AGENT } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  await writeFile(file, await response.text());
}

export async function download(folder: string): Promise<void> {
  await mkdir(folder, { recursive: true });
  await fetchTo(join(folder, "bld.json"), BUILDINGS_URL);
  await fetchTo(join(folder, "osm.json"), "https://overpass-api.de/api/interpreter", {
    method: "POST",
    body: new URLSearchParams({ data: OVERPASS_QUERY }),
  });
}
