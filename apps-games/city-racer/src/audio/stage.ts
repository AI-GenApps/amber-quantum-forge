import { rightOf } from "@city-racer/core";
import { engineMix, Gearbox, heard, knock, ramp, squeal } from "./mapping";
import { ENGINE_RPM, type OneShot, SAMPLE_RATE, type Sounds } from "./synth";

/** A vehicle as far as the ears go: metres, and metres a second. */
interface Source {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export interface Scene {
  /** False in menus and while paused: everything that hums stops. */
  live: boolean;
  player: Source & {
    /** Unit direction of the nose. */
    fx: number;
    fz: number;
    kmh: number;
    throttle: number;
    braking: boolean;
    grounded: boolean;
    /** On the grid, before the start. */
    waiting: boolean;
    drifting: boolean;
    /** m/s a wall took off it. */
    hit: number;
  };
  rivals: readonly (Source & { kmh: number; drifting: boolean })[];
  traffic: readonly Source[];
}

/** All of it together, which the limiter then never has to work hard on. */
const MASTER = 0.55;
const ENGINE = 0.34;
const RIVAL = 0.3;
const SQUEAL = 0.3;
const WIND = 0.22;
const SCRAPE = 0.3;
const PASSING = 0.5;
/** Seconds between two crash sounds, so one crash is one bang. */
const BANG_GAP = 0.16;
const RIVALS = 3;

interface Loop {
  gain: GainNode;
  source: AudioBufferSourceNode;
}

/** The sound graph. It works the same on a live context and on one that records to memory. */
export class SoundStage {
  private readonly master: GainNode;
  private readonly tone: BiquadFilterNode;
  private readonly engine: Loop[];
  private readonly rivals: { loop: Loop; pan: StereoPannerNode; box: Gearbox }[];
  private readonly tyres: Loop;
  private readonly wind: Loop;
  private readonly scrape: Loop;
  private readonly passing: Loop & { pan: StereoPannerNode };
  private readonly shots = new Map<OneShot, AudioBuffer>();
  private readonly box = new Gearbox();
  private lastBang = Number.NEGATIVE_INFINITY;
  private bangs = 0;
  private scraping = 0;

  constructor(
    readonly context: BaseAudioContext,
    sounds: Sounds,
    private volume = 1,
  ) {
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.18;
    limiter.connect(context.destination);
    this.master = context.createGain();
    this.master.gain.value = volume * MASTER;
    this.master.connect(limiter);
    for (const [name, data] of Object.entries(sounds.shots))
      this.shots.set(name as OneShot, this.buffer(data));

    this.tone = context.createBiquadFilter();
    this.tone.type = "lowpass";
    this.tone.Q.value = 0.5;
    this.tone.connect(this.master);
    const engines = sounds.engine.map((data) => this.buffer(data));
    this.engine = engines.map((data) => this.loop(data, this.tone));
    // Halfway up is enough for cars that are heard for a moment.
    const middle = engines[1] as AudioBuffer;
    this.rivals = Array.from({ length: RIVALS }, () => {
      const pan = context.createStereoPanner();
      pan.connect(this.master);
      return { loop: this.loop(middle, pan), pan, box: new Gearbox() };
    });
    const rush = this.buffer(sounds.wind);
    this.tyres = this.loop(this.buffer(sounds.squeal), this.master);
    this.wind = this.loop(rush, this.master);
    this.scrape = this.loop(this.buffer(sounds.scrape), this.master);
    const pan = context.createStereoPanner();
    pan.connect(this.master);
    this.passing = { ...this.loop(rush, pan), pan };
  }

  private buffer(data: Float32Array): AudioBuffer {
    const buffer = this.context.createBuffer(1, data.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(data);
    return buffer;
  }

  private loop(buffer: AudioBuffer, out: AudioNode): Loop {
    const gain = this.context.createGain();
    gain.gain.value = 0;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(out);
    source.start();
    return { gain, source };
  }

  /** Glide there, as a jump clicks. */
  private to(param: AudioParam, value: number, seconds = 0.03): void {
    param.setTargetAtTime(value, this.context.currentTime, seconds);
  }

  setVolume(volume: number): void {
    this.volume = volume;
    this.to(this.master.gain, volume * MASTER, 0.05);
  }

  play(name: OneShot, gain = 1, rate = 1): void {
    const buffer = this.shots.get(name);
    if (!buffer || this.volume === 0) return;
    const source = this.context.createBufferSource();
    const level = this.context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    level.gain.value = gain;
    source.connect(level).connect(this.master);
    source.onended = () => level.disconnect();
    source.start();
  }

  /** A crash at a closing speed in m/s. `gain` is less for one further off. */
  bang(speed: number, gain = 1): void {
    const loud = knock(speed) * gain;
    const now = this.context.currentTime;
    if (loud < 0.05 || now - this.lastBang < BANG_GAP) return;
    this.lastBang = now;
    const name = (["crash0", "crash1", "crash2"] as const)[this.bangs++ % 3] as OneShot;
    // Small knocks are higher and shorter than big ones.
    this.play(name, loud * 0.9, 1.5 - 0.6 * ramp(speed, 2, 18));
  }

  /** A new race: nothing carries over. */
  reset(): void {
    this.box.reset();
    for (const { box } of this.rivals) box.reset();
    this.scraping = 0;
  }

  /** Once a frame. */
  update(seconds: number, { live, player, rivals, traffic }: Scene): void {
    if (!live) {
      for (const loop of [...this.engine, ...this.rivals.map((r) => r.loop)])
        this.to(loop.gain.gain, 0, 0.06);
      for (const loop of [this.tyres, this.wind, this.scrape, this.passing])
        this.to(loop.gain.gain, 0, 0.06);
      return;
    }
    const { box } = this;
    box.update(seconds, player.kmh, player.throttle, player.waiting, player.drifting);
    // In reverse the brake is the gas.
    const push = player.kmh < -1 ? Math.abs(player.throttle) : Math.max(0, player.throttle);
    const load = box.shifting > 0 ? 0.25 : 0.45 + 0.55 * push;
    engineMix(box.rpm).forEach(({ gain, rate }, i) => {
      const loop = this.engine[i] as Loop;
      this.to(loop.gain.gain, gain * load * ENGINE, 0.025);
      this.to(loop.source.playbackRate, rate, 0.015);
    });
    // Shut, the throttle muffles it.
    this.to(this.tone.frequency, 500 + box.rpm * (0.12 + 0.75 * push), 0.05);

    const r = rightOf(player.fx, player.fz);
    const ear = { ...player, rx: r.x, rz: r.z };
    const sideways = player.vx * r.x + player.vz * r.z;
    const slide = player.grounded ? squeal(sideways, player.kmh, player.braking) : 0;
    this.to(this.tyres.gain.gain, slide * SQUEAL, 0.05);
    this.to(this.tyres.source.playbackRate, 0.9 + 0.2 * ramp(Math.abs(player.kmh), 50, 200), 0.1);
    const fast = ramp(Math.abs(player.kmh), 30, 225);
    this.to(this.wind.gain.gain, fast ** 1.6 * WIND, 0.1);
    this.to(this.wind.source.playbackRate, 0.7 + 0.7 * fast, 0.1);

    this.scraping = Math.max(
      player.hit > 0.05 ? ramp(Math.abs(player.kmh), 15, 110) : 0,
      this.scraping - seconds * 5,
    );
    this.to(this.scrape.gain.gain, this.scraping * SCRAPE, 0.03);

    this.rivals.forEach(({ loop, pan, box: gears }, i) => {
      const rival = rivals[i];
      if (!rival) {
        this.to(loop.gain.gain, 0);
        return;
      }
      gears.update(seconds, rival.kmh, player.waiting ? 0.2 : 1, player.waiting, rival.drifting);
      const { gain, pan: side, rate } = heard(rival, ear);
      this.to(loop.gain.gain, gain * RIVAL, 0.05);
      this.to(loop.source.playbackRate, (gears.rpm / ENGINE_RPM[1]) * rate, 0.03);
      this.to(pan.pan, side, 0.05);
    });

    // The nearest city car going by: louder the quicker it is passed.
    let loudest = { gain: 0, pan: 0, rate: 1 };
    for (const car of traffic) {
      const h = heard(car, ear);
      h.gain *= ramp(Math.hypot(car.vx - player.vx, car.vz - player.vz), 5, 45);
      if (h.gain > loudest.gain) loudest = h;
    }
    this.to(this.passing.gain.gain, loudest.gain * PASSING, 0.05);
    this.to(this.passing.source.playbackRate, 1.3 * loudest.rate, 0.05);
    this.to(this.passing.pan.pan, loudest.pan, 0.05);
  }
}
