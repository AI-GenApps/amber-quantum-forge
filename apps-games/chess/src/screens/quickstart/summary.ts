import {
  clockSetting,
  isSplitControl,
  MINUTE_MS,
  PERSONAS,
  type PersonaId,
  SECOND_MS,
  type TimeControl,
  type TimeSetting,
} from "@web-games/chess-core";
import { DEFAULT_NAMES, type LastGameConfig } from "../../save/config-types";
import type { GameInProgress } from "../../save/types";
import { t } from "../../strings";

const SEPARATOR = " · ";

const START_LABELS = {
  standard: null,
  handicap: "passplay.start.handicap",
  chess960: "passplay.start.chess960",
} as const;

const minutesOf = (control: TimeControl): number => Math.round(control.baseMs / MINUTE_MS);
const incrementOf = (control: TimeControl): number => Math.round(control.incMs / SECOND_MS);

/** "5 min" without an increment, "10+2" with one. */
const spokenControl = (control: TimeControl): string =>
  incrementOf(control) === 0
    ? t("quick.minutes", { minutes: minutesOf(control) })
    : t("quick.clock", { minutes: minutesOf(control), increment: incrementOf(control) });

/** "5+0": minutes plus increment, always. */
const plainControl = (control: TimeControl): string =>
  t("quick.clock", { minutes: minutesOf(control), increment: incrementOf(control) });

const clockText = (setting: TimeSetting, format: (control: TimeControl) => string): string => {
  if (setting === null) return t("quick.noClock");
  return isSplitControl(setting)
    ? t("quick.clockSplit", { white: format(setting.white), black: format(setting.black) })
    : format(setting);
};

/** The bot's first name for the button: "ravi" is "Ravi", "Dame Cordelia Hart" is "Cordelia". */
const shortName = (id: PersonaId): string => `${id.charAt(0).toUpperCase()}${id.slice(1)}`;

const personaText = (id: PersonaId | null): string => {
  const persona = PERSONAS.find((entry) => entry.id === id);
  return persona === undefined
    ? t("quick.vsComputer")
    : t("quick.vsBot", { name: shortName(persona.id), strength: persona.strength });
};

/** The Quick Play subtitle: "vs Ravi (1350) · 5 min" or "Pass and Play · 10+2 / 3+5 · Chess960". */
export const configSubtitle = (config: LastGameConfig): string => {
  if (config.mode === "ai") {
    return [personaText(config.opponent), clockText(config.time, spokenControl)].join(SEPARATOR);
  }
  const start = START_LABELS[config.pass?.startMode ?? "standard"];
  return [
    t("quick.pass"),
    clockText(config.time, spokenControl),
    ...(start === null ? [] : [t(start)]),
  ].join(SEPARATOR);
};

/** The clock a saved game runs with (the live clock wins over the setting it started with). */
export const savedGameClock = (game: GameInProgress): TimeSetting =>
  game.clock === null ? (game.timeSetting ?? null) : clockSetting(game.clock);

/** The full move the next ply belongs to: 0 plies is move 1, 27 plies is move 14. */
export const moveNumberOf = (game: GameInProgress): number => Math.floor(game.moves.length / 2) + 1;

/** The Continue summary: "vs Ravi (1350) · move 14 · 5+0" or "Asha vs Ben · move 9". */
export const gameSummary = (game: GameInProgress): string => {
  const who =
    game.mode === "pass"
      ? t("quick.names", {
          white: game.playerNames?.[0] ?? DEFAULT_NAMES[0],
          black: game.playerNames?.[1] ?? DEFAULT_NAMES[1],
        })
      : personaText(game.opponent);
  const clock = savedGameClock(game);
  return [
    who,
    t("quick.move", { number: moveNumberOf(game) }),
    ...(clock === null ? [] : [clockText(clock, plainControl)]),
  ].join(SEPARATOR);
};
