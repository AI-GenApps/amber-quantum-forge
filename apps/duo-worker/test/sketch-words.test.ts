import { expect, test } from "bun:test";
import { matchWord } from "@web-games/two-player-core/room";
import bank from "../src/sketch-words.generated.json";

test("every accepted spelling belongs to one clue and everyday names score", () => {
  const answers = bank.flat().map((entry) => entry.split("|"));
  for (const names of answers) {
    for (const guess of names)
      expect(answers.filter((other) => matchWord(other, guess) === "right")).toEqual([names]);
  }
  for (const [clue, guess] of Object.entries({
    bicycle: "cycle",
    "water pot": "matka",
    "pressure cooker": "cooker",
    phone: "cell phone",
    glasses: "specs",
    sofa: "settee",
    backpack: "rucksack",
    "railway station": "station",
    "traffic light": "signal",
    helicopter: "chopper",
    bathtub: "tub",
    bottle: "water bottle",
    cup: "teacup",
  })) {
    expect(matchWord(answers.find((names) => names[0] === clue)!, guess)).toBe("right");
  }
});
