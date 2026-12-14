import { createMemoryAdapter, injectKitStyles } from "@web-games/kit";
import { PEOPLE } from "@web-games/lost-parcel-desk-core";
import { render } from "preact";
import { App } from "../src/App";
import { Recipient } from "../src/art/Recipient";
import { createPreload } from "../src/boot/preload";
import { createAppRouter } from "../src/nav";
import type { AppContextValue } from "../src/state/app";
import { AppContext } from "../src/state/app";
import { createServices, loadServices } from "../src/state/services";
import { installTheme } from "../src/theme/install";
import { solveActive } from "./fixtures/game";
import "../src/styles.css";
import "../src/screens.css";
import "../src/post.css";
import "../src/motion.css";
import "../src/onboarding/onboarding.css";

const clock = () => new Date(2026, 9, 21, 12);
const services = createServices(createMemoryAdapter(), { clock });
const params = new URLSearchParams(location.search);
const screen = params.get("screen");
const router = createAppRouter();
const outcome: AppContextValue["outcome"] = { last: null };
injectKitStyles();
await createPreload()(() => undefined);
await loadServices(services);
const { game, settings } = services;
await settings.set({ reducedMotion: params.has("reduced") });
await game.markFlag("tutorial-done");
router.reset("home");
if (screen === "campaign" || screen === "daily" || screen === "resume") {
  const daily = screen === "daily";
  const started = daily ? await game.startDaily() : await game.startCase("01");
  if (!started.ok) throw new Error("Could not begin the fixture case");
  if (screen !== "resume") {
    const result = await solveActive(game);
    if (!result.ok || !result.closed) throw new Error("Could not solve the fixture case");
    outcome.last = result;
    router.push("reveal", daily ? { daily: true } : { caseId: "01" });
  }
}
const app: AppContextValue = {
  game,
  settings,
  router,
  outcome,
  clock,
  share: async () => ({ path: "clipboard", ok: true, cancelled: false }),
};
if (screen === "cast") {
  installTheme({ themeId: "mustard-riso", highContrast: false, reducedMotion: true });
  render(
    <AppContext.Provider value={app}>
      <main
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4,1fr)",
          padding: "20px",
          rowGap: "24px",
        }}
      >
        {PEOPLE.map((person) => (
          <div key={person.id} style={{ display: "grid", justifyItems: "center", gap: "12px" }}>
            <Recipient name={person.name} slot={person.portraitSlot} />
            <strong>{person.name}</strong>
          </div>
        ))}
      </main>
    </AppContext.Provider>,
    document.body,
  );
} else {
  render(<App app={app} />, document.body);
}
