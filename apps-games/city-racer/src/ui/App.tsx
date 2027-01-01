import type { TouchInput } from "@city-drive/app/src/input/touch";
import { ordinal } from "../game/racers";
import type { Results } from "../game/raceView";
import type { HudView, Screen } from "../game/session";
import type { RaceBest } from "../game/storage";
import { Hud } from "./Hud";
import type { MapShape } from "./Minimap";
import { type Actions, type Menu, Screens } from "./Screens";
import { Touch } from "./Touch";

export interface AppProps {
  screen: Screen;
  hud: HudView;
  shape: MapShape;
  actions: Actions;
  saved: Menu;
  best?: RaceBest | undefined;
  results?: Results | undefined;
  focusLevel?: boolean | undefined;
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
      {screen === "race" && <Hud hud={props.hud} shape={props.shape} touchUi={touchUi} />}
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
      {screen === "race" && touchUi && (
        <Touch input={props.touch} autoGas={props.saved.autoGas} corner={props.hud.corner} />
      )}
      <Screens
        screen={screen}
        actions={props.actions}
        saved={props.saved}
        best={props.best}
        results={props.results}
        focusLevel={props.focusLevel}
        mapUrl={props.mapUrl}
      />
      {/* Always here, so that what arrives in it is read out. */}
      <div class="spoken" aria-live="polite">
        {screen === "results" && props.results && `${ordinal(props.results.place)} place`}
      </div>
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
