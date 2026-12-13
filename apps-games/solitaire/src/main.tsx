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
  lifecycle.onResume(() => void env.audio.resume());
  env.audio.installUnlock(document);
  if (root) render(<App env={env} />, root);
};

void start();
