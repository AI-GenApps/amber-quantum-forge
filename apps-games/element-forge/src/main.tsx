import { createLifecycle, injectKitStyles } from "@web-games/kit";
import { render } from "preact";
import { App } from "./App";
import { GAME_BACKGROUND } from "./brand";

injectKitStyles();

const lifecycle = createLifecycle();
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: GAME_BACKGROUND });

const root = document.getElementById("app");
if (root) render(<App />, root);
