import { BLACK, type Color, WHITE } from "./types";

export interface TimeControl {
  readonly baseMs: number;
  readonly incMs: number;
}

export interface SplitTimeControl {
  readonly white: TimeControl;
  readonly black: TimeControl;
}

export type TimeSetting = TimeControl | SplitTimeControl | null;

export const MINUTE_MS = 60_000;
export const SECOND_MS = 1000;

export const sameTimeControl = (a: TimeControl | null, b: TimeControl | null): boolean =>
  a === null || b === null ? a === b : a.baseMs === b.baseMs && a.incMs === b.incMs;

export const isSplitControl = (setting: TimeSetting): setting is SplitTimeControl =>
  setting !== null && "white" in setting;

export const splitTimeControl = (
  white: TimeControl,
  black: TimeControl,
): TimeControl | SplitTimeControl => (sameTimeControl(white, black) ? white : { white, black });

export const settingFor = (setting: TimeSetting, color: Color): TimeControl | null =>
  isSplitControl(setting) ? (color === WHITE ? setting.white : setting.black) : setting;

export const sameTimeSetting = (a: TimeSetting, b: TimeSetting): boolean =>
  sameTimeControl(settingFor(a, WHITE), settingFor(b, WHITE)) &&
  sameTimeControl(settingFor(a, BLACK), settingFor(b, BLACK));

const singleKey = (control: TimeControl): string =>
  `${control.baseMs / MINUTE_MS}+${control.incMs / SECOND_MS}`;

export const timeControlKey = (setting: TimeSetting): string => {
  if (setting === null) return "none";
  return isSplitControl(setting)
    ? `${singleKey(setting.white)}/${singleKey(setting.black)}`
    : singleKey(setting);
};

export const pgnTimeControl = (control: TimeControl | null): string =>
  control === null ? "-" : `${control.baseMs / SECOND_MS}+${control.incMs / SECOND_MS}`;

export const pgnTimeTags = (setting: TimeSetting): Record<string, string> =>
  isSplitControl(setting)
    ? {
        TimeControl: "?",
        WhiteTimeControl: pgnTimeControl(setting.white),
        BlackTimeControl: pgnTimeControl(setting.black),
      }
    : { TimeControl: pgnTimeControl(setting) };
