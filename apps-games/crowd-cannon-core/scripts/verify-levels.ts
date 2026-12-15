/// Placeholder until the levels exist (task 02). It will replay every level's reference input log
/// and fail if one cannot be won. Until then it only reports how many levels are still to do.
import { LEVEL_COUNT } from "../src/constants";

const DEFINED = 0;
console.log(
  `verify:levels TODO: ${LEVEL_COUNT - DEFINED} of ${LEVEL_COUNT} levels are not defined yet`,
);
process.exit(0);
