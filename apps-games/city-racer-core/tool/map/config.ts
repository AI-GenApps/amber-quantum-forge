/** Everything about Lower Manhattan that the tool cannot read from the data. Metres, [x, north]. */
export interface MapConfig {
  id: string;
  title: string;
  /** minX, minNorth, maxX, maxNorth. */
  bounds: [number, number, number, number];
  circuit: {
    id: string;
    name: string;
    /** Streets the route may use. */
    streetNames: string[];
    /** Points the route passes in order, each on the named street. The last equals the first. */
    waypoints: [number, number, string][];
    start: [number, number];
    /** Distances along the line; the first is the start line. */
    checkpoints: number[];
  };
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

export const LOWER_MANHATTAN: MapConfig = {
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
