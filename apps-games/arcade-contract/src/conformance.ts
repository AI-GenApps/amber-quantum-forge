import { MAX_ENCODED_LENGTH } from "./codec";
import type { GameCore, GameOptions, VersionedSave } from "./core";
import { IllegalMoveError } from "./core";
import type { Seed } from "./seed";

export interface ConformanceOptions<Options extends GameOptions> {
  readonly seed?: Seed;
  readonly options?: Options;
  /** Stop playing after this many moves (default 400); the game need not be over. */
  readonly maxMoves?: number;
}

const json = (value: unknown): string => JSON.stringify(value);

/**
 * Plays one game with a simple policy (always the first legal move) and returns every way the core
 * breaks the contract in `core.ts`; an empty list means it conforms. Pure, so any test runner can
 * assert `expect(checkCoreContract(core)).toEqual([])`. Each game core runs it in its own tests.
 */
export const checkCoreContract = <S, M, Save extends VersionedSave, O extends GameOptions>(
  core: GameCore<S, M, Save, O>,
  config: ConformanceOptions<O> = {},
): string[] => {
  const problems: string[] = [];
  const seed = config.seed ?? 12345;
  const maxMoves = config.maxMoves ?? 400;
  const note = (text: string): void => {
    if (problems.length < 20 && !problems.includes(text)) problems.push(text);
  };

  if (!/^[a-z][a-z0-9-]*$/.test(core.gameId)) note(`gameId "${core.gameId}" is not a slug`);
  if (!Number.isInteger(core.saveVersion) || core.saveVersion < 1) note("saveVersion must be >= 1");

  const first = core.newGame(seed, config.options);
  if (json(first) !== json(core.newGame(seed, config.options)))
    note("newGame is not deterministic");

  let state = first;
  const played: M[] = [];
  for (let i = 0; i < maxMoves; i += 1) {
    const legal = core.legalMoves(state);
    if (core.isOver(state) !== (legal.length === 0)) note("isOver disagrees with legalMoves");
    const move = legal[0];
    if (move === undefined) break;
    const before = json(state);
    let step: ReturnType<typeof core.applyMove>;
    try {
      step = core.applyMove(state, move);
    } catch {
      note("applyMove threw for a move listed by legalMoves");
      break;
    }
    if (json(state) !== before) note("applyMove mutated its input");
    if (json(step.state) !== json(core.applyMove(state, move).state)) {
      note("applyMove is not deterministic");
    }
    if (json(JSON.parse(json(step.state))) !== json(step.state)) note("state is not JSON");
    state = step.state;
    played.push(move);
  }

  if (played.length === 0 && !core.isOver(first))
    note("a fresh game has no legal move but is not over");
  if (!core.isOver(first)) {
    try {
      core.applyMove(first, { illegal: true } as unknown as M);
      note("applyMove accepted a move that is not legal");
    } catch (error) {
      if (!(error instanceof IllegalMoveError)) note("applyMove must throw IllegalMoveError");
    }
  }

  const replayed = core.replay(seed, played, config.options);
  if (!replayed.valid) note(`replay rejected its own game: ${replayed.reason ?? "no reason"}`);
  if (replayed.score !== core.scoreOf(state)) note("replay score differs from played score");
  if (replayed.best !== core.bestOf(state)) note("replay best differs from played best");
  if (replayed.movesCount !== played.length) note("replay movesCount differs from played moves");
  if (replayed.finished !== core.isOver(state)) note("replay finished differs from isOver");
  if (
    played.length > 0 &&
    core.replay(seed, [...played, played[0] as M], config.options).valid &&
    core.isOver(state)
  ) {
    note("replay accepted a move after the game ended");
  }

  const encoded = core.encodeMoves(played);
  if (encoded.length > MAX_ENCODED_LENGTH) note("encoded moves exceed MAX_ENCODED_LENGTH");
  const decoded = core.decodeMoves(encoded);
  if (!decoded.ok) note(`decodeMoves rejected its own encoding: ${decoded.error}`);
  else if (json(decoded.moves) !== json(played)) note("decodeMoves(encodeMoves(m)) differs from m");
  for (const garbage of ["!!!", "\u0000", "g"]) {
    if (core.decodeMoves(garbage).ok) note(`decodeMoves accepted garbage ${json(garbage)}`);
  }

  const empty = core.validateSave(core.emptySave());
  if (!empty.ok) note(`validateSave rejects emptySave: ${empty.error}`);
  else if (empty.value.version !== core.saveVersion)
    note("emptySave().version differs from saveVersion");
  for (const bad of [null, undefined, 42, "x", [], {}]) {
    if (core.validateSave(bad).ok) note(`validateSave accepted ${json(bad) ?? "undefined"}`);
  }

  const date = "2026-01-31";
  const daily = core.dailySeed(date);
  if (daily !== core.dailySeed(date)) note("dailySeed is not deterministic");
  if (daily === core.dailySeed("2026-02-01")) note("dailySeed ignores the date");
  try {
    core.dailySeed("2026-13-01");
    note("dailySeed accepted an invalid date");
  } catch (error) {
    if (!(error instanceof RangeError)) note("dailySeed must throw RangeError for a bad date");
  }
  return problems;
};
