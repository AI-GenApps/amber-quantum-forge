const readTag = (pgn: string, name: string): string | null => {
  const match = new RegExp(`^\\[${name} "([^"]*)"\\]`, "m").exec(pgn);
  return match?.[1] ?? null;
};

export const historyTime = (pgn: string): string | null => {
  const raw = readTag(pgn, "TimeControl");
  const match = raw === null ? null : /^(\d+)\+(\d+)$/.exec(raw);
  if (match === null) return null;
  const minutes = Number(match[1]) / 60;
  return Number.isInteger(minutes) ? `${minutes}+${match[2]}` : `${match[1]}s+${match[2]}`;
};

export const historyOnTime = (pgn: string): boolean =>
  readTag(pgn, "Termination") === "time forfeit";
