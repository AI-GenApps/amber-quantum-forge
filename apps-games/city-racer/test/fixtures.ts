import type { CityMap } from "@city-racer/core/map";
import fixtureJson from "@city-racer/core/maps/fixture-loop.json";
import cityJson from "@city-racer/core/maps/lower-manhattan.json";

export const fixture = fixtureJson as unknown as CityMap;
export const city = cityJson as unknown as CityMap;
