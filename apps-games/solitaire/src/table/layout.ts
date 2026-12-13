import { type GameState, makeCard, type VariantId } from "@web-games/solitaire-core";

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface LayoutInput {
  readonly variant: VariantId;
  readonly width: number;
  readonly height: number;
  readonly leftHanded: boolean;
  readonly largeIndex: boolean;
}

export interface Metrics {
  readonly variant: VariantId;
  readonly cols: number;
  readonly cw: number;
  readonly ch: number;
  readonly gap: number;
  readonly startX: number;
  readonly tableauY: number;
  readonly rowGap: number;
  readonly offDown: number;
  readonly offUp: number;
  readonly minDown: number;
  readonly minUp: number;
  readonly fan: number;
  readonly availableHeight: number;
  readonly slots: Readonly<Record<string, Rect>>;
  readonly width: number;
}

export const CARD_RATIO = 1.4;
export const MAX_CARD_WIDTH = 112;
const COLS: Readonly<Record<VariantId, number>> = { klondike: 7, spider: 10, freecell: 8 };
const PILES = COLS;

/** Rough pile depth, in card heights, the layout must fit without compressing. */
const REFERENCE_DEPTH: Readonly<Record<VariantId, { down: number; up: number }>> = {
  klondike: { down: 5, up: 8 },
  spider: { down: 4, up: 8 },
  freecell: { down: 0, up: 11 },
};

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export const colsFor = (variant: VariantId): number => COLS[variant];

/** Top-row column for each slot, before mirroring for left-handed play. */
export const topRowCols = (variant: VariantId): Readonly<Record<string, number>> => {
  if (variant === "klondike") {
    return { stock: 0, waste: 1, f0: 3, f1: 4, f2: 5, f3: 6 };
  }
  if (variant === "freecell") {
    return { c0: 0, c1: 1, c2: 2, c3: 3, f0: 4, f1: 5, f2: 6, f3: 7 };
  }
  const cols: Record<string, number> = { stock: 0 };
  for (let run = 0; run < 8; run++) cols[`f${run}`] = run + 2;
  return cols;
};

export const computeLayout = (input: LayoutInput): Metrics => {
  const { variant, width, height, leftHanded, largeIndex } = input;
  const cols = COLS[variant];
  const compact = width < 520;
  const pad = compact ? clamp(width * 0.012, 3, 8) : clamp(width * 0.02, 8, 24);
  const gapRatio = compact ? (cols >= 10 ? 0.07 : 0.1) : 0.14;
  const widthCw = (width - 2 * pad) / (cols + gapRatio * (cols - 1));
  const offUpRatio = largeIndex ? 0.43 : 0.27;
  const offDownRatio = 0.13;
  const ref = REFERENCE_DEPTH[variant];
  const refHeight = 1.14 + ref.down * offDownRatio + ref.up * offUpRatio + 1;
  const heightCw = height > 0 ? height / refHeight / CARD_RATIO : widthCw;
  const cw = Math.floor(clamp(Math.min(widthCw, heightCw, MAX_CARD_WIDTH), 24, MAX_CARD_WIDTH));
  const ch = Math.round(cw * CARD_RATIO);
  const gap = Math.max(2, Math.floor(cw * gapRatio));
  const gridWidth = cols * cw + (cols - 1) * gap;
  const startX = Math.max(0, Math.floor((width - gridWidth) / 2));
  const rowGap = Math.max(6, Math.round(ch * 0.12));
  const tableauY = ch + rowGap;
  const colX = (col: number): number => startX + col * (cw + gap);
  const slots: Record<string, Rect> = {};
  for (const [id, col] of Object.entries(topRowCols(variant))) {
    const placed = leftHanded ? cols - 1 - col : col;
    slots[id] = { x: colX(placed), y: 0, w: cw, h: ch };
  }
  for (let i = 0; i < PILES[variant]; i++) {
    slots[`t${i}`] = { x: colX(i), y: tableauY, w: cw, h: ch };
  }
  return {
    variant,
    cols,
    cw,
    ch,
    gap,
    startX,
    tableauY,
    rowGap,
    offDown: Math.round(ch * offDownRatio),
    offUp: Math.round(ch * offUpRatio),
    minDown: Math.max(3, Math.round(ch * 0.06)),
    minUp: Math.round(ch * (largeIndex ? 0.36 : 0.22)),
    fan: Math.round(cw * 0.3),
    availableHeight: Math.max(0, height - tableauY),
    slots,
    width,
  };
};

export interface Placement {
  readonly card: number;
  readonly pile: string;
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly faceUp: boolean;
}

export interface TableGeometry {
  readonly placements: readonly Placement[];
  /** Hit zones for drops: whole column bands for the tableau, slot rects elsewhere. */
  readonly zones: Readonly<Record<string, Rect>>;
  /** Total content height, so the table can scroll when a pile outgrows the view. */
  readonly contentHeight: number;
}

const pileStep = (
  m: Metrics,
  down: number,
  up: number,
): { readonly down: number; readonly up: number } => {
  const natural = down * m.offDown + Math.max(0, up - 1) * m.offUp;
  const room = m.availableHeight - m.ch;
  if (natural <= room || natural === 0) return { down: m.offDown, up: m.offUp };
  const scale = room / natural;
  return {
    down: Math.max(m.minDown, Math.floor(m.offDown * scale)),
    up: Math.max(m.minUp, Math.floor(m.offUp * scale)),
  };
};

const SLOT_ZONE_PAD = 6;

export const computeGeometry = (state: GameState, m: Metrics): TableGeometry => {
  const placements: Placement[] = [];
  const zones: Record<string, Rect> = {};
  let bottom = m.tableauY + m.ch;
  const place = (
    card: number,
    pile: string,
    index: number,
    x: number,
    y: number,
    faceUp: boolean,
  ): void => {
    placements.push({ card, pile, index, x, y, z: index + 1, faceUp });
  };

  state.tableau.forEach((cards, i) => {
    const slot = m.slots[`t${i}`] as Rect;
    const down = state.down[i] as number;
    const step = pileStep(m, down, cards.length - down);
    let y = slot.y;
    cards.forEach((card, index) => {
      place(card, `t${i}`, index, slot.x, y, index >= down);
      bottom = Math.max(bottom, y + m.ch);
      y += index < down ? step.down : step.up;
    });
  });

  const stock = m.slots.stock;
  if (stock)
    state.stock.forEach((card, index) => {
      place(card, "stock", index, stock.x, stock.y, false);
    });

  const waste = m.slots.waste;
  if (waste) {
    const draw3 = state.options.variant === "klondike" && state.options.draw === 3;
    const total = state.waste.length;
    state.waste.forEach((card, index) => {
      const fromTop = total - 1 - index;
      const shown = draw3 ? Math.min(3, total) : 1;
      const x = fromTop < shown ? waste.x + (shown - 1 - fromTop) * m.fan : waste.x;
      place(card, "waste", index, draw3 ? x : waste.x, waste.y, true);
    });
  }

  state.cells.forEach((card, index) => {
    const slot = m.slots[`c${index}`];
    if (slot && card >= 0) place(card, `c${index}`, 0, slot.x, slot.y, true);
  });

  if (state.options.variant !== "spider") {
    state.foundation.forEach((rank, suit) => {
      const slot = m.slots[`f${suit}`];
      if (!slot) return;
      for (let r = 1; r <= rank; r++)
        place(makeCard(suit, r), `f${suit}`, r - 1, slot.x, slot.y, true);
    });
  }

  for (const [id, slot] of Object.entries(m.slots)) {
    if (id.startsWith("t")) {
      zones[id] = {
        x: slot.x - m.gap / 2,
        y: slot.y,
        w: slot.w + m.gap,
        h: Math.max(m.ch, bottom - slot.y) + 40,
      };
    } else {
      zones[id] = {
        x: slot.x - SLOT_ZONE_PAD / 2,
        y: slot.y,
        w: slot.w + SLOT_ZONE_PAD,
        h: slot.h + SLOT_ZONE_PAD,
      };
    }
  }
  return { placements, zones, contentHeight: bottom };
};

export const rectContains = (rect: Rect, x: number, y: number): boolean =>
  x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;

export const overlapArea = (a: Rect, b: Rect): number => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

/** Rectangle of a pile's top card, or of its empty slot. */
export const pileTopRect = (geometry: TableGeometry, metrics: Metrics, pile: string): Rect => {
  let top: Placement | undefined;
  for (const placement of geometry.placements) {
    if (placement.pile === pile && (top === undefined || placement.index >= top.index)) {
      top = placement;
    }
  }
  if (top) return { x: top.x, y: top.y, w: metrics.cw, h: metrics.ch };
  return metrics.slots[pile] ?? { x: 0, y: 0, w: metrics.cw, h: metrics.ch };
};
