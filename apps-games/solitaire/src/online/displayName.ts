export const MIN_NAME = 2;
export const MAX_NAME = 20;
const NAME = /^[A-Za-z0-9_-]+(?: [A-Za-z0-9_-]+)*$/;

/** The same rule the server applies (`parseDisplayName`), so a bad name is caught before the request. */
export const checkDisplayName = (raw: string): "ok" | "short" | "long" | "characters" => {
  const name = raw.trim();
  if (name.length < MIN_NAME) return "short";
  if (name.length > MAX_NAME) return "long";
  return NAME.test(name) ? "ok" : "characters";
};

export const NAME_PROBLEMS: Readonly<Record<string, string>> = {
  short: `Use at least ${MIN_NAME} characters.`,
  long: `Use at most ${MAX_NAME} characters.`,
  characters: "Use letters, digits, underscores, hyphens and single spaces only.",
};
