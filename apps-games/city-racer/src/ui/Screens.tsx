import type { Difficulty, RaceMode } from "@city-racer/core";
import { GAME_TITLE } from "../brand";
import { ordinal } from "../game/racers";
import type { Results } from "../game/raceView";
import { ROUTE_IDS, ROUTES, type RouteId } from "../game/routes";
import type { Screen } from "../game/session";
import type { RaceBest, Saved, Setting } from "../game/storage";
import { Credits, MapCredit } from "./Credits";
import { formatTime } from "./format";
import { Panel } from "./Panel";
import { ResultsPanel } from "./Results";

export interface Actions {
  drive(): void;
  resume(): void;
  restart(): void;
  back(): void;
  skipIntro(): void;
  togglePause(): void;
  open(screen: "settings" | "credits"): void;
  set(change: Partial<Pick<Saved, Setting>>): void;
  /** Another route: the page loads again with its map. */
  route(id: RouteId): void;
  choose(change: { mode?: RaceMode; difficulty?: Difficulty }): void;
  rematch(difficulty?: Difficulty): void;
  quit(toLevels?: boolean): void;
}

export type Menu = Pick<Saved, Setting | "mode" | "difficulty">;

interface Props {
  screen: Screen;
  actions: Actions;
  saved: Menu;
  /** The best race on the chosen level. */
  best?: RaceBest | undefined;
  results?: Results | undefined;
  /** Start the title on the level buttons. */
  focusLevel?: boolean | undefined;
  mapUrl: string;
}

const QUALITY = { auto: "Auto", high: "High", medium: "Medium", low: "Low" } as const;
const MODES = { race: "Race", trial: "Time Trial" } as const;
const LEVELS = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

export function Screens(props: Props) {
  const { screen, actions, saved, mapUrl, best } = props;
  if (screen === "race") return null;
  if (screen === "intro")
    return (
      <button type="button" class="intro-skip" onClick={actions.skipIntro}>
        <span>Press to skip</span>
      </button>
    );
  if (screen === "results")
    return props.results ? <ResultsPanel results={props.results} actions={actions} /> : null;
  const more = (
    <div class="row">
      <button type="button" onClick={() => actions.open("settings")}>
        Settings
      </button>
      <button type="button" onClick={() => actions.open("credits")}>
        Credits
      </button>
    </div>
  );
  if (screen === "title")
    return (
      <Panel key="title" title="Title">
        <h1>{GAME_TITLE}</h1>
        <div class="row routes">
          {ROUTE_IDS.map((id) => (
            <button
              type="button"
              key={id}
              aria-pressed={saved.route === id}
              onClick={() => actions.route(id)}
            >
              {ROUTES[id].name}
            </button>
          ))}
        </div>
        <p class="about">{ROUTES[saved.route].about}</p>
        <div class="row">
          {(Object.keys(MODES) as RaceMode[]).map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={saved.mode === mode}
              onClick={() => actions.choose({ mode })}
            >
              {MODES[mode]}
            </button>
          ))}
        </div>
        {saved.mode === "race" && (
          <div class="row">
            {(Object.keys(LEVELS) as Difficulty[]).map((difficulty) => (
              <button
                type="button"
                key={difficulty}
                aria-pressed={saved.difficulty === difficulty}
                data-focus={(props.focusLevel && saved.difficulty === difficulty) || undefined}
                onClick={() => actions.choose({ difficulty })}
              >
                {LEVELS[difficulty]}
              </button>
            ))}
          </div>
        )}
        {saved.mode === "race" && best && (
          <p class="best">
            Best: {ordinal(best.place)}, {formatTime(best.time)}
          </p>
        )}
        <button type="button" class="primary" onClick={actions.drive}>
          Drive
        </button>
        {more}
        <p class="keys">Arrows or WASD drive, Space drifts, R resets, M mutes, Esc pauses.</p>
        <p class="tip">Sharp corner: brake first, then hold Drift and steer into it.</p>
        <MapCredit />
      </Panel>
    );
  if (screen === "pause")
    return (
      <Panel key="pause" title="Paused">
        <h2>Paused</h2>
        <button type="button" class="primary" onClick={actions.resume}>
          Resume
        </button>
        <button type="button" onClick={actions.restart}>
          Restart
        </button>
        <button type="button" onClick={() => actions.quit()}>
          Title
        </button>
        {more}
        <MapCredit />
      </Panel>
    );
  if (screen === "settings")
    return (
      <Panel key="settings" title="Settings">
        <h2>Settings</h2>
        <fieldset>
          <legend>Picture quality</legend>
          {(Object.keys(QUALITY) as (keyof typeof QUALITY)[]).map((q) => (
            <button
              type="button"
              key={q}
              aria-pressed={saved.quality === q}
              onClick={() => actions.set({ quality: q })}
            >
              {QUALITY[q]}
            </button>
          ))}
        </fieldset>
        <button
          type="button"
          aria-pressed={saved.sound}
          onClick={() => actions.set({ sound: !saved.sound })}
        >
          Sound: {saved.sound ? "on" : "off"}
        </button>
        <button
          type="button"
          aria-pressed={saved.autoGas}
          onClick={() => actions.set({ autoGas: !saved.autoGas })}
        >
          Automatic gas on touch: {saved.autoGas ? "on" : "off"}
        </button>
        <button
          type="button"
          aria-pressed={saved.cornerSigns}
          onClick={() => actions.set({ cornerSigns: !saved.cornerSigns })}
        >
          Corner signs: {saved.cornerSigns ? "on" : "off"}
        </button>
        <button
          type="button"
          aria-pressed={saved.autoBrake}
          onClick={() => actions.set({ autoBrake: !saved.autoBrake })}
        >
          Brake for me at corners: {saved.autoBrake ? "on" : "off"}
        </button>
        <button type="button" class="primary" onClick={actions.back}>
          Back
        </button>
      </Panel>
    );
  return (
    <Panel key="credits" title="Credits">
      <h2>Credits</h2>
      <Credits mapUrl={mapUrl} />
      <button type="button" class="primary" onClick={actions.back}>
        Back
      </button>
    </Panel>
  );
}
