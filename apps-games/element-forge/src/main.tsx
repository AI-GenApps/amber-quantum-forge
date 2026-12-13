import { injectKitStyles } from "@web-games/kit";
import { render } from "preact";
import { App } from "./app/App";
import { createRealEnv } from "./app/env";
import { GAME_BACKGROUND } from "./brand";
import { injectGameStyles } from "./theme/styles";

injectKitStyles();
injectGameStyles();

const env = createRealEnv();
void env.lifecycle?.setupDisplay({ lockPortrait: true, statusBarColor: GAME_BACKGROUND });

const root = document.getElementById("app");
if (root) render(<App env={env} />, root);
