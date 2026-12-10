import {
  absoluteCellOf,
  type LudoMatchPhase as EnginePhase,
  type LudoMatchState as EngineState,
  isSafeCell,
  LUDO_RULESETS_BY_ID,
  type LudoColor,
  legalMoves,
} from "../../../packages/api/src/games/ludo/engine";
import type { WireMatchState } from "./api";

/** Wire (snake_case, `awaiting_roll`) match state -> the server engine's state, for read-only rule queries. */
export function toEngineState(wire: WireMatchState): EngineState {
  const phases: Record<WireMatchState["phase"], EnginePhase> = {
    awaiting_roll: "awaitingRoll",
    awaiting_move: "awaitingMove",
    finished: "finished",
  };
  return {
    ruleset: LUDO_RULESETS_BY_ID[wire.mode],
    players: wire.players.map((player) => ({
      seat: player.seat,
      subject: player.subject,
      color: player.color,
      tokens: player.tokens.map((token) => ({ id: token.id, pathPosition: token.path_position })),
      captureCount: player.capture_count,
    })),
    currentPlayerIndex: wire.current_player_index,
    phase: phases[wire.phase],
    currentRoll: wire.current_roll,
    consecutiveSixes: wire.consecutive_sixes,
    winnerOrder: wire.winner_order,
  };
}

/** Legal token ids if `seat` were to move with the pending roll (empty when no roll is pending). */
export function legalMovesForSeat(state: EngineState, seat: number): readonly number[] {
  const index = state.players.findIndex((player) => player.seat === seat);
  if (index < 0 || state.currentRoll === null) return [];
  return legalMoves({ ...state, currentPlayerIndex: index });
}

// ---- geometry: 15x15 grid, [row, col]; the 52 shared-track cells clockwise from red's start ----

const TRACK: readonly (readonly [number, number])[] = [
  [6, 1],
  [6, 2],
  [6, 3],
  [6, 4],
  [6, 5],
  [5, 6],
  [4, 6],
  [3, 6],
  [2, 6],
  [1, 6],
  [0, 6],
  [0, 7],
  [0, 8],
  [1, 8],
  [2, 8],
  [3, 8],
  [4, 8],
  [5, 8],
  [6, 9],
  [6, 10],
  [6, 11],
  [6, 12],
  [6, 13],
  [6, 14],
  [7, 14],
  [8, 14],
  [8, 13],
  [8, 12],
  [8, 11],
  [8, 10],
  [8, 9],
  [9, 8],
  [10, 8],
  [11, 8],
  [12, 8],
  [13, 8],
  [14, 8],
  [14, 7],
  [14, 6],
  [13, 6],
  [12, 6],
  [11, 6],
  [10, 6],
  [9, 6],
  [8, 5],
  [8, 4],
  [8, 3],
  [8, 2],
  [8, 1],
  [8, 0],
  [7, 0],
  [6, 0],
];

/** Home lane cells for path positions 51..56 (the 6 cells after the shared track). */
const HOME_LANE: Record<LudoColor, readonly (readonly [number, number])[]> = {
  red: [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
    [7, 6],
  ],
  green: [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
    [6, 7],
  ],
  yellow: [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
    [7, 8],
  ],
  blue: [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
    [8, 7],
  ],
};

const YARD: Record<LudoColor, readonly (readonly [number, number])[]> = {
  red: [
    [2, 2],
    [2, 3],
    [3, 2],
    [3, 3],
  ],
  green: [
    [2, 11],
    [2, 12],
    [3, 11],
    [3, 12],
  ],
  blue: [
    [11, 2],
    [11, 3],
    [12, 2],
    [12, 3],
  ],
  yellow: [
    [11, 11],
    [11, 12],
    [12, 11],
    [12, 12],
  ],
};

const COLOR_LETTER: Record<LudoColor, string> = { red: "R", green: "G", yellow: "Y", blue: "B" };
const STEPS_TO_HOME_ENTRY = 51;
const PATH_LENGTH = 57;

type Cell = readonly [number, number];

/** Grid cell a token occupies, or `null` when it is not drawn on the board (finished). */
function tokenCell(color: LudoColor, tokenId: number, pathPosition: number): Cell | null {
  if (pathPosition < 0) return YARD[color][tokenId];
  if (pathPosition < STEPS_TO_HOME_ENTRY) return TRACK[absoluteCellOf(color, pathPosition)];
  if (pathPosition < PATH_LENGTH) return HOME_LANE[color][pathPosition - STEPS_TO_HOME_ENTRY];
  return null;
}

function describePosition(color: LudoColor, pathPosition: number): string {
  if (pathPosition < 0) return "yard";
  if (pathPosition < STEPS_TO_HOME_ENTRY) {
    const cell = absoluteCellOf(color, pathPosition);
    return `track cell ${cell}${isSafeCell(cell) ? " (safe)" : ""} [pos ${pathPosition}]`;
  }
  if (pathPosition < PATH_LENGTH)
    return `home lane ${pathPosition - STEPS_TO_HOME_ENTRY + 1}/6 [pos ${pathPosition}]`;
  return "finished";
}

function drawGrid(wire: WireMatchState): string[] {
  const grid: string[][] = Array.from({ length: 15 }, () => Array<string>(15).fill("   "));
  TRACK.forEach(([row, col], index) => {
    grid[row][col] = isSafeCell(index) ? " * " : " . ";
  });
  const colors: LudoColor[] = ["red", "green", "yellow", "blue"];
  for (const color of colors) {
    const startCell = absoluteCellOf(color, 0);
    const [startRow, startCol] = TRACK[startCell];
    grid[startRow][startCol] = ` ${COLOR_LETTER[color].toLowerCase()} `;
    for (const [row, col] of HOME_LANE[color])
      grid[row][col] = ` ${COLOR_LETTER[color].toLowerCase()} `;
    for (const [row, col] of YARD[color]) grid[row][col] = " o ";
  }
  grid[7][7] = " # ";

  const stacks = new Map<string, { color: LudoColor; id: number; count: number }>();
  for (const player of wire.players) {
    for (const token of player.tokens) {
      const cell = tokenCell(player.color, token.id, token.path_position);
      if (!cell) continue;
      const key = `${cell[0]},${cell[1]}`;
      const existing = stacks.get(key);
      if (existing) existing.count++;
      else stacks.set(key, { color: player.color, id: token.id, count: 1 });
    }
  }
  for (const [key, stack] of stacks) {
    const [row, col] = key.split(",").map(Number);
    const letter = COLOR_LETTER[stack.color];
    grid[row][col] = stack.count === 1 ? `${letter}${stack.id} ` : `${letter}+ `;
  }
  return grid.map((cells) => cells.join(""));
}

export interface RenderOptions {
  /** Highlights the seat(s) this CLI controls. */
  controlledSubjects?: ReadonlySet<string>;
}

/** ASCII board + per-seat legend + legal moves for EVERY seat (also seats the CLI does not control). */
export function renderMatch(wire: WireMatchState, options: RenderOptions = {}): string {
  const engine = toEngineState(wire);
  const lines: string[] = [];
  const current = wire.players[wire.current_player_index];
  lines.push(
    `match ${wire.match_id}  env=${wire.environment}  mode=${wire.mode}  status=${wire.status}`,
  );
  lines.push(
    `phase=${wire.phase}  roll=${wire.current_roll ?? "-"}  sixes=${wire.consecutive_sixes}  deadline=${wire.deadline_at ?? "-"}`,
  );
  lines.push(
    wire.status === "active" && current
      ? `current seat: ${current.seat} (${current.color})`
      : `current seat: - (${wire.status})`,
  );
  if (wire.winner_order.length > 0)
    lines.push(`winner order (seats): ${wire.winner_order.join(" > ")}`);
  lines.push("");
  if (wire.status !== "waiting") {
    const header = Array.from({ length: 15 }, (_, col) => `${String(col % 10).padStart(2, " ")} `);
    lines.push(`    ${header.join("")}`);
    drawGrid(wire).forEach((row, index) => {
      lines.push(`${String(index).padStart(2, " ")}  ${row.trimEnd()}`);
    });
    lines.push(
      "legend: . track  * safe  r/g/y/b start+home lane  o yard slot  # center  R0 token  R+ stack",
    );
    lines.push("");
  }
  for (const player of wire.players) {
    const you = options.controlledSubjects?.has(player.subject) ? "  <- CLI-controlled" : "";
    const turn = wire.status === "active" && player.seat === current?.seat ? "  <- TURN" : "";
    lines.push(
      `seat ${player.seat} ${player.color} subject=${player.subject} captures=${player.capture_count}${you}${turn}`,
    );
    for (const token of player.tokens) {
      lines.push(`    token ${token.id}: ${describePosition(player.color, token.path_position)}`);
    }
    if (wire.status !== "active") continue;
    if (wire.phase === "awaiting_move" && wire.current_roll !== null) {
      const legal = legalMovesForSeat(engine, player.seat);
      const prefix =
        player.seat === current?.seat
          ? "legal moves"
          : `legal moves if on turn (roll ${wire.current_roll})`;
      lines.push(`    ${prefix}: ${legal.length > 0 ? legal.join(", ") : "none"}`);
    } else if (player.seat === current?.seat) {
      lines.push("    action: roll_dice (no roll pending)");
    } else {
      lines.push("    legal moves: none (no roll pending)");
    }
  }
  return lines.join("\n");
}
