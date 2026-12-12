import {
  buildHistoryRecord,
  createGame,
  type HistoryRecord,
  PUZZLES,
  parseDate,
  WHITE,
} from "@web-games/chess-core";
import type { ChessSave } from "../../src/save/types";
import { createTestEnv, flush, mountApp, type RouteSpec } from "../helpers/env";
import { withStars } from "../helpers/puzzles";

export const mate = (): HistoryRecord => {
  const game = createGame();
  for (const san of ["f3", "e5", "g4", "Qh4#"]) game.play(san);
  return buildHistoryRecord(game, {
    id: "g1",
    date: parseDate("2026-12-09") ?? { year: 2026, month: 12, day: 9 },
    opponent: "pip",
    playerColor: WHITE,
    rated: true,
    ratingChange: -12,
  });
};

export type Profile = "default" | "high-contrast" | "reduced-motion";

export const PROFILES: readonly Profile[] = ["default", "high-contrast", "reduced-motion"];

export const seeded =
  (profile: Profile) =>
  (base: ChessSave): ChessSave => ({
    ...withStars(30)(base),
    history: [mate()],
    onboardingDone: true,
    settings: {
      ...base.settings,
      highContrast: profile === "high-contrast",
      reducedMotion: profile === "reduced-motion",
    },
  });

const ROUTES: readonly RouteSpec[] = [
  { name: "onboarding" },
  { name: "designPicker" },
  { name: "home" },
  { name: "setup", params: { mode: "ai" } },
  { name: "setup", params: { mode: "pass" } },
  { name: "game", params: { mode: "ai", opponent: "pip", side: "white", resume: false } },
  { name: "game", params: { mode: "pass", opponent: null, side: "white", resume: false } },
  { name: "chapters" },
  { name: "puzzleList", params: { chapter: 1 } },
  { name: "puzzleList", params: { chapter: 4 } },
  { name: "puzzle", params: { id: PUZZLES[0]?.id ?? "" } },
  { name: "daily" },
  { name: "dailyPlay", params: { date: "2026-12-10" } },
  { name: "archive" },
  { name: "stats" },
  { name: "history" },
  { name: "replay", params: { id: "g1" } },
  { name: "settings" },
  { name: "settingsSection", params: { section: "appearance" } },
  { name: "settingsSection", params: { section: "board" } },
  { name: "settingsSection", params: { section: "sound" } },
  { name: "settingsSection", params: { section: "profile" } },
  { name: "settingsSection", params: { section: "help" } },
  { name: "howto", params: { page: "board" } },
  { name: "howto", params: { page: "special" } },
  { name: "howto", params: { page: "ending" } },
  { name: "howto", params: { page: "notation" } },
  { name: "howto", params: { page: "puzzles" } },
  { name: "howto", params: { page: "daily" } },
  { name: "about" },
];

export const INTERACTIVE =
  'button, [role="button"], [role="switch"], [role="tab"], [role="radio"], [role="gridcell"], a[href], input, select, textarea, [tabindex="0"]';

export const accessibleName = (el: Element): string => {
  const label = el.getAttribute("aria-label");
  if (label !== null && label.trim() !== "") return label.trim();
  const by = el.getAttribute("aria-labelledby");
  if (by !== null) {
    const text = by
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ")
      .trim();
    if (text !== "") return text;
  }
  const title = el.getAttribute("title");
  if (title !== null && title.trim() !== "") return title.trim();
  const own = (el.textContent ?? "").trim();
  if (own !== "") return own;
  return el.querySelector("svg title")?.textContent?.trim() ?? "";
};

export const describeEl = (el: Element): string =>
  `<${el.tagName.toLowerCase()} class="${el.getAttribute("class") ?? ""}">`;

export const routeLabel = (route: RouteSpec): string =>
  `${route.name}${"params" in route ? ` ${JSON.stringify(route.params)}` : ""}`;

export const sweep = async (
  profile: Profile,
  check: (root: HTMLElement, label: string) => void,
): Promise<void> => {
  for (const route of ROUTES) {
    const test = await createTestEnv({ route, save: seeded(profile) });
    const mounted = await mountApp(test.env);
    await flush(6);
    check(mounted.container, `${profile}/${routeLabel(route)}`);
    mounted.unmount();
    document.body.replaceChildren();
  }
};
