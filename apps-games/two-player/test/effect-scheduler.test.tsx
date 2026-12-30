import { render } from "preact";
import { useEffect } from "preact/hooks";
import { expect, it, vi } from "vitest";
import { mountApp, settle } from "../../two-player-shared/test/helpers";

it("delivers effect sounds even when the host never paints a frame", async () => {
  const { host, services, audioPlayed } = await mountApp();
  const raf = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(() => 1);
  function Sound() {
    useEffect(() => {
      services.feel.emit("score");
    }, []);
    return null;
  }
  try {
    render(<Sound />, host);
    await settle();
    expect(audioPlayed).toEqual(["score"]);
  } finally {
    raf.mockRestore();
    render(null, host);
    host.remove();
  }
});
