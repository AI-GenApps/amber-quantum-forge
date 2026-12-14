import { tierName, WIN_TIER } from "@web-games/hex-hive-core";
import { recordGameEvent } from "@web-games/kit";
import { useEffect, useRef } from "preact/hooks";
import { Bee } from "../art/Bee";
import { t } from "../strings";
import type { Pose } from "./reaction";
import type { SessionState } from "./session";

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div class="hh-stat">
      <span class="hh-stat-label">{label}</span>
      <span class="hh-stat-value">
        {typeof value === "number" ? value.toLocaleString("en-US") : value}
      </span>
    </div>
  );
}

export function HiveStatus({ state, bestScore }: { state: SessionState; bestScore: number }) {
  const { present } = state.history;
  const { pose, mode } = state;
  const last = useRef<Pose>("idle");
  useEffect(() => {
    const previous = last.current;
    last.current = pose;
    if (pose === "idle" || pose === previous || !state.tiles.some((tile) => tile.fresh)) return;
    const trigger = {
      pleased: "merge",
      relieved: "recovery",
      concerned: "limited_moves",
      crowned: "win",
      encouraging: "end",
    }[pose];
    recordGameEvent("bee_reaction_shown", { mode, pose, trigger });
  }, [pose, mode, state.tiles]);
  return (
    <section class="hh-hud" aria-label="Game status">
      <div class="hh-companion">
        <Bee pose={pose === "crowned" || pose === "encouraging" ? "idle" : pose} />
      </div>
      <Stat label={t("game.score")} value={present.score} />
      <Stat label={t("game.best")} value={bestScore} />
      <Stat label={t("game.moves")} value={String(present.moves)} />
      <div class="hh-stat hh-progress">
        <span class="hh-stat-label">{t("game.top")}</span>
        <span class="hh-stat-value">
          {tierName(present.best)} <b>{present.best}</b>
        </span>
        <span class="hh-track" aria-hidden="true">
          {Array.from({ length: WIN_TIER }, (_, i) => (
            <i key={i} class={i < present.best ? "filled" : ""} />
          ))}
        </span>
      </div>
    </section>
  );
}
