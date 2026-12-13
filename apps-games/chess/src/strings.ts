import { defineStrings } from "@web-games/kit";
import { commonCopy } from "./copy/common";
import { crownsCopy } from "./copy/crowns";
import { engineCopy } from "./copy/engine";
import { gameCopy } from "./copy/game";
import { leaderboardCopy } from "./copy/leaderboard";
import { onlineCopy } from "./copy/online";
import { passplayCopy } from "./copy/passplay";
import { puzzlesCopy } from "./copy/puzzles";
import { quickstartCopy } from "./copy/quickstart";
import { screensCopy } from "./copy/screens";
import { trainingCopy } from "./copy/training";

export const strings = defineStrings({
  ...commonCopy,
  ...crownsCopy,
  ...engineCopy,
  ...gameCopy,
  ...leaderboardCopy,
  ...onlineCopy,
  ...passplayCopy,
  ...puzzlesCopy,
  ...quickstartCopy,
  ...screensCopy,
  ...trainingCopy,
});

export const { t } = strings;
