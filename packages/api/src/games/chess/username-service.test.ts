import { describe } from "vitest";
import { harness } from "./test-helpers";
import { usernameScenarios } from "./username-scenarios";

let counter = 0;

describe("usernames in the memory store", () => {
  usernameScenarios(
    () => harness(),
    () => String(++counter),
  );
});
