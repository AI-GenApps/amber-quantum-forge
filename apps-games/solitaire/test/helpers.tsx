import { createMemoryAdapter, type StorageAdapter } from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { App } from "../src/app/App";
import type { AppEnv } from "../src/app/AppContext";
import { createEnv, type EnvOptions } from "../src/app/env";

export const FIXED_NOW = Date.UTC(2026, 11, 13, 12, 0, 0);

export interface Mounted {
  readonly host: HTMLElement;
  readonly env: AppEnv;
  readonly adapter: StorageAdapter;
  unmount(): void;
}

export const seedSave = async (adapter: StorageAdapter, data: Record<string, unknown>) => {
  await adapter.set("solitaire.profile", JSON.stringify({ v: 2, data }));
};

export interface MountOptions {
  readonly adapter?: StorageAdapter;
  readonly now?: number;
  readonly random?: () => number;
  readonly onboardingDone?: boolean;
  readonly settings?: Record<string, unknown>;
  readonly createOnline?: EnvOptions["createOnline"];
  readonly audio?: EnvOptions["audio"];
}

export const mount = async (options: MountOptions = {}): Promise<Mounted> => {
  const adapter = options.adapter ?? createMemoryAdapter();
  if (options.onboardingDone !== false && (await adapter.get("solitaire.profile")) === null) {
    await seedSave(adapter, {
      onboardingDone: true,
      settings: { autoMove: false, autoComplete: false, reducedMotion: true, ...options.settings },
    });
  }
  const env = await createEnv({
    adapter,
    silent: true,
    now: () => options.now ?? FIXED_NOW,
    random: options.random ?? (() => 0.5),
    systemReducedMotion: () => true,
    ...(options.createOnline ? { createOnline: options.createOnline } : {}),
    ...(options.audio ? { audio: options.audio } : {}),
  });
  const host = document.createElement("div");
  document.body.append(host);
  await act(() => {
    render(<App env={env} />, host);
  });
  return {
    host,
    env,
    adapter,
    unmount: () => {
      render(null, host);
      host.remove();
    },
  };
};

export const flush = async (): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

export const click = async (el: Element | null): Promise<void> => {
  if (!el) throw new Error("click target missing");
  await act(() => {
    (el as HTMLElement).click();
  });
};

export const pointer = (target: Element, type: string, x: number, y: number): void => {
  const Ctor = (globalThis as { PointerEvent?: typeof MouseEvent }).PointerEvent ?? MouseEvent;
  target.dispatchEvent(
    new Ctor(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }),
  );
};

export const byText = (root: ParentNode, selector: string, text: string): HTMLElement | null =>
  Array.from(root.querySelectorAll<HTMLElement>(selector)).find((el) =>
    el.textContent?.includes(text),
  ) ?? null;
