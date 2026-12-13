import { createLifecycle, injectKitStyles } from "@web-games/kit";
import { render } from "preact";
import { App } from "./app/App";
import { createEnv } from "./app/env";
import { loadFonts } from "./theme/fonts";
import { PALETTE } from "./theme/palette";
import "./styles/index";

injectKitStyles();
void loadFonts();

const root = document.getElementById("app");

const start = async (): Promise<void> => {
  const env = await createEnv();
  const lifecycle = createLifecycle();
  void lifecycle.setupDisplay({ lockPortrait: false, statusBarColor: PALETTE.deepTeal });
  lifecycle.onBack(() => env.router.handleBack(), { onExit: () => undefined });
  lifecycle.onPause(() => {
    void env.profile.flush();
    void env.audio.suspend();
  });
  lifecycle.onResume(() => {
    void env.audio.resume();
    env.online.resume();
  });
  // Back on the network: send queued daily results and sync. Does nothing while online is off.
  window.addEventListener("online", () => env.online.resume());
  env.audio.installUnlock(document);
  if (root) render(<App env={env} />, root);
  // After the first paint, so a slow or missing network never delays the table.
  void env.online.start();
};

void start();
