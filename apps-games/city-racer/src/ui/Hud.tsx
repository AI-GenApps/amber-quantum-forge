import type { HudView } from "../game/session";
import { formatDelta, formatTime } from "./format";
import { type MapShape, Minimap } from "./Minimap";

export function Hud({ hud, shape }: { hud: HudView; shape: MapShape }) {
  return (
    <div class="hud">
      <div class="hud-top">
        <div class="hud-lap">Lap {hud.lap}</div>
        <div class="hud-time" data-testid="lap-time">
          {formatTime(hud.time)}
        </div>
        <div class="hud-small">
          {hud.best !== undefined && <span>Best {formatTime(hud.best)}</span>}
          {hud.last !== undefined && <span>Last {formatTime(hud.last)}</span>}
        </div>
        {hud.split !== undefined && (
          <div class={`hud-split ${hud.split <= 0 ? "ahead" : "behind"}`}>
            {formatDelta(hud.split)}
          </div>
        )}
        {hud.street && <div class="hud-street">{hud.street}</div>}
      </div>
      <div class="hud-centre" aria-live="polite">
        {hud.countdown > 0 && <div class="hud-count">{hud.countdown}</div>}
        {hud.countdown === 0 && hud.go && <div class="hud-count">GO</div>}
        {hud.wrongWay && <div class="hud-wrong">Wrong way</div>}
        {hud.stuck && <div class="hud-stuck">Hold Brake to reverse, or Reset</div>}
        {hud.banner && (
          <div class="hud-banner">
            <span>{hud.banner.best ? "New best lap" : "Lap finished"}</span>
            <strong>{formatTime(hud.banner.time)}</strong>
          </div>
        )}
      </div>
      <div class="hud-speed">
        <strong data-testid="speed">{hud.kmh}</strong>
        <span>km/h</span>
      </div>
      <Minimap
        shape={shape}
        x={hud.x}
        z={hud.z}
        fx={hud.fx}
        fz={hud.fz}
        next={hud.nextCheckpoint}
      />
    </div>
  );
}
