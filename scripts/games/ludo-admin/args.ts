/** Minimal flag parser: `--name value`, `--name=value`, or boolean `--name`. */
export interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | true>;
}

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--") continue;
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }
    const eq = arg.indexOf("=");
    if (eq > 0) {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      continue;
    }
    const name = arg.slice(2);
    const next = argv[index + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags[name] = next;
      index++;
    } else {
      flags[name] = true;
    }
  }
  return { positionals, flags };
}

export function flagString(parsed: ParsedArgs, name: string): string | undefined {
  const value = parsed.flags[name];
  return typeof value === "string" ? value : undefined;
}

export function requireFlag(parsed: ParsedArgs, name: string): string {
  const value = flagString(parsed, name);
  if (value === undefined) throw new UsageError(`--${name} <value> is required`);
  return value;
}

export function flagInt(parsed: ParsedArgs, name: string): number | undefined {
  const value = flagString(parsed, name);
  if (value === undefined) return undefined;
  if (!/^-?\d+$/.test(value)) throw new UsageError(`--${name} must be an integer, got '${value}'`);
  return Number.parseInt(value, 10);
}

export function requirePositional(parsed: ParsedArgs, index: number, label: string): string {
  const value = parsed.positionals[index];
  if (value === undefined) throw new UsageError(`<${label}> is required`);
  return value;
}

/** A user-facing mistake (bad flags, unknown command); printed without a stack trace. */
export class UsageError extends Error {}
