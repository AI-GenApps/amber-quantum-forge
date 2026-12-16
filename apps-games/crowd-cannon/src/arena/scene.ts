import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  type Battle,
  BELL,
  CANNON_Y,
  ENEMY_HP,
  EV_CHAMPION,
  EV_ENEMY_DIED,
  EV_GATE,
  EV_GLIM_DIED,
  EV_LEAK,
  EV_OVERLOAD,
  EV_PHASE,
  EV_QUAKE,
  EV_TOWER_HIT,
  FIXED_ONE,
  HERON,
  KNIGHT,
  MAX_ENEMY_UNITS,
  MAX_FRIENDLY_UNITS,
  NO_CHAMPION,
  WEAVER,
} from "@web-games/crowd-cannon-core";
import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { PALETTE } from "../brand";
import type { ArenaArt } from "./art";
import { Effects, type EffectTextures } from "./effects";
import { GateView } from "./gateViews";
import { enemyPoint, glimPoint, lerp, type Point } from "./interpolate";
import { fitArena } from "./layout";
import { TowerView } from "./towerView";
import type { ArenaConfig, ArenaFrame } from "./types";

const hex = (css: string): number => Number.parseInt(css.slice(1), 16);
const WARM = hex(PALETTE.warm);
const COOL = hex(PALETTE.cool);
const MURK = hex(PALETTE.murk);
const NIGHT = hex(PALETTE.night);

const GLIM_SIZE = 44;
const ENEMY_SIZE = [42, 34, 100, 150] as const;
const CHAMPION_SIZE = [0, 120, 130, 120, 140, 130] as const;
const CHAMPION_FRAMES = [
  "",
  "champion-kiln-golem",
  "champion-lumen-weaver",
  "champion-sunlance-knight",
  "champion-hush-bell",
  "champion-gale-heron",
] as const;
const SKIN_FRAMES = ["cannon-brass", "cannon-verdigris", "cannon-moonsilver"] as const;
const CANNON_SIZE = 130;
const FROZEN_TINT = 0x9fe8ff;
const BAR_W = [0, 0, 70, 100] as const;

const makeSprite = (texture: Texture, layer: Container): Sprite => {
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5);
  sprite.visible = false;
  layer.addChild(sprite);
  return sprite;
};

/**
 * Everything on the field, drawn from the simulation state. Sprites for glims and enemies are
 * pooled (one per live unit, hidden when unused), so a frame allocates nothing; positions come from
 * `interpolate.ts`. Missing art is replaced by code-drawn textures in `art.ts`.
 */
export class ArenaScene {
  readonly world = new Container();
  readonly overlay = new Container();
  readonly effects: Effects;
  private readonly bars = new Graphics();
  private readonly backdrop = new Sprite();
  private readonly flat = new Graphics();
  private readonly barrierLayer = new Container();
  private readonly gateLayer = new Container();
  private readonly enemyLayer = new Container();
  private readonly barLayer = new Container();
  private readonly glimLayer = new Container();
  private readonly glims: Sprite[] = [];
  private readonly enemies: Sprite[] = [];
  private readonly enemyKind: number[] = [];
  private readonly glimKind: number[] = [];
  private readonly barBack: Sprite[] = [];
  private readonly barFill: Sprite[] = [];
  private readonly glow: Sprite;
  private readonly cannon: Sprite;
  private readonly hurt: Sprite;
  private readonly champion: Sprite;
  private readonly aura: Sprite;
  private tower: TowerView | null = null;
  private gates: GateView[] = [];
  private shownGlims = 0;
  private shownEnemies = 0;
  private shownBars = 0;
  private hurtLeft = 0;
  private championKind = -1;
  private skinFrame = "";
  private layout = fitArena(ARENA_WIDTH, ARENA_HEIGHT);
  private time = 0;
  private readonly point: Point = { x: 0, y: 0 };

  constructor(
    private readonly art: ArenaArt,
    private readonly textures: EffectTextures,
    private config: ArenaConfig,
  ) {
    this.effects = new Effects(textures);
    this.effects.reduced = config.reducedMotion;
    this.world.addChild(
      this.flat,
      this.backdrop,
      this.barrierLayer,
      this.gateLayer,
      this.enemyLayer,
    );
    this.world.addChild(this.barLayer, this.glimLayer);
    const glimTexture = art.frame("unit-glim-warm");
    for (let i = 0; i < MAX_FRIENDLY_UNITS + 20; i += 1) {
      this.glims.push(makeSprite(glimTexture, this.glimLayer));
      this.glimKind.push(-1);
    }
    const enemyTexture = art.frame("enemy-murkling");
    for (let i = 0; i < MAX_ENEMY_UNITS + 10; i += 1) {
      this.enemies.push(makeSprite(enemyTexture, this.enemyLayer));
      this.enemyKind.push(-1);
    }
    for (let i = 0; i < 24; i += 1) {
      this.barBack.push(makeSprite(Texture.WHITE, this.barLayer));
      this.barFill.push(makeSprite(Texture.WHITE, this.barLayer));
      (this.barBack[i] as Sprite).tint = 0x070920;
      (this.barFill[i] as Sprite).tint = 0xff5a6e;
    }
    this.glow = new Sprite(textures.dot);
    this.glow.anchor.set(0.5);
    this.glow.blendMode = "add";
    this.cannon = new Sprite(art.frame(SKIN_FRAMES[0]));
    this.cannon.anchor.set(0.5);
    this.hurt = new Sprite(textures.dot);
    this.hurt.anchor.set(0.5);
    this.hurt.tint = 0xff5a6e;
    this.hurt.scale.set(6);
    this.hurt.alpha = 0;
    this.aura = new Sprite(textures.dot);
    this.aura.anchor.set(0.5);
    this.aura.blendMode = "add";
    this.aura.visible = false;
    this.champion = new Sprite(art.frame("champion-kiln-golem"));
    this.champion.anchor.set(0.5);
    this.champion.visible = false;
    this.world.addChild(
      this.glow,
      this.cannon,
      this.hurt,
      this.aura,
      this.champion,
      this.effects.layer,
    );
    this.overlay.addChild(this.bars);
    this.applyConfig(config);
  }

  private applyConfig(config: ArenaConfig): void {
    this.config = config;
    this.effects.reduced = config.reducedMotion;
    const frame = SKIN_FRAMES[config.skin] ?? SKIN_FRAMES[0];
    if (frame !== this.skinFrame) {
      this.skinFrame = frame;
      this.cannon.texture = this.art.frame(frame);
      this.cannon.scale.set(CANNON_SIZE / this.cannon.texture.height);
    }
  }

  configure(patch: Partial<ArenaConfig>): void {
    const next = { ...this.config, ...patch };
    const rebuild =
      next.world !== this.config.world || next.highContrast !== this.config.highContrast;
    this.applyConfig(next);
    if (rebuild && this.last) this.begin(this.last);
  }

  private last: Battle | null = null;

  /** Builds the field of a new battle: backdrop, gates, barriers and tower. */
  begin(battle: Battle): void {
    this.last = battle;
    const world = battle.level.world;
    this.config = { ...this.config, world };
    this.effects.clear();
    this.flat.clear();
    this.flat
      .rect(0, 0, ARENA_WIDTH, ARENA_HEIGHT)
      .fill({ color: hex(PALETTE.nightRaised) })
      .rect(0, 0, ARENA_WIDTH, ARENA_HEIGHT / 2)
      .fill({ color: NIGHT, alpha: 0.5 });
    const texture = this.art.backdrop(world);
    this.backdrop.visible = texture !== null;
    if (texture) {
      this.backdrop.texture = texture;
      const scale = Math.max(ARENA_WIDTH / texture.width, ARENA_HEIGHT / texture.height);
      this.backdrop.scale.set(scale);
      this.backdrop.position.set(
        (ARENA_WIDTH - texture.width * scale) / 2,
        (ARENA_HEIGHT - texture.height * scale) / 2,
      );
    }
    this.flat
      .moveTo(40, CANNON_Y + 40)
      .lineTo(ARENA_WIDTH - 40, CANNON_Y + 40)
      .stroke({ color: this.config.highContrast ? 0xffffff : WARM, width: 4, alpha: 0.4 });
    for (const child of this.gateLayer.removeChildren()) child.destroy({ children: true });
    for (const child of this.barrierLayer.removeChildren()) child.destroy({ children: true });
    this.tower?.root.destroy({ children: true });
    this.tower = new TowerView(this.art, world, this.textures);
    this.world.addChildAt(this.tower.root, this.world.getChildIndex(this.barrierLayer));
    this.gates = battle.level.gates.map(
      (def, i) => new GateView(def, i, this.art, this.config.highContrast),
    );
    for (const gate of this.gates) this.gateLayer.addChild(gate.root);
    for (const barrier of battle.level.barriers) {
      const sprite = new Sprite(this.art.frame("barrier"));
      sprite.anchor.set(0.5);
      sprite.width = barrier.x1 - barrier.x0;
      sprite.height = 56;
      sprite.position.set((barrier.x0 + barrier.x1) / 2, barrier.y);
      this.barrierLayer.addChild(sprite);
    }
    this.championKind = -1;
    this.champion.visible = false;
    this.aura.visible = false;
    this.hurtLeft = 0;
  }

  /** Fits the arena into a canvas of `width` x `height` pixels and paints the letterbox. */
  resize(width: number, height: number): void {
    this.layout = fitArena(width, height);
    this.world.scale.set(this.layout.scale);
    this.world.position.set(this.layout.offsetX, this.layout.offsetY);
    const { offsetX, offsetY, scale } = this.layout;
    const w = ARENA_WIDTH * scale;
    const h = ARENA_HEIGHT * scale;
    this.bars
      .clear()
      .rect(0, 0, width, Math.max(0, offsetY))
      .rect(0, offsetY + h, width, Math.max(0, height - offsetY - h))
      .rect(0, 0, Math.max(0, offsetX), height)
      .rect(offsetX + w, 0, Math.max(0, width - offsetX - w), height)
      .fill({ color: NIGHT });
  }

  /** Translates one tick's events into flashes, sparks and rings. */
  events(events: readonly number[], battle: Battle): void {
    const fx = this.effects;
    for (let k = 0; k + 3 < events.length; k += 4) {
      const type = events[k] as number;
      const a = (events[k + 1] as number) / FIXED_ONE;
      const b = (events[k + 2] as number) / FIXED_ONE;
      const c = events[k + 3] as number;
      switch (type) {
        case EV_ENEMY_DIED:
          fx.burst(a, b, MURK, c >= 2 ? 10 : 3, c >= 2 ? 220 : 130);
          break;
        case EV_GLIM_DIED:
          fx.burst(a, b, c === 1 ? 0xff5a6e : c === 2 ? 0xb7b4d9 : WARM, 2, 90, 300);
          break;
        case EV_GATE: {
          const gate = this.gates[c];
          if (gate) gate.pulse = 1;
          break;
        }
        case EV_TOWER_HIT:
          this.tower?.strike();
          fx.burst(a, b, WARM, 2, 120, 300);
          break;
        case EV_LEAK:
          this.hurtLeft = 1;
          fx.addShake(5 + c * 2);
          fx.burst(a, b, 0xff5a6e, 6, 200);
          break;
        case EV_QUAKE:
          fx.ring(
            a,
            b,
            Math.max(c, 100),
            type === EV_QUAKE && battle.chKind === BELL ? 0x7db9ff : 0xe4793c,
          );
          fx.addShake(c >= 300 ? 6 : 4);
          break;
        case EV_PHASE:
          fx.ring(500, 260, 420, MURK, 700);
          fx.addShake(8);
          break;
        case EV_OVERLOAD:
          fx.burst(a, b, 0xffe3a8, 2, 160, 380);
          break;
        case EV_CHAMPION:
          // Champion events are [type, kind, x, y] with x and y in Q8.
          this.championEvent(events[k + 2] as number, c, battle);
          break;
        default:
          break;
      }
    }
  }

  /** `x` and `y` are the Q8 position of the event; the kind is the battle's current champion. */
  private championEvent(qx: number, qy: number, battle: Battle): void {
    const fx = this.effects;
    const x = qx / FIXED_ONE;
    const y = qy / FIXED_ONE;
    const kind = battle.chKind;
    const releasing = battle.chT <= 1;
    if (releasing) {
      fx.ring(x, y, 220, WARM, 600);
      fx.burst(x, y, WARM, 18, 260, 520);
      if (kind === WEAVER) fx.burst(x, y - 40, 0xffe08a, 24, 300, 700);
      fx.addShake(5);
    } else if (kind === HERON) {
      fx.bolt(battle.chX / FIXED_ONE, battle.chY / FIXED_ONE, x, y, 0xb8f2e6);
      fx.burst(x, y, 0xb8f2e6, 5, 150, 300);
    } else if (kind === KNIGHT) {
      fx.ring(x, y, 360, 0xffe3a8, 700);
      fx.burst(x, y, 0xffe3a8, 26, 380, 600);
      this.tower?.strike();
      fx.addShake(10);
    }
  }

  draw(frame: ArenaFrame): void {
    const { battle: b, alpha, dtMs } = frame;
    const point = this.point;
    this.time += dtMs;
    const reduced = this.config.reducedMotion;
    const cannonX = lerp(frame.prevCx, b.cx, alpha) / FIXED_ONE;
    this.cannon.position.set(cannonX, CANNON_Y + 20);
    this.glow.position.set(cannonX, CANNON_Y - 20);
    this.glow.tint = b.tint === 0 ? WARM : COOL;
    this.glow.visible = b.level.tint;
    this.glow.scale.set(4.2);
    this.glow.alpha = 0.35;
    this.hurtLeft = Math.max(0, this.hurtLeft - dtMs / 260);
    this.hurt.position.set(cannonX, CANNON_Y);
    this.hurt.alpha = this.hurtLeft * 0.5;

    const glimCount = b.gx.length;
    for (let i = 0; i < glimCount; i += 1) {
      const sprite = this.glims[i];
      if (!sprite) break;
      const kind = b.gt[i] as number;
      if (this.glimKind[i] !== kind) {
        this.glimKind[i] = kind;
        sprite.texture = this.art.frame(kind === 0 ? "unit-glim-warm" : "unit-glim-cool");
        sprite.scale.set(GLIM_SIZE / sprite.texture.height);
      }
      glimPoint(b, i, alpha, point);
      sprite.position.set(point.x, point.y);
      sprite.alpha = (b.gs[i] as number) > 0 ? 0.55 : 1;
      sprite.visible = true;
    }
    for (let i = glimCount; i < this.shownGlims; i += 1) (this.glims[i] as Sprite).visible = false;
    this.shownGlims = glimCount;

    let bar = 0;
    const enemyCount = b.ex.length;
    for (let j = 0; j < enemyCount; j += 1) {
      const sprite = this.enemies[j];
      if (!sprite) break;
      const kind = b.et[j] as number;
      if (this.enemyKind[j] !== kind) {
        this.enemyKind[j] = kind;
        sprite.texture = this.art.frame(
          ["enemy-murkling", "enemy-crawler", "enemy-hulk", "enemy-warden"][kind] as string,
        );
        sprite.scale.set((ENEMY_SIZE[kind] as number) / sprite.texture.height);
      }
      enemyPoint(b, j, alpha, point);
      sprite.position.set(point.x, point.y);
      sprite.rotation = reduced ? 0 : Math.sin(this.time * 0.012 + j) * (kind >= 2 ? 0.05 : 0.14);
      sprite.tint = (b.ef[j] as number) > 0 ? FROZEN_TINT : 0xffffff;
      sprite.visible = true;
      if (kind >= 2 && bar < this.barBack.length) {
        const width = BAR_W[kind] as number;
        const back = this.barBack[bar] as Sprite;
        const fill = this.barFill[bar] as Sprite;
        const y = point.y - (ENEMY_SIZE[kind] as number) / 2 - 8;
        back.position.set(point.x - width / 2, y);
        back.width = width;
        back.height = 8;
        fill.position.set(point.x - width / 2, y);
        fill.width = (width * Math.max(0, b.ehp[j] as number)) / (ENEMY_HP[kind] as number);
        fill.height = 8;
        back.visible = true;
        fill.visible = true;
        bar += 1;
      }
    }
    for (let j = enemyCount; j < this.shownEnemies; j += 1)
      (this.enemies[j] as Sprite).visible = false;
    this.shownEnemies = enemyCount;
    for (let i = bar; i < this.shownBars; i += 1) {
      (this.barBack[i] as Sprite).visible = false;
      (this.barFill[i] as Sprite).visible = false;
    }
    this.shownBars = bar;

    for (const gate of this.gates) gate.update(b, alpha, dtMs);
    this.tower?.update(b.towerHp / b.towerMax, dtMs, reduced);
    this.drawChampion(frame);
    this.effects.update(dtMs);
    const shake = this.effects.shake;
    this.world.position.set(
      this.layout.offsetX + (shake > 0 ? (Math.random() - 0.5) * shake * this.layout.scale : 0),
      this.layout.offsetY + (shake > 0 ? (Math.random() - 0.5) * shake * this.layout.scale : 0),
    );
  }

  private drawChampion(frame: ArenaFrame): void {
    const b = frame.battle;
    const kind = b.chKind;
    if (kind === NO_CHAMPION) {
      this.champion.visible = false;
      this.aura.visible = false;
      this.championKind = -1;
      return;
    }
    if (kind !== this.championKind) {
      this.championKind = kind;
      this.champion.texture = this.art.frame(CHAMPION_FRAMES[kind] as string);
      this.champion.scale.set((CHAMPION_SIZE[kind] as number) / this.champion.texture.height);
      this.aura.tint =
        kind === WEAVER ? 0xffe08a : kind === BELL ? 0x7db9ff : kind === HERON ? 0xb8f2e6 : WARM;
      this.aura.scale.set(kind === BELL ? 10 : 5);
    }
    const x = lerp(frame.prevChX, b.chX, frame.alpha) / FIXED_ONE;
    const y = lerp(frame.prevChY, b.chY, frame.alpha) / FIXED_ONE;
    this.champion.position.set(x, y);
    this.champion.visible = true;
    const hover = kind === WEAVER || kind === BELL || kind === HERON;
    this.aura.visible = hover;
    this.aura.position.set(x, y);
    this.aura.alpha = 0.22 + (this.config.reducedMotion ? 0 : 0.08 * Math.sin(this.time * 0.01));
    this.champion.alpha = hover ? 0.92 : 1;
  }

  stats(): { readonly glims: number; readonly enemies: number; readonly effects: number } {
    return { glims: this.shownGlims, enemies: this.shownEnemies, effects: this.effects.live };
  }

  destroy(): void {
    this.world.destroy({ children: true });
    this.overlay.destroy({ children: true });
  }
}
