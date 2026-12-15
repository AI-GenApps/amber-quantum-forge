import {
  type Battle,
  GATE_ADD,
  GATE_HALF,
  GATE_MUL,
  GATE_SPLIT,
  GATE_SUB,
  type GateDef,
} from "@web-games/crowd-cannon-core";
import { Container, Graphics, Sprite, Text, TextStyle } from "pixi.js";
import type { ArenaArt } from "./art";
import { gateOffsetAt, lerp } from "./interpolate";

export const GATE_HEIGHT = 78;

const labelStyle = (): TextStyle =>
  new TextStyle({
    fontFamily: "ui-rounded, system-ui, sans-serif",
    fontSize: 46,
    fontWeight: "900",
    fill: 0xffffff,
    stroke: { color: 0x070920, width: 9 },
  });

/** The text a gate shows: its effect in plain numbers (pools show what is left). */
export const gateLabel = (def: GateDef, pool: number): string => {
  switch (def.kind) {
    case GATE_MUL:
      return `×${def.n}`;
    case GATE_ADD:
      return `+${pool}`;
    case GATE_SUB:
      return `−${pool}`;
    case GATE_HALF:
      return "÷2";
    case GATE_SPLIT:
      return "↔";
    default:
      return "?";
  }
};

/** The atlas frame of a gate: colour from its tint, hazard stripe on the harmful kinds. */
export const gateFrame = (def: GateDef): string => {
  if (def.tint < 0) return "gate-neutral";
  const harmful = def.kind === GATE_SUB || def.kind === GATE_HALF;
  return `gate-${harmful ? "negative" : "positive"}-${def.tint === 0 ? "warm" : "cool"}`;
};

/** One gate on the field: a frame sprite with its label, a hit pulse and a moving position. */
export class GateView {
  readonly root = new Container();
  pulse = 0;
  private readonly label: Text;
  private shown = "";
  private readonly width: number;

  constructor(
    private readonly def: GateDef,
    private readonly index: number,
    art: ArenaArt,
    highContrast: boolean,
  ) {
    this.width = def.x1 - def.x0;
    if (highContrast) {
      const outline = new Graphics()
        .roundRect(-this.width / 2 - 4, -GATE_HEIGHT / 2 - 4, this.width + 8, GATE_HEIGHT + 8, 18)
        .stroke({ color: 0xffffff, width: 5 });
      this.root.addChild(outline);
    }
    const frame = new Sprite(art.frame(gateFrame(def)));
    frame.anchor.set(0.5);
    frame.width = this.width;
    frame.height = GATE_HEIGHT;
    this.label = new Text({ text: "", style: labelStyle() });
    this.label.anchor.set(0.5);
    this.root.addChild(frame, this.label);
    this.root.position.set((def.x0 + def.x1) / 2, def.y);
  }

  update(b: Battle, alpha: number, dtMs: number): void {
    const { amp, period, phase } = this.def;
    const before = gateOffsetAt(amp, period, phase, Math.max(0, b.tick - 2));
    const now = gateOffsetAt(amp, period, phase, Math.max(0, b.tick - 1));
    this.root.x = (this.def.x0 + this.def.x1) / 2 + lerp(before, now, alpha);
    const pool = b.gpool[this.index] as number;
    const text = gateLabel(this.def, pool);
    if (text !== this.shown) {
      this.shown = text;
      this.label.text = text;
    }
    const spent = (this.def.kind === GATE_ADD || this.def.kind === GATE_SUB) && pool <= 0;
    this.root.alpha = spent ? 0.55 : 1;
    this.pulse = Math.max(0, this.pulse - dtMs / 220);
    this.root.scale.set(1 + 0.14 * this.pulse);
  }
}
