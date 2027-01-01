/** One closed route through the streets. Metres, [x, north]. */
interface RouteConfig {
  id: string;
  name: string;
  /** Streets the route may use. */
  streetNames: string[];
  /** Points the route passes in order, each on the named street. The last equals the first. */
  waypoints: [number, number, string][];
  start: [number, number];
  /** Distances along the line; the first is the start line. */
  checkpoints: number[];
  /** Metres the corners are eased over. */
  easing?: number;
  /** Points under footbridges, which the city's data holds as buildings standing in the road. */
  footbridges?: [number, number][];
}

/** Everything about Lower Manhattan that the tool cannot read from the data. Metres, [x, north]. */
export interface MapConfig {
  id: string;
  title: string;
  /** minX, minNorth, maxX, maxNorth. */
  bounds: [number, number, number, number];
  circuit: RouteConfig;
  /** City building number to hand-built landmark. */
  landmarks: Record<string, string>;
  /** Road whose bridge ways become the scenery deck. */
  deckName: string;
}

export const ORIGIN = { lat: 40.7068, lon: -74.0102 };
const METRES_PER_LON = 84506.34;
const METRES_PER_LAT = 111049.6;

/** Degrees to whole centimetres east and north of the origin. */
export function project(lon: number, lat: number): [number, number] {
  return [
    Math.round((lon - ORIGIN.lon) * METRES_PER_LON * 100),
    Math.round((lat - ORIGIN.lat) * METRES_PER_LAT * 100),
  ];
}

const LOWER_MANHATTAN: MapConfig = {
  id: "lower-manhattan",
  title: "Lower Manhattan",
  bounds: [-900, -800, 900, 800],
  circuit: {
    id: "harbor-loop",
    name: "Harbor Loop",
    streetNames: [
      "South Street",
      "Maiden Lane",
      "Liberty Street",
      "Broadway",
      "Battery Place",
      "State Street",
      "Water Street",
      "Whitehall Street",
    ],
    waypoints: [
      [-195, -570, "Whitehall Street"],
      [200, -420, "South Street"],
      [465, -170, "Maiden Lane"],
      [235, 50, "Maiden Lane"],
      [80, 190, "Liberty Street"],
      [-25, 265, "Broadway"],
      [-200, -10, "Broadway"],
      [-345, -250, "State Street"],
      [-355, -380, "State Street"],
      [-225, -485, "Water Street"],
      [-195, -570, "Whitehall Street"],
    ],
    start: [-69, -553],
    checkpoints: [0, 300, 600, 960, 1270, 1560, 1900, 2210],
  },
  landmarks: {
    "1088469": "one-wtc",
    "1088797": "three-wtc",
    "1088795": "four-wtc",
    "1089309": "oculus",
    "1087167": "woolworth",
    "1087485": "eight-spruce",
    "1001018": "forty-wall",
    "1001007": "seventy-pine",
    "1000830": "twenty-exchange",
    "1000815": "one-wall",
    "1001028": "trinity",
    "1000042": "custom-house",
    "1000020": "seventeen-state",
    "1077335": "castle-clinton",
  },
  deckName: "FDR Drive",
};

/** The same streets with another route through them. Each is a map file of its own. */
const withRoute = (circuit: RouteConfig): MapConfig => ({
  ...LOWER_MANHATTAN,
  id: `${LOWER_MANHATTAN.id}-${circuit.id}`,
  circuit,
});

const HUDSON_RUN = withRoute({
  id: "hudson-run",
  name: "Hudson Run",
  streetNames: [
    "West Street",
    "Vesey Street",
    "Church Street",
    "Trinity Place",
    "Greenwich Street",
    "Battery Place",
  ],
  waypoints: [
    [-484, -14, "West Street"],
    [-360, 440, "West Street"],
    [-200, 710, "Vesey Street"],
    [-128, 322, "Church Street"],
    [-300, -18, "Trinity Place"],
    [-404, -229, "Greenwich Street"],
    [-484, -218, "Battery Place"],
    [-484, -14, "West Street"],
  ],
  start: [-467, 42],
  easing: 16,
  footbridges: [[-200, 171]],
  checkpoints: [0, 300, 600, 860, 1180, 1480, 1740, 2160],
});

const SEAPORT_DASH = withRoute({
  id: "seaport-dash",
  name: "Seaport Dash",
  streetNames: [
    "South Street",
    "Peck Slip",
    "Pearl Street",
    "Frankfort Street",
    "Park Row",
    "Broadway",
    "Fulton Street",
    "Water Street",
    "Maiden Lane",
  ],
  waypoints: [
    [460, -174, "Maiden Lane"],
    [600, -60, "South Street"],
    [700, 150, "Peck Slip"],
    [651, 226, "Peck Slip"],
    [600, 420, "Frankfort Street"],
    [130, 501, "Park Row"],
    [95, 440, "Broadway"],
    [300, 270, "Fulton Street"],
    [450, 60, "Water Street"],
    [400, -110, "Water Street"],
    [460, -174, "Maiden Lane"],
  ],
  start: [560, -90],
  easing: 17,
  checkpoints: [0, 330, 620, 900, 1150, 1400, 1680, 1960],
});

export const MAPS = [LOWER_MANHATTAN, HUDSON_RUN, SEAPORT_DASH];
