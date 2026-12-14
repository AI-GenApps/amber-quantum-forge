import { injectOnlineStyles } from "@web-games/arcade-online";
import { configureGamePrivacy, injectKitStyles } from "@web-games/kit";
import { render } from "preact";
import { App } from "./app/App";
import { createEnv } from "./app/env";
import { GAME_BACKGROUND } from "./brand";
import { defaultAppSettings } from "./settings/settings";
import { injectGameStyles } from "./theme/styles";
import { applyAppearance } from "./theme/tokens";

// Styles and theme go in before the first paint; the saved settings are applied once loaded.
injectKitStyles();
configureGamePrivacy("hex-hive");
injectGameStyles();
injectOnlineStyles();
applyAppearance(defaultAppSettings(), false);

const env = createEnv();
void env.lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: GAME_BACKGROUND });

const root = document.getElementById("app");
if (root) render(<App env={env} />, root);
