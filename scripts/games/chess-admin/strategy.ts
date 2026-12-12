import {
  chooseMove,
  coordinate,
  getPersona,
  legalMoves,
  PERSONAS,
  type PersonaId,
  parseFen,
  personaBook,
} from "../../../apps-games/chess-core/src/index";
import { UsageError } from "../ludo-admin/args";

const STRATEGIES = ["random", "ai"] as const;
export type Strategy = (typeof STRATEGIES)[number];

export function parseStrategy(value: string | undefined): Strategy {
  const name = value ?? "random";
  if ((STRATEGIES as readonly string[]).includes(name)) return name as Strategy;
  throw new UsageError(`--strategy must be one of ${STRATEGIES.join(", ")}, got '${name}'`);
}

export function parsePersona(value: string | undefined): PersonaId {
  const id = value ?? "odette";
  if (PERSONAS.some((persona) => persona.id === id)) return id as PersonaId;
  throw new UsageError(
    `--persona must be one of ${PERSONAS.map((p) => p.id).join(", ")}, got '${id}'`,
  );
}

export interface PickOptions {
  strategy: Strategy;
  persona: PersonaId;
  rng: () => number;
}

/** A legal move in UCI (`e2e4`, `e7e8q`) for the side to move in `fen`, or null when none exists. */
export function chooseUci(fen: string, options: PickOptions): string | null {
  const parsed = parseFen(fen);
  if (!parsed.ok) throw new Error(`server sent an invalid FEN: ${parsed.error.message}`);
  const moves = legalMoves(parsed.position);
  if (moves.length === 0) return null;
  if (options.strategy === "random") {
    const pick = moves[Math.min(moves.length - 1, Math.floor(options.rng() * moves.length))];
    return pick ? coordinate(pick) : null;
  }
  const move = chooseMove(
    parsed.position,
    getPersona(options.persona),
    Math.floor(options.rng() * 0xffffffff),
    personaBook(options.persona),
  );
  return move ? coordinate(move) : null;
}
