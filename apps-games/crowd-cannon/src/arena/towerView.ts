import { TOWER_Y } from "@web-games/crowd-cannon-core";
import { Container, Graphics, Sprite, Texture } from "pixi.js";
import type { ArenaArt } from "./art";
import type { EffectTextures } from "./effects";

/** Where the tower's base sits and how tall it is drawn (arena units). */
export const TOWER_BASE_Y = TOWER_Y + 70;
export const TOWER_DRAW_HEIGHT = 300;
const BAR_WIDTH = 300;

const CRACKS: readonly (readonly number[])[] = [
  [-20, -150, -6, -118, -22, -92, -4, -70],
  [26, -190, 12, -150, 30, -122, 14, -96, 28, -70],
  [-52, -110, -30, -86, -48, -60, -26, -40, -40, -18],
  [48, -90, 30, -64, 52, -42, 34, -20],
];

/** Damage stage 0..3 from the fraction of tower HP left. */
export const damageStage = (fraction: number): number =>
  fraction > 0.75 ? 0 : fraction > 0.5 ? 1 : fraction > 0.25 ? 2 : 3;

/** The enemy tower: sprite, crack overlay by damage stage, hit flash and an HP bar. */
export class TowerView {
  readonly root = new Container();
  private readonly sprite: Sprite;
  private readonly cracks = new Graphics();
  private readonly flash: Sprite;
  private readonly fill = new Sprite(Texture.WHITE);
  private stage = -1;
  private hit = 0;

  constructor(art: ArenaArt, world: number, textures: EffectTextures) {
    this.sprite = new Sprite(art.frame(`tower-w${world}`));
    this.sprite.anchor.set(0.5, 1);
    const scale = TOWER_DRAW_HEIGHT / this.sprite.texture.height;
    this.sprite.scale.set(scale);
    this.sprite.position.set(500, TOWER_BASE_Y);
    this.flash = new Sprite(textures.dot);
    this.flash.anchor.set(0.5);
    this.flash.tint = 0xffe3a8;
    this.flash.blendMode = "add";
    this.flash.position.set(500, TOWER_Y);
    this.flash.scale.set(9);
    this.flash.alpha = 0;
    this.cracks.position.set(500, TOWER_BASE_Y);
    const back = new Sprite(Texture.WHITE);
    back.tint = 0x070920;
    back.alpha = 0.75;
    back.position.set(500 - BAR_WIDTH / 2, TOWER_BASE_Y + 14);
    back.width = BAR_WIDTH;
    back.height = 14;
    this.fill.tint = 0xff5a6e;
    this.fill.position.set(500 - BAR_WIDTH / 2, TOWER_BASE_Y + 14);
    this.fill.height = 14;
    this.root.addChild(this.sprite, this.cracks, this.flash, back, this.fill);
  }

  /** A glim or champion hit: flash and a small shake of the sprite. */
  strike(): void {
    this.hit = 1;
  }

  update(fraction: number, dtMs: number, reduced: boolean): void {
    const clamped = Math.max(0, Math.min(1, fraction));
    this.fill.width = BAR_WIDTH * clamped;
    const stage = damageStage(clamped);
    if (stage !== this.stage) {
      this.stage = stage;
      this.cracks.clear();
      for (let i = 0; i < stage; i += 1) {
        const line = CRACKS[i] as readonly number[];
        this.cracks.moveTo(line[0] as number, line[1] as number);
        for (let k = 2; k < line.length; k += 2) {
          this.cracks.lineTo(line[k] as number, line[k + 1] as number);
        }
        this.cracks.stroke({ color: 0x070920, width: 5, alpha: 0.85 });
      }
      const shade = 0xff - stage * 0x18;
      this.sprite.tint = (shade << 16) | (shade << 8) | 0xff;
    }
    this.hit = Math.max(0, this.hit - dtMs / 180);
    this.flash.alpha = this.hit * 0.55;
    this.sprite.x = 500 + (reduced ? 0 : Math.sin(this.hit * 40) * 3 * this.hit);
  }
}
