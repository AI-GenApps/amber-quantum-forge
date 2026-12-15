import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import type { ArenaHandle, MountArena } from "../src/arena/pixiArena";
import { GAME_TAGLINE, GAME_TITLE } from "../src/brand";

let container: HTMLElement | null = null;
afterEach(() => {
  if (container) render(null, container);
  container?.remove();
  container = null;
});

const mountApp = async (mount: MountArena): Promise<HTMLElement> => {
  container = document.createElement("div");
  document.body.appendChild(container);
  await act(() => {
    render(<App mount={mount} />, container as HTMLElement);
  });
  await act(async () => {
    await Promise.resolve();
  });
  return container;
};

const stubHandle = (): ArenaHandle => ({
  canvas: document.createElement("canvas"),
  destroy: vi.fn(),
});

describe("boot screen", () => {
  it("shows the brand name and tagline", async () => {
    const app = await mountApp(async () => stubHandle());
    expect(app.querySelector("h1")?.textContent).toBe(GAME_TITLE);
    expect(app.textContent).toContain(GAME_TAGLINE);
    expect(app.querySelector("[data-screen='boot']")).not.toBeNull();
  });

  it("mounts the arena into its host and reports ready", async () => {
    const mount = vi.fn(async (_host: HTMLElement) => stubHandle());
    const app = await mountApp(mount);
    expect(mount).toHaveBeenCalledTimes(1);
    expect(mount.mock.calls[0]?.[0]).toBe(app.querySelector(".cc-arena"));
    expect(app.querySelector(".cc-arena")?.getAttribute("data-arena")).toBe("ready");
  });

  it("destroys the arena when the screen goes away", async () => {
    const handle = stubHandle();
    const app = await mountApp(async () => handle);
    await act(() => {
      render(null, app);
    });
    expect(handle.destroy).toHaveBeenCalledTimes(1);
  });

  it("shows an alert when the arena cannot start", async () => {
    const app = await mountApp(async () => {
      throw new Error("no webgl");
    });
    expect(app.querySelector(".cc-arena")?.getAttribute("data-arena")).toBe("failed");
    expect(app.querySelector("[role='alert']")).not.toBeNull();
  });
});
