import { Container, Graphics, type Renderer, Sprite, Texture } from "pixi.js";

export interface EffectTextures {
  readonly dot: Texture;
  readonly ring: Texture;
}

export const makeEffectTextures = (renderer: Renderer): EffectTextures => {
  const dot = new Graphics().circle(16, 16, 16).fill({ color: 0xffffff });
  const ring = new Graphics().circle(64, 64, 60).stroke({ color: 0xffffff, width: 8 });
  const textures = {
    dot: renderer.generateTexture({ target: dot, resolution: 1 }),
    ring: renderer.generateTexture({ target: ring, resolution: 1 }),
  };
  dot.destroy();
  ring.destroy();
  return textures;
};

const MAX_SPARKS = 220;
const MAX_RINGS = 8;
const MAX_BOLTS = 6;

/**
 * Pooled hit flashes: sparks, expanding rings and zap bolts. Everything is allocated once; a burst
 * that finds no free slot is simply dropped, so a huge fight never costs more than a quiet one.
 * With reduced motion the sparks are thinned out and nothing shakes.
 */
export class Effects {
  readonly layer = new Container();
  /** Screen shake strength in arena units; decays by itself. */
  shake = 0;
  reduced = false;
  private readonly sparks: Sprite[] = [];
  private readonly sx = new Float32Array(MAX_SPARKS);
  private readonly sy = new Float32Array(MAX_SPARKS);
  private readonly vx = new Float32Array(MAX_SPARKS);
  private readonly vy = new Float32Array(MAX_SPARKS);
  private readonly life = new Float32Array(MAX_SPARKS);
  private readonly maxLife = new Float32Array(MAX_SPARKS);
  private readonly size = new Float32Array(MAX_SPARKS);
  private cursor = 0;
  private readonly rings: Sprite[] = [];
  private readonly ringLife = new Float32Array(MAX_RINGS);
  private readonly ringMax = new Float32Array(MAX_RINGS);
  private readonly ringR = new Float32Array(MAX_RINGS);
  private readonly bolts: Sprite[] = [];
  private readonly boltLife = new Float32Array(MAX_BOLTS);
  private ringCursor = 0;
  private boltCursor = 0;
  live = 0;

  constructor(private readonly textures: EffectTextures) {
    for (let i = 0; i < MAX_SPARKS; i += 1) {
      const sprite = new Sprite(textures.dot);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.sparks.push(sprite);
      this.layer.addChild(sprite);
    }
    for (let i = 0; i < MAX_RINGS; i += 1) {
      const ring = new Sprite(textures.ring);
      ring.anchor.set(0.5);
      ring.visible = false;
      this.rings.push(ring);
      this.layer.addChild(ring);
    }
    for (let i = 0; i < MAX_BOLTS; i += 1) {
      const bolt = new Sprite(Texture.WHITE);
      bolt.anchor.set(0, 0.5);
      bolt.height = 6;
      bolt.visible = false;
      this.bolts.push(bolt);
      this.layer.addChild(bolt);
    }
  }

  /** A burst of `count` sparks around (x, y), arena units. */
  burst(x: number, y: number, color: number, count: number, speed: number, lifeMs = 420): void {
    const n = this.reduced ? Math.ceil(count / 3) : count;
    for (let k = 0; k < n; k += 1) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_SPARKS;
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.65);
      this.sx[i] = x;
      this.sy[i] = y;
      this.vx[i] = Math.cos(angle) * v;
      this.vy[i] = Math.sin(angle) * v;
      this.life[i] = lifeMs;
      this.maxLife[i] = lifeMs;
      this.size[i] = 0.35 + Math.random() * 0.35;
      const sprite = this.sparks[i] as Sprite;
      sprite.tint = color;
      sprite.visible = true;
    }
  }

  /** An expanding ring from `from` to `to` arena units of radius. */
  ring(x: number, y: number, to: number, color: number, lifeMs = 520): void {
    const i = this.ringCursor;
    this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    const sprite = this.rings[i] as Sprite;
    sprite.position.set(x, y);
    sprite.tint = color;
    sprite.visible = true;
    this.ringLife[i] = lifeMs;
    this.ringMax[i] = lifeMs;
    this.ringR[i] = to;
  }

  /** A straight zap between two points (Gale Heron). */
  bolt(x0: number, y0: number, x1: number, y1: number, color: number): void {
    const i = this.boltCursor;
    this.boltCursor = (this.boltCursor + 1) % MAX_BOLTS;
    const sprite = this.bolts[i] as Sprite;
    const dx = x1 - x0;
    const dy = y1 - y0;
    sprite.position.set(x0, y0);
    sprite.width = Math.hypot(dx, dy);
    sprite.rotation = Math.atan2(dy, dx);
    sprite.tint = color;
    sprite.alpha = 1;
    sprite.visible = true;
    this.boltLife[i] = 160;
  }

  addShake(amount: number): void {
    if (!this.reduced) this.shake = Math.min(18, this.shake + amount);
  }

  update(dtMs: number): void {
    let live = 0;
    const dt = dtMs / 1000;
    for (let i = 0; i < MAX_SPARKS; i += 1) {
      const left = this.life[i] as number;
      if (left <= 0) continue;
      const sprite = this.sparks[i] as Sprite;
      const next = left - dtMs;
      this.life[i] = next;
      if (next <= 0) {
        sprite.visible = false;
        continue;
      }
      live += 1;
      this.sx[i] = (this.sx[i] as number) + (this.vx[i] as number) * dt;
      this.sy[i] = (this.sy[i] as number) + (this.vy[i] as number) * dt;
      const t = next / (this.maxLife[i] as number);
      sprite.position.set(this.sx[i] as number, this.sy[i] as number);
      sprite.alpha = t;
      sprite.scale.set((this.size[i] as number) * (0.4 + 0.6 * t));
    }
    for (let i = 0; i < MAX_RINGS; i += 1) {
      const left = this.ringLife[i] as number;
      if (left <= 0) continue;
      const sprite = this.rings[i] as Sprite;
      const next = left - dtMs;
      this.ringLife[i] = next;
      if (next <= 0) {
        sprite.visible = false;
        continue;
      }
      live += 1;
      const t = 1 - next / (this.ringMax[i] as number);
      sprite.scale.set(((this.ringR[i] as number) * (0.15 + 0.85 * t)) / 60);
      sprite.alpha = 1 - t;
    }
    for (let i = 0; i < MAX_BOLTS; i += 1) {
      const left = this.boltLife[i] as number;
      if (left <= 0) continue;
      const sprite = this.bolts[i] as Sprite;
      const next = left - dtMs;
      this.boltLife[i] = next;
      if (next <= 0) sprite.visible = false;
      else {
        live += 1;
        sprite.alpha = next / 160;
      }
    }
    this.live = live;
    this.shake *= this.reduced ? 0 : 0.86;
    if (this.shake < 0.05) this.shake = 0;
  }

  clear(): void {
    this.life.fill(0);
    this.ringLife.fill(0);
    this.boltLife.fill(0);
    for (const sprite of [...this.sparks, ...this.rings, ...this.bolts]) sprite.visible = false;
    this.shake = 0;
    this.live = 0;
  }

  get dotTexture(): Texture {
    return this.textures.dot;
  }
}
