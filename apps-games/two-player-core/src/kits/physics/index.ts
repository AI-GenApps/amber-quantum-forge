/** Small deterministic 2D physics: circles, boxes, segments, friction, restitution, substeps and CCD. */
export { type Contact, canCollide, contactBetween } from "./contacts";
export { stepWorld } from "./step";
export { type Sweep, sweepAgainst, sweepCircle, sweepSegment } from "./sweep";
export type {
  Body,
  BodyOptions,
  BodyType,
  ContactEvent,
  RngRestore,
  Shape,
  World,
  WorldOptions,
  WorldSnapshot,
} from "./types";
export {
  addBox,
  addCircle,
  addSegment,
  addWalls,
  cloneWorld,
  createWorld,
  driveKinematic,
  findByLabel,
  getBody,
  removeBody,
  snapshotWorld,
} from "./world";
