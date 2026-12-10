import { createLifecycle, injectKitStyles } from "@web-games/kit";
import { render } from "preact";
import { App } from "./App";

injectKitStyles();

const lifecycle = createLifecycle();
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: "#2A1B12" });

const root = document.getElementById("app");
if (root) render(<App />, root);
