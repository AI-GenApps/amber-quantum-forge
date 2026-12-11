import { type TimeControl, timeControlKey } from "@web-games/chess-core";
import { t } from "../strings";
import type { WireTimeControl } from "./wire";

export const toWireControl = (control: TimeControl | null): WireTimeControl =>
  control === null
    ? { baseSeconds: 0, incrementSeconds: 0 }
    : {
        baseSeconds: Math.round(control.baseMs / 1000),
        incrementSeconds: Math.round(control.incMs / 1000),
      };

export const fromWireControl = (control: WireTimeControl): TimeControl | null =>
  control.baseSeconds === 0
    ? null
    : { baseMs: control.baseSeconds * 1000, incMs: control.incrementSeconds * 1000 };

/** "5+0", or "No clock". */
export const controlLabel = (control: WireTimeControl): string => {
  const local = fromWireControl(control);
  return local === null ? t("time.none") : timeControlKey(local);
};

export const modeLabel = (rated: boolean): string =>
  rated ? t("online.ratedOn") : t("online.casualOn");
