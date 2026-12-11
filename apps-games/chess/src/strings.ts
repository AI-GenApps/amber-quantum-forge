import { defineStrings } from "@web-games/kit";
import { commonCopy } from "./copy/common";
import { gameCopy } from "./copy/game";
import { onlineCopy } from "./copy/online";
import { puzzlesCopy } from "./copy/puzzles";
import { screensCopy } from "./copy/screens";

export const strings = defineStrings({
  ...commonCopy,
  ...gameCopy,
  ...onlineCopy,
  ...puzzlesCopy,
  ...screensCopy,
});

export const { t } = strings;
