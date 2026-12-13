import { defineStrings } from "@web-games/kit";
import { commonCopy } from "./copy/common";
import { gameCopy } from "./copy/game";
import { howtoCopy } from "./copy/howto";
import { screensCopy } from "./copy/screens";

export const strings = defineStrings({
  ...commonCopy,
  ...gameCopy,
  ...howtoCopy,
  ...screensCopy,
});

export const { t } = strings;
