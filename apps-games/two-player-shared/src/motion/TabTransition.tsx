import { useLayoutEffect, useRef } from "preact/hooks";
import { type Routes, TAB_NAMES } from "../shell/routes";
export function TabTransition({ screen, reduced }: { screen: keyof Routes; reduced: boolean }) {
  const last = useRef(screen);
  useLayoutEffect(() => {
    const prev = last.current;
    last.current = screen;
    const from = TAB_NAMES.findIndex((t) => t === prev);
    const to = TAB_NAMES.findIndex((t) => t === screen);
    if (screen === prev || (to < 0 && screen !== "card")) return;
    const animations: Animation[] = [];
    const parent = document.querySelector(".duo-app");
    if (!parent) return;
    const enter = () => {
      const view = parent.querySelector<HTMLElement>(".wg-screen");
      if (!view) return;
      observer.disconnect();
      if (!parent.querySelector(".dock :focus")) {
        view.tabIndex = -1;
        view.focus({ preventScroll: true });
      }
      if (reduced || !view.animate) return;
      const direction = screen === "card" ? 1 : prev === "card" ? -1 : Math.sign(to - from);
      const options = { duration: 340, easing: "cubic-bezier(.2,.8,.25,1)" };
      animations.push(
        view.animate(
          [
            { transform: "translateX(" + direction * 12 + "%) scale(.97)", opacity: 0.4 },
            { transform: "none", opacity: 1 },
          ],
          options,
        ),
      );
      const selected = parent.querySelector('.dock [aria-current="page"]');
      const old = parent.querySelectorAll(".dock__tab")[from];
      const icon = selected?.querySelector("svg");
      if (icon)
        animations.push(
          icon.animate(
            [{ transform: "none" }, { transform: "translateY(-5px)" }, { transform: "none" }],
            options,
          ),
        );
      if (old && selected) {
        const delta = old.getBoundingClientRect().left - selected.getBoundingClientRect().left;
        animations.push(
          selected
            .querySelector(".tab-marker")!
            .animate(
              [{ transform: "translateX(" + delta + "px)" }, { transform: "none" }],
              options,
            ),
        );
      }
    };
    const observer = new MutationObserver(enter);
    observer.observe(parent, { childList: true, subtree: true });
    enter();
    return () => {
      observer.disconnect();
      for (const a of animations) a.cancel();
    };
  }, [screen, reduced]);
  return null;
}
