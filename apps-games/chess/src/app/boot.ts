import { preloadImages, registerFonts } from "@web-games/kit";
import { bundledArtUrls } from "../art/slots";
import type { Services } from "../services";
import { FONT_FACES } from "../theme/fonts";
import type { AppEnv } from "./AppContext";

export interface BootOptions {
  readonly urls?: () => string[];
  readonly register?: typeof registerFonts;
  readonly preload?: typeof preloadImages;
}

export const createBoot = (services: Services, options: BootOptions = {}): AppEnv["boot"] => {
  const urls = options.urls ?? bundledArtUrls;
  const register = options.register ?? registerFonts;
  const preload = options.preload ?? preloadImages;
  return async (onProgress) => {
    onProgress(0.05);
    await register(FONT_FACES);
    onProgress(0.3);
    await services.start();
    onProgress(0.5);
    const list = urls();
    if (list.length === 0) {
      onProgress(1);
      return;
    }
    await preload(list, { onProgress: (progress) => onProgress(0.5 + progress.fraction * 0.5) });
    onProgress(1);
  };
};
