import type { CellPickModel, Coord } from "@web-games/two-player-core/kits/grid";
import { createBoard } from "@web-games/two-player-core/kits/grid";
import { afterEach, describe, expect, it } from "vitest";
import { GridBoard } from "../GridBoard";
import { useGridTurn } from "../useGridTurn";
import { click, mount, settle } from "./helpers";

interface Move {
  from: Coord;
  to: Coord;
}
const at = (x: number, y: number): Coord => ({ x, y });
const model: CellPickModel<Move> = { origin: (m) => m.from, target: (m) => m.to };
const MOVES: Move[] = [
  { from: at(0, 0), to: at(0, 1) },
  { from: at(0, 0), to: at(1, 0) },
  { from: at(2, 2), to: at(2, 1) },
];

const played: Move[] = [];

function Harness({ enabled, moves }: { enabled: boolean; moves: readonly Move[] }) {
  const turn = useGridTurn<Move>({
    actions: moves,
    model,
    enabled,
    submit: (m) => {
      played.push(m);
      return true;
    },
  });
  return (
    <GridBoard
      board={createBoard(3, 3, 0)}
      highlights={turn.highlights}
      tappable={turn.tappable}
      onCellTap={turn.onCellTap}
    />
  );
}

let current: ReturnType<typeof mount> | null = null;
afterEach(() => {
  current?.unmount();
  current = null;
  played.length = 0;
});

const tap = async (host: HTMLElement, x: number, y: number) => {
  click(host.querySelector(`[data-testid="grid-board-tap-${x}-${y}"]`));
  await settle();
};
const taps = (host: HTMLElement) => host.querySelectorAll(".grid-tap").length;

describe("useGridTurn", () => {
  it("offers sources first, then the selected piece's targets, then plays", async () => {
    current = mount(<Harness enabled moves={MOVES} />);
    const host = current.host;
    expect(taps(host)).toBe(2);
    expect(host.querySelectorAll('[data-testid^="grid-board-hl-source"]')).toHaveLength(2);
    await tap(host, 0, 0);
    expect(host.querySelector('[data-testid="grid-board-hl-select-0-0"]')).not.toBeNull();
    expect(taps(host)).toBe(2);
    expect(host.querySelectorAll('[data-testid^="grid-board-hl-target"]')).toHaveLength(2);
    await tap(host, 1, 0);
    expect(played).toEqual([MOVES[1]]);
    expect(host.querySelector('[data-testid="grid-board-hl-select-0-0"]')).toBeNull();
  });

  it("drops the selection when the seat can no longer act", async () => {
    current = mount(<Harness enabled moves={MOVES} />);
    const host = current.host;
    await tap(host, 2, 2);
    expect(host.querySelector('[data-testid="grid-board-hl-select-2-2"]')).not.toBeNull();
    current.rerender(<Harness enabled={false} moves={MOVES} />);
    await settle();
    expect(host.querySelector('[data-testid="grid-board-hl-select-2-2"]')).toBeNull();
    expect(taps(host)).toBe(0);
    current.rerender(<Harness enabled moves={[]} />);
    await settle();
    expect(taps(host)).toBe(0);
  });
});
