import { createLifecycle, injectKitStyles } from "@web-games/kit";
import { render } from "preact";
import { App } from "./shell/App";
import { installTheme, PALETTE } from "./theme";

injectKitStyles();
installTheme();

const lifecycle = createLifecycle();
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: PALETTE.ink });

const root = document.getElementById("app");
if (root) render(<App />, root);
