import { expect, test } from "vitest";
import { tomorrow } from "./time";

test("uses tomorrow's local calendar date across year and month boundaries", () => {
  expect(tomorrow("00:05", new Date(2026, 11, 31, 23, 59))).toEqual(new Date(2027, 0, 1, 0, 5));
  expect(tomorrow("20:55", new Date(2028, 1, 28, 2))).toEqual(new Date(2028, 1, 29, 20, 55));
  for (const time of ["", "12", "24:00", "10:60", "3:15", "12:00Z"])
    expect(tomorrow(time)).toBeNull();
});
