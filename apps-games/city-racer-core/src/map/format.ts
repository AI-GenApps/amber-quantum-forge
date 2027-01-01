/**
 * The map file. Every length is a whole number of centimetres, so multiply by `CM` for metres.
 * Axes match the simulation: x east, y up, z south (right-handed). North is -z.
 *
 * Rings and triangles run anticlockwise seen from above with north up. Rings do not repeat their
 * first point. Flat arrays hold x, z pairs unless a field says otherwise.
 */
export const MAP_FORMAT = 1;

/** Metres per map unit. */
export const CM = 0.01;

export const SURFACE_KINDS = [
  "road",
  "kerb",
  "paving",
  "park",
  "pier",
  "marking",
  "shade",
] as const;

/** Road, kerb, paving, park and pier never overlap. Marking and shade lie on top of them. */
export type SurfaceKind = (typeof SURFACE_KINDS)[number];

/** A flat triangle mesh: x, z pairs and three vertex indices per triangle. */
export interface FlatMesh {
  xz: number[];
  tri: number[];
}

export interface MapBuilding {
  ring: number[];
  /** Courtyards, clockwise. Left out when there are none. */
  holes?: number[][];
  /** Roof triangles over `ring` followed by each hole. */
  roof: number[];
  /** Roof height above the street. */
  height: number;
  /** Facade style, an index the renderer maps to colours and windows. */
  style: number;
  /** Set when the renderer builds this one by hand, for example "woolworth". */
  landmark?: string;
}

export interface MapStreet {
  name: string;
  width: number;
  line: number[];
}

/** A raised road that is scenery only. */
export interface MapDeck {
  name: string;
  width: number;
  /** x, deck height, z triples. */
  line: number[];
  /** Pillar centres. */
  pillars: number[];
}

/** What stands along the circuit wall: a building front, a race barrier or a low railing. */
export const EDGE = { building: 0, barrier: 1, railing: 2 } as const;
export type EdgeKind = (typeof EDGE)[keyof typeof EDGE];

/**
 * A closed circuit sampled about every 4 m, driven in index order. All per-sample arrays have one
 * entry per point of `line`.
 */
export interface MapCircuit {
  id: string;
  name: string;
  line: number[];
  /** Distance from the line to the wall on the driver's left and right. */
  left: number[];
  right: number[];
  leftEdge: EdgeKind[];
  rightEdge: EdgeKind[];
  /** 1 where the road is in building shade. */
  shade: (0 | 1)[];
  /** Sample indices in driving order. The first is the start and finish line. */
  checkpoints: number[];
  /** Street names, each from a sample index until the next entry. The first starts at 0. */
  streets: { from: number; name: string }[];
}

export interface CityMap {
  format: typeof MAP_FORMAT;
  id: string;
  title: string;
  /** Dates are YYYY-MM-DD, when the source data was read. */
  sources: { name: string; url: string; licence: string; date: string }[];
  /** Where x = 0, z = 0 lies on the globe. */
  origin: { lat: number; lon: number };
  /** minX, minZ, maxX, maxZ. */
  bounds: [number, number, number, number];
  buildings: MapBuilding[];
  surfaces: Record<SurfaceKind, FlatMesh>;
  /** Outlines where land meets water, for the sea wall. Land is on the left. */
  shore: number[][];
  streets: MapStreet[];
  decks: MapDeck[];
  /** x, z, size in percent. */
  trees: number[];
  /** x, z. */
  lamps: number[];
  circuit: MapCircuit;
}
