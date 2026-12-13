import { defineStrings } from "@web-games/kit";
import { commonCopy } from "./copy/common";
import { gameCopy } from "./copy/game";
import { screensCopy } from "./copy/screens";

export const strings = defineStrings({ ...commonCopy, ...gameCopy, ...screensCopy });

export const { t } = strings;
