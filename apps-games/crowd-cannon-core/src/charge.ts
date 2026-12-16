import { CHARGE_MAX } from "./constants";
import type { Battle } from "./types";

/** Adds `base` centi-points to the charge meter, scaled by the charge track and Charge Spire. */
export const addCharge = (b: Battle, base: number): void => {
  const gain = Math.floor((base * b.stats.chargeMul) / 100);
  b.charge = Math.min(CHARGE_MAX, b.charge + gain);
};
