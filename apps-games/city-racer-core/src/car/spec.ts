import { BASELINE_CAR, type CarSpec } from "@city-drive/core";

/** Street Royale's hatchback, made about twice as quick and much grippier. */
export const RACER: CarSpec = {
  ...BASELINE_CAR,
  id: "racer",
  engineForce: 12500,
  topSpeedKmh: 232,
  brakeForce: 20000,
  frictionSlip: 3.2,
  maxLateralG: 2.1,
  comDrop: 0.45,
  highSpeedSteerAngle: 0.02,
  handbrakeGripFactor: 0.6,
  handbrakeFactor: 0,
};
