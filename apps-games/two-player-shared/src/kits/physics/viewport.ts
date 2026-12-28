export interface LogicalSize {
  readonly width: number;
  readonly height: number;
}

export interface Viewport {
  /** Canvas pixels per world unit. */
  readonly scale: number;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
}

/** The slice of a canvas the viewport helpers touch, so tests need no DOM canvas. */
export interface SizedCanvas {
  width: number;
  height: number;
  style: { width: string; height: string };
}

/**
 * Sizes a canvas so `logical` world units fill `cssWidth` CSS pixels at the device pixel ratio,
 * keeping the aspect ratio. Call again on resize.
 */
export const fitCanvas = (
  canvas: SizedCanvas,
  logical: LogicalSize,
  cssWidth: number,
  devicePixelRatio: number,
): Viewport => {
  if (!(logical.width > 0) || !(logical.height > 0) || !(cssWidth > 0)) {
    throw new RangeError(
      `cannot fit canvas: ${logical.width}x${logical.height} into ${cssWidth}px`,
    );
  }
  const dpr = Math.max(1, devicePixelRatio);
  const cssHeight = (cssWidth * logical.height) / logical.width;
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  return {
    scale: canvas.width / logical.width,
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
  };
};

/** Maps a pointer position (client coordinates) to world coordinates; works for any CSS size. */
export const clientToWorld = (
  rect: { left: number; top: number; width: number; height: number },
  clientX: number,
  clientY: number,
  logical: LogicalSize,
): { x: number; y: number } => ({
  x: ((clientX - rect.left) / rect.width) * logical.width,
  y: ((clientY - rect.top) / rect.height) * logical.height,
});
