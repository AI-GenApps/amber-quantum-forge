import { IconButton, ProgressBar } from "@web-games/kit";
import { Sprite } from "../art/Sprite";
import { HeartIcon, PauseIcon, SwapIcon } from "../components/icons";
import { championName, championReady, type HudState } from "./hud";
import type { Launch } from "./launch";
import { worldName } from "./launch";

const CHAMPION_FRAME = [
  "",
  "champion-kiln-golem",
  "champion-lumen-weaver",
  "champion-sunlance-knight",
  "champion-hush-bell",
  "champion-gale-heron",
] as const;

export interface HudTopProps {
  readonly launch: Launch;
  readonly hud: HudState;
  readonly onPause: () => void;
}

/** Level name, tower health, cannon integrity and the pause button. */
export function HudTop({ launch, hud, onPause }: HudTopProps) {
  const tower = Math.round(hud.tower * 100);
  return (
    <header class="cc-hud-top">
      <IconButton label="Pause" variant="secondary" onClick={onPause}>
        <PauseIcon />
      </IconButton>
      <div class="cc-hud-title">
        <strong>{launch.title}</strong>
        <span>{worldName(launch.world)}</span>
      </div>
      <div
        class="cc-hud-integrity"
        role="img"
        aria-label={`Cannon integrity ${hud.integrity} of ${hud.maxIntegrity}`}
      >
        <HeartIcon size={20} />
        <span>
          {hud.integrity}/{hud.maxIntegrity}
        </span>
      </div>
      <div class="cc-hud-tower">
        <span class="cc-hud-tower__label">Spire {tower}%</span>
        <ProgressBar value={tower} label="Spire health" class="cc-tower-bar" />
      </div>
      <p class="cc-hud-keys" aria-hidden="true">
        Move: arrows or A / D. Space calls the champion, S swaps the light, P pauses.
      </p>
    </header>
  );
}

export interface HudBottomProps {
  readonly hud: HudState;
  readonly onChampion: () => void;
  readonly onSwap: () => void;
}

/** Crowd count, the Lantern Swap button and the champion button with its charge ring. */
export function HudBottom({ hud, onChampion, onSwap }: HudBottomProps) {
  const ready = championReady(hud);
  const percent = Math.round(hud.charge * 100);
  const name = championName(hud.champion);
  const label =
    hud.champion === 0
      ? "No champion equipped"
      : hud.championLive
        ? `${name} is on the field`
        : ready
          ? `Call ${name}`
          : `${name} charging, ${percent} percent`;
  return (
    <footer class="cc-hud-bottom">
      <div class="cc-crowd" role="img" aria-label={`${hud.crowd} glims in your crowd`}>
        <span class="cc-crowd__n">{hud.crowd}</span>
        <span class="cc-crowd__label">crowd</span>
      </div>
      {hud.hasTint ? (
        <button
          type="button"
          class="cc-swap"
          aria-label={`Swap lantern light, now ${hud.tint === 0 ? "warm" : "cool"}`}
          onClick={onSwap}
        >
          <span
            class={`cc-light cc-light--${hud.tint === 0 ? "warm" : "cool"}`}
            aria-hidden="true"
          />
          <SwapIcon size={20} />
          <span class="cc-swap__label">{hud.tint === 0 ? "Warm" : "Cool"}</span>
        </button>
      ) : null}
      <button
        type="button"
        class={`cc-champ${ready ? " cc-champ--ready" : ""}`}
        style={{ "--cc-charge": `${percent}` }}
        disabled={!ready}
        aria-label={label}
        data-ready={ready}
        onClick={onChampion}
      >
        <span class="cc-champ__ring" aria-hidden="true">
          {hud.champion > 0 ? (
            <Sprite frame={CHAMPION_FRAME[hud.champion] as string} height={44} color="#FFB84D" />
          ) : null}
        </span>
        <span class="cc-champ__label">
          {hud.champion === 0 ? "No champion" : ready ? "Call!" : `${percent}%`}
        </span>
      </button>
    </footer>
  );
}
