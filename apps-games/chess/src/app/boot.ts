import { type FontFaceSpec, preloadImages } from "@web-games/kit";
import { bundledArtUrls } from "../art/slots";
import { type AudioLoader, preloadAudio } from "../audio/preload";
import type { Services } from "../services";
import { effectiveAppTheme } from "../theme/appThemes";
import { loadFaces } from "../theme/fontLoader";
import { facesFor } from "../theme/fonts";
import type { AppEnv } from "./AppContext";

export interface BootOptions {
  readonly urls?: () => string[];
  /** Loads the given faces; boot passes only the active theme's. */
  readonly register?: (faces: readonly FontFaceSpec[]) => Promise<unknown>;
  readonly preload?: typeof preloadImages;
  readonly audio?: AudioLoader;
}

export const createBoot = (services: Services, options: BootOptions = {}): AppEnv["boot"] => {
  const urls = options.urls ?? bundledArtUrls;
  const register = options.register ?? loadFaces;
  const preload = options.preload ?? preloadImages;
  const { audio } = options;
  return async (onProgress) => {
    onProgress(0.05);
    await services.start();
    onProgress(0.25);
    // Only the saved theme's faces load now; the others load when that theme is picked.
    const { settings } = services.state.save.get();
    await register(facesFor(effectiveAppTheme(settings.appTheme, settings.highContrast).fonts));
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
