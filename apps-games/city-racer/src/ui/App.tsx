import type { TouchInput } from "@city-drive/app/src/input/touch";
import type { HudView, Screen } from "../game/session";
import type { Saved } from "../game/storage";
import { Hud } from "./Hud";
import type { MapShape } from "./Minimap";
import { type Actions, Screens } from "./Screens";
import { Touch } from "./Touch";

export interface AppProps {
  screen: Screen;
  hud: HudView;
  shape: MapShape;
  actions: Actions;
  saved: Pick<Saved, "quality" | "autoGas">;
  touch: TouchInput;
  touchUi: boolean;
  portrait: boolean;
  /** The browser took the picture away. */
  lost: boolean;
  mapUrl: string;
}

export function App(props: AppProps) {
  const { screen, touchUi } = props;
  return (
    <div class={touchUi ? "app touch-ui" : "app"}>
      {(screen === "race" || screen === "pause") && <Hud hud={props.hud} shape={props.shape} />}
      {screen === "race" && (
        <button
          type="button"
          class="pause-button"
          aria-label="Pause"
          onClick={props.actions.togglePause}
        >
          II
        </button>
      )}
      {screen === "race" && touchUi && <Touch input={props.touch} autoGas={props.saved.autoGas} />}
      <Screens screen={screen} actions={props.actions} saved={props.saved} mapUrl={props.mapUrl} />
      {props.portrait && <div class="cover">Turn your phone sideways</div>}
      {props.lost && (
        <div class="cover" role="alert">
          <p>The picture was lost. Wait a moment, or reload.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      )}
    </div>
  );
}
