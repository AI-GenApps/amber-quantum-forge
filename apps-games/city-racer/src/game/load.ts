import { type CityMap, MAP_FORMAT } from "@city-racer/core/map";

export async function loadMap(url: string, get: typeof fetch = fetch): Promise<CityMap> {
  const response = await get(url);
  if (!response.ok) throw new Error(`Could not load the map (HTTP ${response.status})`);
  const map = (await response.json()) as CityMap;
  if (map.format !== MAP_FORMAT)
    throw new Error(`Map format ${map.format} is not the ${MAP_FORMAT} this build reads`);
  return map;
}
