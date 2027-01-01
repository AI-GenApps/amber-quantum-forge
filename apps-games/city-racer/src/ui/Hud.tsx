import { ordinal, RACERS } from "../game/racers";
import type { RaceHud } from "../game/raceView";
import type { HudView } from "../game/session";
import { CornerSign } from "./CornerSign";
import { formatDelta, formatGap, formatTime } from "./format";
import { type MapShape, Minimap } from "./Minimap";

function RaceTop({ race }: { race: RaceHud }) {
  return (
    <>
      <div class="hud-lap">
        Lap {race.lap}/{race.laps}
      </div>
      <div class="hud-time" data-testid="lap-time">
        {formatTime(race.time)}
      </div>
      {race.gap && (
        <div class="hud-small" data-testid="gap">
          {race.gap.name} {formatGap(race.gap.seconds)}
        </div>
      )}
    </>
  );
}

function TrialTop({ hud }: { hud: HudView }) {
  return (
    <>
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
    </>
  );
}

interface Props {
  hud: HudView;
  shape: MapShape;
  touchUi: boolean;
}

export function Hud({ hud, shape, touchUi }: Props) {
  const { race } = hud;
  return (
    <div class="hud">
      <div class={race?.message ? "hud-top with-message" : "hud-top"}>
        {race ? <RaceTop race={race} /> : <TrialTop hud={hud} />}
        {hud.street && <div class="hud-street">{hud.street}</div>}
      </div>
      {race && (
        <div class="hud-place" data-testid="place">
          <strong>{ordinal(race.place)}</strong>
          <span>of {race.of}</span>
        </div>
      )}
      <div class="hud-centre" aria-live="polite">
        {hud.countdown > 0 && <div class="hud-count">{hud.countdown}</div>}
        {hud.countdown === 0 && hud.go && <div class="hud-count">GO</div>}
        {race?.message && <div class="hud-message">{race.message}</div>}
        {hud.wrongWay && <div class="hud-wrong">Wrong way</div>}
        {hud.stuck && <div class="hud-stuck">Hold Brake to reverse, or Reset</div>}
        {!race && hud.banner && (
          <div class="hud-banner">
            <span>{hud.banner.best ? "New best lap" : "Lap finished"}</span>
            <strong>{formatTime(hud.banner.time)}</strong>
          </div>
        )}
      </div>
      {hud.corner && <CornerSign corner={hud.corner} touchUi={touchUi} />}
      {race?.behind && (
        <div
          class="hud-behind"
          role="img"
          aria-label={`${RACERS[race.behind].name} close behind`}
          style={{ borderTopColor: RACERS[race.behind].color }}
        />
      )}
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
        rivals={race?.rivals}
        traffic={race?.traffic}
      />
    </div>
  );
}
