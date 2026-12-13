import { type AudioManager, createAudioManager } from "@web-games/kit";
import { renderMusic, renderSamples, SOUND_IDS, type SoundId } from "./synth";

export const MUSIC_ID = "pad";

interface BufferContext {
  readonly sampleRate: number;
  createBuffer(
    channels: number,
    length: number,
    sampleRate: number,
  ): { copyToChannel(data: Float32Array, channel: number): void };
}

/** Audio manager whose buffers are synthesised once the browser creates the context. */
export const createSoundManager = (): AudioManager => {
  let filled = false;
  let manager: AudioManager | null = null;
  const manage = createAudioManager({
    volumes: { music: 0.16, sfx: 0.8 },
    createContext: () => {
      const Ctor = (
        globalThis as unknown as {
          AudioContext?: new () => unknown;
          webkitAudioContext?: new () => unknown;
        }
      ).AudioContext;
      const fallback = (globalThis as unknown as { webkitAudioContext?: new () => unknown })
        .webkitAudioContext;
      const make = Ctor ?? fallback;
      if (!make) return null;
      const ctx = new make() as BufferContext;
      if (!filled && manager) {
        filled = true;
        const add = (id: string, samples: Float32Array): void => {
          const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
          buffer.copyToChannel(samples, 0);
          manager?.addBuffer(id, buffer);
        };
        for (const id of SOUND_IDS) add(id, renderSamples(id, ctx.sampleRate));
        add(MUSIC_ID, renderMusic(ctx.sampleRate));
      }
      return ctx as never;
    },
  });
  manager = manage;
  return manage;
};

export const playSound = (audio: AudioManager, id: SoundId, volume = 1): void => {
  audio.play(id, { volume });
};
