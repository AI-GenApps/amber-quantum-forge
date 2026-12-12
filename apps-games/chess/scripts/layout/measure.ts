import type { Finding, Page, Viewport } from "./types";

export const GUTTER_PX = 16;
export const HIT_MIN_PX = 44;
export const PHONE_MAX_WIDTH = 430;
export const DESKTOP_MIN_WIDTH = 900;

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

export interface Measurements {
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly scrollWidth: number;
  /** scrollWidth and clientWidth of the scrolling outlet (it clips sideways overflow silently). */
  readonly outlet: { scrollWidth: number; clientWidth: number } | null;
  /** Visible controls and game regions that start or end outside the viewport horizontally. */
  readonly offscreenX: Array<{ name: string; left: number; right: number }>;
  readonly backdrop: Box | null;
  readonly frame: Box | null;
  readonly board: Box | null;
  readonly toolbar: Box | null;
  readonly moves: Box | null;
  /** Scroll metrics of the move list (it must scroll inside its own box, never push the toolbar away). */
  readonly movesScroll: { scrollHeight: number; clientHeight: number } | null;
  readonly panels: Box[];
  readonly small: Array<{ name: string; width: number; height: number }>;
  readonly dailyOverlap: boolean;
  /** Home navigation panel opacity and label contrast against bright key art. */
  readonly navLegibility: { panelAlpha: number; worstContrast: number } | null;
  readonly appNav: Box | null;
  readonly fontsOk: boolean;
}

/** Runs inside the page: gathers every rectangle the rules need. */
const collect = (): Measurements => {
  const box = (element: Element | null): Box | null => {
    if (element === null) return null;
    const r = element.getBoundingClientRect();
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    };
  };
  const visible = (element: Element): boolean => {
    const r = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return r.width > 0 && r.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  };
  const controls = [
    ...document.querySelectorAll(
      'button, [role="button"], [role="radio"], [role="switch"], [role="tab"], a[href], input, select',
    ),
  ].filter(visible);
  const small = controls
    .map((element) => {
      const r = element.getBoundingClientRect();
      const label = (element.getAttribute("aria-label") ?? element.textContent ?? "").trim();
      return {
        name: `${element.tagName.toLowerCase()} ${label.slice(0, 30)}`,
        width: r.width,
        height: r.height,
      };
    })
    .filter((entry) => entry.width < 43.5 || entry.height < 43.5);
  const daily = [".ch-daily-title", ".ch-streak-line", ".ch-daily-btn .ch-muted"]
    .map((selector) => document.querySelector(selector))
    .filter((element): element is Element => element !== null)
    .map((element) => element.getBoundingClientRect());
  let overlap = false;
  for (let a = 0; a < daily.length; a += 1) {
    for (let b = a + 1; b < daily.length; b += 1) {
      const x = daily[a];
      const y = daily[b];
      if (x && y && x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom) {
        overlap = true;
      }
    }
  }
  const navLegibility = ((): { panelAlpha: number; worstContrast: number } | null => {
    const nav = document.querySelector(".ch-app-nav");
    if (nav === null || document.querySelector('[data-screen="home"]') === null) return null;
    const parse = (value: string): [number, number, number, number] => {
      const m = value.match(/rgba?\(([^)]+)\)/);
      const p = (m?.[1] ?? "0,0,0,0")
        .split(/[ ,/]+/)
        .filter(Boolean)
        .map(Number);
      return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 1];
    };
    const lum = (c: readonly number[]): number => {
      const lin = (v: number): number => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(c[0] ?? 0) + 0.7152 * lin(c[1] ?? 0) + 0.0722 * lin(c[2] ?? 0);
    };
    const [r, g, b, a] = parse(getComputedStyle(nav).backgroundColor);
    const worstBg = [r, g, b].map((v) => v * a + 255 * (1 - a));
    let worst = Number.POSITIVE_INFINITY;
    for (const label of nav.querySelectorAll("button span")) {
      const fg = parse(getComputedStyle(label).color);
      const l1 = Math.max(lum(fg), lum(worstBg));
      const l2 = Math.min(lum(fg), lum(worstBg));
      worst = Math.min(worst, (l1 + 0.05) / (l2 + 0.05));
    }
    return { panelAlpha: a, worstContrast: worst };
  })();
  const outletElement = document.querySelector(".ch-outlet");
  const regions = [
    ...document.querySelectorAll(
      ".ch-board-frame, .ch-tools, .ch-moves, .ch-moves-empty, .ch-panel, .ch-game-bar, .ch-game-grid",
    ),
    ...controls,
  ].filter(visible);
  // Controls inside an intentional horizontal scroller (the opponent carousel) may extend past it.
  const inScroller = (element: Element): boolean => {
    for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
      const overflowX = getComputedStyle(parent).overflowX;
      if (
        (overflowX === "auto" || overflowX === "scroll") &&
        parent.scrollWidth > parent.clientWidth + 1
      ) {
        return !parent.classList.contains("ch-outlet");
      }
    }
    return false;
  };
  const offscreenX = regions
    .filter((element) => !inScroller(element))
    .map((element) => {
      const r = element.getBoundingClientRect();
      const label = (element.getAttribute("aria-label") ?? element.textContent ?? "").trim();
      return {
        name: `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 24)} ${label.slice(0, 24)}`,
        left: r.left,
        right: r.right,
      };
    })
    .filter((entry) => entry.left < -0.5 || entry.right > window.innerWidth + 0.5);
  return {
    innerWidth: window.innerWidth,
    outlet:
      outletElement === null
        ? null
        : { scrollWidth: outletElement.scrollWidth, clientWidth: outletElement.clientWidth },
    offscreenX,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    backdrop: box(document.querySelector(".ch-backdrop")),
    frame: box(document.querySelector(".ch-board-frame")),
    board: box(document.querySelector("svg[data-board]")),
    toolbar: box(document.querySelector('.ch-tools[role="toolbar"]')),
    moves: box(document.querySelector(".ch-moves, .ch-moves-empty")),
    movesScroll: (() => {
      const list = document.querySelector(".ch-moves");
      return list === null
        ? null
        : { scrollHeight: list.scrollHeight, clientHeight: list.clientHeight };
    })(),
    panels: [...document.querySelectorAll(".ch-panel")].map((e) => box(e) as Box),
    appNav: (() => {
      const nav = document.querySelector(".ch-app-nav");
      if (nav === null) return null;
      const style = getComputedStyle(nav);
      return style.display === "none" || style.visibility === "hidden" ? null : box(nav);
    })(),
    small,
    dailyOverlap: overlap,
    navLegibility,
    fontsOk: ["Cinzel", "Inter", "JetBrains Mono"].every((family) =>
      [...document.fonts].some(
        (face) => face.family.replaceAll('"', "") === family && face.status !== "error",
      ),
    ),
  };
};

export const measure = (page: Page): Promise<Measurements> => page.evaluate(collect, null);

const screenKeys = (screen: string): { game: boolean; board: boolean } => ({
  game: screen.startsWith("game") || screen === "pass",
  board: screen.startsWith("game") || screen === "pass" || screen === "puzzle",
});

/** Turns the measurements of one screen at one viewport into findings. */
export const check = (viewport: Viewport, screen: string, m: Measurements): Finding[] => {
  const label = `${viewport.width}x${viewport.height}`;
  const out: Finding[] = [];
  const fail = (rule: string, detail: string): void => {
    out.push({ viewport: label, screen, rule, detail });
  };
  const { game, board } = screenKeys(screen);
  const hiddenNav = ["setup", "game", "game-long", "pass"].includes(screen);
  if (hiddenNav && m.appNav !== null) {
    fail("app-nav-hidden-in-game", "navigation remains visible");
  }
  if (!hiddenNav && m.appNav === null) fail("app-nav-present", "navigation is missing");
  if (m.appNav !== null && m.appNav.bottom > m.innerHeight + 0.5) {
    fail("app-nav-in-viewport", `${m.appNav.top.toFixed(0)} to ${m.appNav.bottom.toFixed(0)}`);
  }
  if (m.scrollWidth > m.innerWidth) {
    fail("no-horizontal-scroll", `scrollWidth ${m.scrollWidth} > ${m.innerWidth}`);
  }
  if (m.outlet !== null && m.outlet.scrollWidth > m.outlet.clientWidth + 0.5) {
    fail("outlet-no-sideways-overflow", `${m.outlet.scrollWidth} > ${m.outlet.clientWidth}`);
  }
  for (const entry of m.offscreenX) {
    fail(
      "inside-viewport-x",
      `${entry.name} spans ${entry.left.toFixed(0)}-${entry.right.toFixed(0)} of ${m.innerWidth}`,
    );
  }
  const backdrop = m.backdrop;
  const availableHeight = m.innerHeight - (m.appNav?.height ?? 0);
  if (
    backdrop !== null &&
    (backdrop.height < availableHeight - 1 || backdrop.width < m.innerWidth - 1)
  ) {
    fail("backdrop-fills-viewport", `${backdrop.width}x${backdrop.height}`);
  }
  for (const entry of m.small) {
    fail("hit-target-44", `${entry.name} is ${entry.width.toFixed(1)}x${entry.height.toFixed(1)}`);
  }
  if (m.navLegibility !== null) {
    if (m.navLegibility.panelAlpha < 0.85) {
      fail("app-nav-opaque", `panel alpha ${m.navLegibility.panelAlpha.toFixed(2)} < 0.85`);
    }
    if (m.navLegibility.worstContrast < 4.5) {
      fail(
        "app-nav-contrast",
        `worst label contrast ${m.navLegibility.worstContrast.toFixed(2)} < 4.5 over bright art`,
      );
    }
  }
  if (m.dailyOverlap) fail("daily-card-no-overlap", "daily card text overlaps");
  if (!m.fontsOk) fail("fonts-loaded", "Cinzel, Inter or JetBrains Mono missing");
  const frame = m.frame;
  if (board && frame !== null && viewport.width <= PHONE_MAX_WIDTH) {
    if (frame.left < GUTTER_PX - 0.5 || m.innerWidth - frame.right < GUTTER_PX - 0.5) {
      fail("board-gutter-16", `frame ${frame.left.toFixed(1)} to ${frame.right.toFixed(1)}`);
    }
    if (m.board !== null && m.board.width < 8 * 38) fail("board-large", `${m.board.width}`);
  }
  if (game) {
    const tools = m.toolbar;
    if (tools === null) fail("toolbar-present", "no toolbar");
    else if (viewport.width >= DESKTOP_MIN_WIDTH || m.innerHeight >= 700) {
      if (tools.top < 0 || tools.bottom > m.innerHeight + 0.5) {
        fail("toolbar-in-viewport", `${tools.top.toFixed(0)} to ${tools.bottom.toFixed(0)}`);
      }
    }
    // Two columns only in landscape; portrait tablets (iPad) keep the stacked layout.
    if (viewport.width >= DESKTOP_MIN_WIDTH && viewport.width >= viewport.height) {
      if (m.moves === null || m.moves.bottom > m.innerHeight || m.moves.top < 0) {
        fail("moves-in-viewport", "move list is cut off");
      }
      const last = m.panels.at(-1);
      if (last !== undefined && (last.bottom > m.innerHeight + 0.5 || last.top < 0)) {
        fail(
          "panels-in-viewport",
          `bottom panel ${last.top.toFixed(0)} to ${last.bottom.toFixed(0)}`,
        );
      }
      if (screen === "game-long") {
        const scroll = m.movesScroll;
        if (scroll === null || scroll.scrollHeight <= scroll.clientHeight + 1) {
          fail(
            "moves-scroll-internally",
            scroll === null ? "no move list" : `${scroll.scrollHeight} <= ${scroll.clientHeight}`,
          );
        }
      }
      const panel = m.panels[0];
      if (frame !== null && panel !== undefined && frame.right > panel.left) {
        fail("two-columns", "board overlaps the player column");
      }
      if (frame !== null && frame.bottom > m.innerHeight)
        fail("board-fits-height", `${frame.bottom}`);
    }
    if (m.panels.length !== 2) fail("two-player-panels", `${m.panels.length} panels`);
  }
  return out;
};
