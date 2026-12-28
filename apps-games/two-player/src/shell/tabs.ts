import type { Router } from "@web-games/kit";
import type { Routes, TabName } from "./routes";

/**
 * Moves between the dock's tabs. The stack never grows past Games plus one tab, so back from any
 * tab returns to Games and back from Games leaves the app.
 */
export const goTab = (router: Router<Routes>, tab: TabName): void => {
  const current = router.current.name;
  if (current === tab) return;
  if (tab === "home") {
    if (!router.popTo("home")) router.reset("home");
  } else if (current === "home") router.push(tab);
  else router.replace(tab);
};
