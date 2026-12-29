import { render } from "preact";
import { paint } from "../../two-player-shared/src/online/paint";
import { Bars } from "../../two-player-shared/src/online/party/Bars";
import { stageStyle } from "../../two-player-shared/src/online/shape";
import type { StageGame } from "../../two-player-shared/src/online/stage";
import { palettes } from "../../two-player-shared/src/themes/tokens";
import "../../two-player-shared/src/themes/table.css";
import "../../two-player-shared/src/themes/shell.css";
import "./stage-fixture";

const field = document.querySelector("main");
const frame = field?.parentElement;
if (!field || !frame) throw Error("Missing stage");
const top = document.createElement("div");
const bottom = document.createElement("div");
top.style.display = bottom.style.display = "contents";
frame.prepend(top);
frame.append(bottom);
field.className = "room-field";
field.style.margin = "0";
frame.classList.add("room-stage");
const setup = (slug: StageGame, n: number, bounded = true) => {
  frame.dataset.gameId = slug;
  frame.dataset.paint = paint(slug);
  frame.style.setProperty("--stage-height", bounded ? stageStyle(slug)["--stage-height"] : "100%");
  const seat = (seat: number) => ({ seat, mine: seat === n, turn: false });
  render(
    <Bars
      people={[seat(n === 1 ? 2 : 1)]}
      snakes={slug === "snakes-ladders"}
      open={() => undefined}
    />,
    top,
  );
  render(<Bars people={[seat(n)]} snakes={slug === "snakes-ladders"} />, bottom);
};
const apply = (id: keyof typeof palettes) => {
  const root = document.documentElement;
  root.dataset.duoTheme = id;
  for (const [key, value] of Object.entries(palettes[id].style)) root.style.setProperty(key, value);
};
declare global {
  interface Window {
    setupRoom: typeof setup;
    themeRoom: typeof apply;
  }
}
window.setupRoom = setup;
window.themeRoom = apply;
