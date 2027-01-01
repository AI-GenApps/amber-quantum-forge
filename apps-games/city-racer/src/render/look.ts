import "@babylonjs/core/Materials/imageProcessingConfiguration.js";
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js";
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Level } from "./cityPlugin";

const VIGNETTE = 1.2;

export interface Look {
  /** Off while the reflection cubes are drawn, so they hold untouched colours. */
  apply(level: Level, ready: boolean): void;
  /** 0 to 1: darkens the frame's edge at speed. */
  rush(amount: number): void;
}

/**
 * Tone mapping and vignette. Medium and Low do it inside each material; High hands it to a
 * pipeline that adds bloom and antialiasing.
 */
export function createLook(scene: Scene, camera: Camera): Look {
  const image = scene.imageProcessingConfiguration;
  image.toneMappingType = 2;
  image.exposure = 1.2;
  image.contrast = 1.16;
  let pipeline: DefaultRenderingPipeline | undefined;

  return {
    apply(level, ready) {
      image.toneMappingEnabled = ready;
      image.vignetteEnabled = ready && level > 0;
      image.vignetteWeight = VIGNETTE;
      const wanted = ready && level === 2 && !!scene.getEngine().getCaps().textureHalfFloatRender;
      if (wanted && !pipeline) {
        pipeline = new DefaultRenderingPipeline("post", true, scene, [camera]);
        pipeline.samples = 4;
        pipeline.bloomEnabled = true;
        pipeline.bloomThreshold = 0.9;
        pipeline.bloomWeight = 0.3;
        pipeline.bloomKernel = 48;
        pipeline.bloomScale = 0.5;
      } else if (!wanted && pipeline) {
        pipeline.dispose();
        pipeline = undefined;
        image.applyByPostProcess = false;
      }
    },
    rush(amount) {
      if (image.vignetteEnabled) image.vignetteWeight = VIGNETTE + 1.6 * amount;
    },
  };
}
