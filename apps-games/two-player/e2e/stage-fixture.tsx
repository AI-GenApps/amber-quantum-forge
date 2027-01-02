import {
  createAudioManager,
  createHaptics,
  createLifecycle,
  createMemoryAdapter,
  createRng,
  injectKitStyles,
} from "@web-games/kit";
import { CATALOG } from "@web-games/two-player-shared/catalog";
import { render } from "preact";
import { Board } from "../../two-player-shared/src/online/Board";
import { Race } from "../../two-player-shared/src/online/party/Board";
import type { Session } from "../../two-player-shared/src/online/party/session";
import { TableScreen } from "../../two-player-shared/src/online/party/TableScreen";
import type { StageGame } from "../../two-player-shared/src/online/stage";
import { bootServices } from "../../two-player-shared/src/shell/boot";
import { ServicesContext } from "../../two-player-shared/src/shell/services";
import { installTheme } from "../../two-player-shared/src/theme";
import "../../two-player-shared/src/styles/base.css";
import "../../two-player-shared/src/styles/shell.css";
import "../../two-player-shared/src/styles/layout.css";
import "../../two-player-shared/src/styles/hud.css";
import "../../two-player-shared/src/online/online.css";
import "../../two-player-shared/src/online/party/party.css";

injectKitStyles();
installTheme();
const services = await bootServices({
  games: CATALOG,
  adapter: createMemoryAdapter(),
  audio: createAudioManager(),
  haptics: createHaptics(),
  lifecycle: createLifecycle(),
  rng: createRng(12),
  systemReducedMotion: () => true,
});
const root = document.createElement("main");
root.style.cssText = "margin:46px 0;padding:0;gap:0;overflow:hidden";
document.body.style.margin = "0";
document.body.className = "duo-app duo-reduced";
const room = document.createElement("div");
room.className = "duo-online party";
room.append(root);
document.body.append(room);

async function surface(slug: StageGame, n: number, other: boolean) {
  const session = {
    me: { seat: n },
    players: [{ seat: 1 }, { seat: 2 }],
    connected: true,
    roster: { phase: "playing" },
    group: { summary: { cards: [] } },
    board: { move: 12, die: 4, seats: [1, 2], positions: [34, 28], turn: 1 },
  } as unknown as Session;
  if (slug === "snakes-ladders") return <Race session={session} />;
  if (slug === "poker")
    return (
      <TableScreen
        session={session}
        table={{
          game: slug,
          seq: 4,
          turn: 1,
          winner: null,
          view: {
            board: [1, 14, 30],
            pot: 100,
            players: [1, 2].map((seat) => ({
              seat,
              chips: 950,
              paid: 50,
              folded: false,
              won: 0,
              cards: seat === n ? [2, 17] : [],
            })),
            bet: n === 1 ? { min: 50, max: 950, call: 0, canRaise: true } : null,
          },
        }}
      />
    );
  const entry = CATALOG.find((g) => g.slug === slug);
  if (!entry) throw Error(slug);
  const { game } = await entry.load();
  const seat = n === 1 ? "p1" : "p2";
  const { core } = game;
  const rng = createRng(123);
  let state = core.init({
    firstSeat: other ? (seat === "p1" ? "p2" : "p1") : seat,
    mode: "friend",
    level: null,
    seed: 123,
    options: {},
    rng,
    round: 1,
  });
  if (core.kind === "realtime" && core.step)
    for (let i = 0; i < 10; i++) state = core.step(state, { rng });
  const view = core.view(state, seat);
  return (
    <Board
      match={{
        seat,
        slug,
        game,
        submit: () => false,
        state: { phase: "playing", countdown: 0, scores: { p1: 0, p2: 0 }, view },
      }}
    />
  );
}
const targets: Partial<Record<StageGame, string>> = {
  poker: ".hand b",
  "snakes-ladders": ".party-grid > div",
  "shut-the-box": "button",
  "cannon-duel": "svg.cd-arena",
  "quick-math": '[data-testid^="qm-pill-"]',
  "rock-paper-scissors": 'button[data-testid^="rps-"]',
  "dice-sheet": '[data-testid^="ds-row-"]',
  "dice-sheet-2": '[data-testid^="ds-row-"]',
  "mystery-faces": '[data-testid^="mf-card-"]',
  "animal-quiz": '[data-testid^="aq-card-"]',
  dominoes: ".dom-tile",
  "tint-twist": ".tt-card",
  truco: ".tr-card",
  rummy: ".rm-card",
};
async function drawStage(slug: StageGame, n: number, other = false) {
  render(null, root);
  const content = await surface(slug, n, other);
  render(<ServicesContext.Provider value={services}>{content}</ServicesContext.Provider>, root);
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  const region = root.getBoundingClientRect();
  const visible = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return (
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      Math.min(region.right, rect.right, innerWidth) - Math.max(region.left, rect.left, 0) > 3 &&
      Math.min(region.bottom, rect.bottom, innerHeight) - Math.max(region.top, rect.top, 0) > 3
    );
  };
  const selector = targets[slug] ?? "svg,canvas";
  const surfaces = [...root.querySelectorAll(selector)].filter(visible);
  return surfaces.some((el) => {
    const rect = el.getBoundingClientRect();
    if (selector === "svg,canvas" && (rect.width < 60 || rect.height < 60)) return false;
    if (el instanceof SVGSVGElement)
      return [...el.querySelectorAll("rect,circle,path,polygon,ellipse,image,use,text")].some(
        (child) => !child.closest("defs,clipPath,mask") && visible(child),
      );
    if (el instanceof HTMLCanvasElement) return el.width > 0 && el.height > 0;
    return (
      !!el.textContent?.trim() ||
      [...el.querySelectorAll("svg path,svg circle,svg rect")].some(visible)
    );
  });
}
declare global {
  interface Window {
    drawStage: typeof drawStage;
  }
}
window.drawStage = drawStage;
