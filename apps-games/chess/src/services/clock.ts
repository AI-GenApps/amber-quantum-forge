import { type LocalDate, parseDate } from "@web-games/chess-core";
import { localDateKey } from "@web-games/kit";

export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

export const todayFrom =
  (clock: Clock): (() => LocalDate) =>
  () => {
    const parsed = parseDate(localDateKey(clock()));
    if (parsed === null) throw new RangeError("clock returned an invalid date");
    return parsed;
  };
