import { applyTheme, injectKitStyles } from "@web-games/kit";
import { render } from "preact";
import { App } from "./App";
import { injectGameStyles } from "./styles";
import { THEME_TOKENS } from "./theme";

injectKitStyles();
applyTheme(THEME_TOKENS);
injectGameStyles();

const root = document.getElementById("app");
if (root) render(<App />, root);
