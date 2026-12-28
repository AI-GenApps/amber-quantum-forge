import {
  createPipCards,
  createSheet,
  fillRow,
  PIP_SUITS,
  startHand,
} from "@web-games/two-player-core/kits/card";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CARD_HEIGHT, CARD_WIDTH, CardBack, CardFace } from "../CardFace";
import { CardHand } from "../CardHand";
import { DiceTray } from "../DiceTray";
import { DieFace } from "../DieFace";
import { Scoresheet } from "../Scoresheet";
import { SUIT_COLOURS, SuitGlyph } from "../SuitGlyph";
import { click, mount } from "./helpers";

let current: ReturnType<typeof mount> | null = null;
afterEach(() => {
  current?.unmount();
  current = null;
});
const show = (vnode: Parameters<typeof mount>[0]) => {
  current = mount(vnode);
  return current.host;
};

describe("card faces", () => {
  it("draws all four original suits with their own colour, for every rank", () => {
    expect(new Set(Object.values(SUIT_COLOURS)).size).toBe(4);
    for (const card of createPipCards(13)) {
      const host = show(<CardFace card={card} width={60} />);
      const svg = host.querySelector("svg");
      expect(svg?.getAttribute("viewBox")).toBe(`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`);
      expect(svg?.getAttribute("height")).toBe(String((60 * CARD_HEIGHT) / CARD_WIDTH));
      expect(host.querySelectorAll(`.card-suit--${card.suit}`)).toHaveLength(3);
      expect(host.querySelectorAll(".card-rank")[0]?.textContent).toBe(String(card.rank));
      current?.unmount();
      current = null;
    }
    expect(PIP_SUITS).toHaveLength(4);
  });

  it("labels faces for assistive tech and marks selected and disabled ones", () => {
    const host = show(<CardFace card={{ suit: "moon", rank: 7 }} selected disabled />);
    const svg = host.querySelector("svg");
    expect(svg?.getAttribute("aria-label")).toBe("Moon 7");
    expect(svg?.getAttribute("class")).toContain("card-face--selected");
    expect(svg?.getAttribute("class")).toContain("card-face--disabled");
    expect(svg?.getAttribute("width")).toBeNull();
  });

  it("draws a face-down card without revealing anything", () => {
    const host = show(<CardBack width={40} />);
    expect(host.querySelector('[data-testid="card-back"]')?.getAttribute("aria-label")).toBe(
      "Face-down card",
    );
    expect(host.querySelectorAll("path").length).toBe(24);
    expect(host.querySelector(".card-rank")).toBeNull();
    current?.rerender(<CardBack />);
    expect(host.querySelector("svg")?.getAttribute("height")).toBeNull();
  });

  it("draws one suit glyph at a position", () => {
    const host = show(
      <svg role="img" aria-label="glyph">
        <SuitGlyph suit="sun" x={10} y={20} size={24} rotate={90} />
      </svg>,
    );
    expect(host.querySelector("g")?.getAttribute("transform")).toBe(
      "translate(10 20) rotate(90) scale(1) translate(-12 -12)",
    );
    expect(host.querySelectorAll("line")).toHaveLength(8);
  });
});

describe("card hand", () => {
  const cards = createPipCards(3).slice(0, 4);

  it("shows a display-only row, or backs for the rival's hand", () => {
    const host = show(<CardHand cards={cards} />);
    expect(host.querySelectorAll(".card-face")).toHaveLength(4);
    expect(host.querySelectorAll("button")).toHaveLength(0);
    current?.rerender(<CardHand cards={cards} faceDown />);
    expect(host.querySelectorAll('[data-testid="card-back"]')).toHaveLength(4);
  });

  it("makes tappable cards buttons that report their index and respect disabled and selected", () => {
    const onTap = vi.fn();
    const host = show(
      <CardHand cards={cards} onTap={onTap} selected={[1]} disabled={[2]} cardWidth={50} />,
    );
    click(host.querySelector('[data-testid="hand-card-3"]'));
    click(host.querySelector('[data-testid="hand-card-2"]'));
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledWith(3);
    expect(host.querySelector('[data-testid="hand-card-1"]')?.getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(host.querySelectorAll(".card-hand__item--up")).toHaveLength(1);
  });
});

describe("dice", () => {
  it("draws every face with the right number of pips", () => {
    const expected = [0, 1, 2, 3, 4, 5, 6];
    for (const value of expected) {
      const host = show(<DieFace value={value} size={40} />);
      expect(host.querySelectorAll("circle")).toHaveLength(value);
      expect(host.querySelector("svg")?.getAttribute("aria-label")).toBe(
        value === 0 ? "Die, not rolled" : `Die showing ${value}`,
      );
      current?.unmount();
      current = null;
    }
    const held = show(<DieFace value={3} held />);
    expect(held.querySelector("svg")?.getAttribute("class")).toContain("die-face--held");
  });

  it("lets the seat hold dice only after rolling, and roll while rolls remain", () => {
    const onToggle = vi.fn();
    const onRoll = vi.fn();
    const fresh = startHand(5, 3);
    const host = show(
      <DiceTray hand={fresh} canHold canRoll onToggle={onToggle} onRoll={onRoll} />,
    );
    const roll = host.querySelector('[data-testid="roll"]') as HTMLButtonElement;
    expect(roll.textContent).toBe("Roll (3 left)");
    expect((host.querySelector('[data-testid="die-slot-0"]') as HTMLButtonElement).disabled).toBe(
      true,
    );
    click(roll);
    expect(onRoll).toHaveBeenCalledTimes(1);

    const rolled = {
      ...fresh,
      values: [1, 2, 3, 4, 5],
      held: [false, true, false, false, false],
      rollsLeft: 2,
    };
    current?.rerender(
      <DiceTray hand={rolled} canHold canRoll onToggle={onToggle} onRoll={onRoll} />,
    );
    expect(roll.textContent).toBe("Roll again (2 left)");
    click(host.querySelector('[data-testid="die-slot-2"]'));
    expect(onToggle).toHaveBeenCalledWith(2);
    expect(host.querySelector('[data-testid="die-slot-1"]')?.getAttribute("aria-label")).toBe(
      "Die 2, held",
    );

    current?.rerender(<DiceTray hand={{ ...rolled, rollsLeft: 0 }} canHold canRoll />);
    expect((host.querySelector('[data-testid="roll"]') as HTMLButtonElement).disabled).toBe(true);
    expect((host.querySelector('[data-testid="die-slot-0"]') as HTMLButtonElement).disabled).toBe(
      true,
    );
    current?.rerender(<DiceTray hand={rolled} canHold={false} canRoll={false} />);
    expect((host.querySelector('[data-testid="roll"]') as HTMLButtonElement).disabled).toBe(true);
    expect((host.querySelector('[data-testid="die-slot-0"]') as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});

describe("Scoresheet", () => {
  const rows = [
    { key: "a" as const, label: "Row A" },
    { key: "b" as const, label: "Row B" },
  ];
  const empty = createSheet(["a", "b"] as const);
  const sheets = { p1: fillRow(empty, "a", 9), p2: fillRow(empty, "b", 4) };

  it("shows filled scores, previews on open rows for the seat to move, and totals", () => {
    const onPick = vi.fn();
    const host = show(
      <Scoresheet
        seat="p1"
        rows={rows}
        sheets={sheets}
        totals={{ p1: 9, p2: 4 }}
        canPick
        preview={(row) => (row === "b" ? 12 : 0)}
        onPick={onPick}
      />,
    );
    expect(host.querySelector('[data-testid="sheet-p1-a"]')?.textContent).toBe("9");
    expect(host.querySelector('[data-testid="sheet-p2-a"]')?.textContent).toBe("-");
    expect(host.querySelector('[data-testid="sheet-p2-b"]')?.textContent).toBe("4");
    expect(host.querySelector('[data-testid="pick-p1-a"]')).toBeNull();
    const pick = host.querySelector('[data-testid="pick-p1-b"]');
    expect(pick?.textContent).toBe("12");
    click(pick);
    expect(onPick).toHaveBeenCalledWith("b");
    expect(host.querySelector('[data-testid="total-p1"]')?.textContent).toBe("9");
    expect(host.querySelector('[data-testid="total-p2"]')?.textContent).toBe("4");
    expect([...host.querySelectorAll("thead th")].map((n) => n.textContent)).toEqual([
      "Row",
      "You",
      "Rival",
    ]);
  });

  it("offers no picks out of turn or without a preview, and takes custom names", () => {
    const host = show(
      <Scoresheet
        seat="p2"
        rows={rows}
        sheets={sheets}
        totals={{ p1: 9, p2: 4 }}
        canPick={false}
        preview={() => 1}
        names={{ p1: "Coral", p2: "Teal" }}
      />,
    );
    expect(host.querySelectorAll(".scoresheet__pick")).toHaveLength(0);
    expect(host.querySelector('[data-testid="sheet-p2-a"]')?.textContent).toContain("empty");
    expect([...host.querySelectorAll("thead th")].map((n) => n.textContent)).toEqual([
      "Row",
      "Teal",
      "Coral",
    ]);
    current?.rerender(
      <Scoresheet seat="p1" rows={rows} sheets={sheets} totals={{ p1: 0, p2: 0 }} canPick />,
    );
    expect(host.querySelectorAll(".scoresheet__pick")).toHaveLength(0);
  });
});
