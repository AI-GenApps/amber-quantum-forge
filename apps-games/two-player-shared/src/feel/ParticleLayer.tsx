import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "./feel";

export interface ParticleLayerProps {
  feel: Feel;
  /** Element to shake with the feel shake offset. */
  shakeTarget?: RefObject<HTMLElement | null>;
}

/**
 * A canvas over the whole play area that draws the feel particles. It runs its own frame
 * callback only while there is something to draw, and ignores pointer input.
 */
export function ParticleLayer({ feel, shakeTarget }: ParticleLayerProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d") ?? null;
    if (!element || !context) return undefined;
    let frame = 0;
    let last = 0;
    const draw = (time: number): void => {
      const dt = last === 0 ? 16 : Math.min(50, time - last);
      last = time;
      feel.particles.step(dt);
      feel.shake.step(dt);
      const target = shakeTarget?.current;
      if (target) {
        const o = feel.shake.offset();
        target.style.transform =
          feel.shake.trauma > 0 ? `translate(${o.x}px, ${o.y}px) rotate(${o.angle}deg)` : "";
      }
      if (feel.particles.count() === 0) {
        if (element.width > 0) context.clearRect(0, 0, element.width, element.height);
        frame = requestAnimationFrame(draw);
        return;
      }
      const box = element.getBoundingClientRect();
      if (element.width !== box.width || element.height !== box.height) {
        element.width = box.width;
        element.height = box.height;
      }
      context.clearRect(0, 0, element.width, element.height);
      for (const p of feel.particles.list()) {
        context.globalAlpha = Math.max(0, p.life / p.maxLife);
        context.fillStyle = p.color;
        if (p.shape === "square")
          context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        else {
          context.beginPath();
          context.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [feel, shakeTarget]);

  return (
    <div class="duo-particles" aria-hidden="true">
      <canvas ref={canvas} class="duo-particles__canvas" data-testid="particles" />
    </div>
  );
}
