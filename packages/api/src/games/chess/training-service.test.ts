import { describe } from "vitest";
import { harness } from "./test-helpers";
import { trainingScenarios } from "./training-scenarios";

let counter = 0;

describe("Daily memory challenge in the memory store", () => {
  trainingScenarios(
    () => harness(),
    () => String(++counter),
  );
});
