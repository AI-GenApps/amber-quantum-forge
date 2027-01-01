import fixture from "@city-racer/core/maps/fixture-loop.json?url";
import harbor from "@city-racer/core/maps/lower-manhattan.json?url";
import hudson from "@city-racer/core/maps/lower-manhattan-hudson-run.json?url";
import seaport from "@city-racer/core/maps/lower-manhattan-seaport-dash.json?url";

export const ROUTE_IDS = ["harbor-loop", "hudson-run", "seaport-dash"] as const;
export type RouteId = (typeof ROUTE_IDS)[number];

export interface Route {
  name: string;
  /** What it is like, in a few words. */
  about: string;
  /** Its map file. */
  url: string;
}

export const ROUTES: Record<RouteId, Route> = {
  "harbor-loop": {
    name: "Harbor Loop",
    about: "Waterfront and Broadway, four sharp corners.",
    url: harbor,
  },
  "hudson-run": {
    name: "Hudson Run",
    about: "Long, fast straights past the tall towers.",
    url: hudson,
  },
  "seaport-dash": {
    name: "Seaport Dash",
    about: "Tight and twisty, seven sharp corners.",
    url: seaport,
  },
};

/** The small hand-made map, `?map=fixture` in dev. */
export const FIXTURE_URL = fixture;

export const isRoute = (id: unknown): id is RouteId => ROUTE_IDS.includes(id as RouteId);

/** The address of the same page on another route. The city is built afresh for each. */
export function routeAddress(href: string, id: RouteId): string {
  const url = new URL(href);
  url.searchParams.set("route", id);
  return url.href;
}
