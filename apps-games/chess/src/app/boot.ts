import { preloadImages, registerFonts } from "@web-games/kit";
import { bundledArtUrls } from "../art/slots";
import { type AudioLoader, preloadAudio } from "../audio/preload";
import type { Services } from "../services";
import { FONT_FACES } from "../theme/fonts";
import type { AppEnv } from "./AppContext";

export interface BootOptions {
  readonly urls?: () => string[];
  readonly register?: typeof registerFonts;
  readonly preload?: typeof preloadImages;
  readonly audio?: AudioLoader;
}

export const createBoot = (services: Services, options: BootOptions = {}): AppEnv["boot"] => {
  const urls = options.urls ?? bundledArtUrls;
  const register = options.register ?? registerFonts;
  const preload = options.preload ?? preloadImages;
  const { audio } = options;
  return async (onProgress) => {
    onProgress(0.05);
    await register(FONT_FACES);
    onProgress(0.25);
    await services.start();
    onProgress(0.45);
    if (audio) {
      await preloadAudio(audio, (fraction) => onProgress(0.45 + fraction * 0.3));
    }
    onProgress(0.75);
    const list = urls();
    if (list.length === 0) {
      onProgress(1);
      return;
    }
    await preload(list, { onProgress: (progress) => onProgress(0.75 + progress.fraction * 0.25) });
    onProgress(1);
  };
};
