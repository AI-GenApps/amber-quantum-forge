import type { PlayerNames } from "../save/config-types";

const tag = (name: string, value: string): string =>
  `[${name} "${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`;

/** Writes the Pass and Play names into the [White] and [Black] tags of an exported PGN. */
export const withPlayerNames = (pgn: string, names: PlayerNames | null): string => {
  if (names === null) return pgn;
  return pgn
    .split("\n")
    .map((line) =>
      line.startsWith("[White ")
        ? tag("White", names[0])
        : line.startsWith("[Black ")
          ? tag("Black", names[1])
          : line,
    )
    .join("\n");
};
