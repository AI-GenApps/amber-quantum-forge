import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, test, vi } from "vitest";
import { mountApp } from "../../../test/helpers";
import { ServicesContext } from "../../shell/services";
import { HoldCard } from "./HoldCard";

test("the secret is in the page only while the card is held", async () => {
  const { host, services } = await mountApp();
  document.body.append(host);
  act(() =>
    render(
      <ServicesContext.Provider value={services}>
        <HoldCard label="Animals" line="ZZWORD" note="Keep it secret" />
      </ServicesContext.Provider>,
      host,
    ),
  );
  const card = host.querySelector("button")!;
  const secret = () => document.documentElement.outerHTML.includes("ZZWORD");
  const fire = (target: EventTarget, event: Event) => act(() => void target.dispatchEvent(event));
  const press = () => fire(card, new PointerEvent("pointerdown", { bubbles: true }));
  vi.useFakeTimers();
  try {
    expect(secret()).toBe(false);
    for (const release of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) {
      press();
      expect(secret(), release).toBe(true);
      fire(card, new Event(release.toLowerCase(), { bubbles: true }));
      expect(secret(), release).toBe(false);
    }
    press();
    fire(window, new Event("blur"));
    expect(secret()).toBe(false);
    press();
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    fire(document, new Event("visibilitychange"));
    visibility.mockRestore();
    expect(secret()).toBe(false);
    const key = () =>
      fire(card, new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    key();
    expect(secret()).toBe(true);
    key();
    expect(secret()).toBe(false);
    key();
    act(() => void vi.advanceTimersByTime(5000));
    expect(secret()).toBe(false);
  } finally {
    vi.useRealTimers();
    render(null, host);
    host.remove();
  }
});
