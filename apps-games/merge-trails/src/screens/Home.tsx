import { Button, Screen } from "@web-games/kit";
import { isLevelId, levelDef, totalStars } from "@web-games/merge-trails-core";
import { useMemo } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { usePalette, useProfile } from "../app/hooks";
import { artUrl } from "../art/slots";
import { MiniBoard } from "../board/MiniBoard";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { restoreSession } from "../model/session";
import { dailyStatus } from "../save/persist";
import type { Profile } from "../save/profile";

/** The stored run as a "Continue" line, or null when there is nothing to continue. */
export const continueLabel = (profile: Profile): string | null => {
  if (!profile.run) return null;
  const session = restoreSession(profile.run);
  if (session?.history.present.status !== "playing") return null;
  const state = session.history.present;
  const where =
    state.mode === "level" && isLevelId(state.level)
      ? `Level ${state.level}, ${levelDef(state.level).name}`
      : `Endless ${state.size}×${state.size}`;
  return `${where}, ${state.moves} ${state.moves === 1 ? "move" : "moves"} played`;
};

const HERO_ROWS = ["1*#.", "K.L2", ".31.", "...."];

/** The key art slot: the generated image when one is bundled, otherwise a small code-drawn board. */
function HeroArt() {
  const palette = usePalette();
  const url = artUrl("key-art");
  return (
    <div class="mt-hero__art">
      {url ? (
        <img src={url} alt="" width="180" height="180" />
      ) : (
        <MiniBoard
          rows={HERO_ROWS}
          label="A sample board with ice, a stone, a key and a lock"
          palette={palette}
        />
      )}
    </div>
  );
}

export function HomeScreen() {
  const { router, feedback, services } = useApp();
  const profile = useProfile();
  const go = (run: () => void) => () => {
    feedback.emit({ type: "button" });
    run();
  };
  const resume = useMemo(() => continueLabel(profile), [profile]);
  const daily = dailyStatus(profile, services.today());
  const dailyText =
    daily === "done" ? "Done for today" : daily === "playing" ? "In progress" : "New board";
  return (
    <Screen name="home" class="mt-screen mt-home">
      <header class="mt-hero">
        <HeroArt />
        <h1 class="mt-title">{GAME_TITLE}</h1>
        <p class="mt-muted">{GAME_TAGLINE}</p>
      </header>
      <nav class="mt-menu" aria-label="Main menu">
        {resume ? (
          <Button
            size="large"
            fullWidth
            onClick={go(() => router.push("game", { kind: "resume" }))}
          >
            Continue
            <span class="mt-btn__sub">{resume}</span>
          </Button>
        ) : null}
        <Button
          size="large"
          fullWidth
          variant={resume ? "secondary" : "primary"}
          onClick={go(() => router.push("levels"))}
        >
          Campaign
          <span class="mt-btn__sub">{totalStars(profile.progress)} of 120 stars</span>
        </Button>
        <Button size="large" fullWidth variant="secondary" onClick={go(() => router.push("daily"))}>
          Daily Trail
          <span class="mt-btn__sub">{dailyText}</span>
        </Button>
        <div class="mt-row">
          <Button
            variant="secondary"
            fullWidth
            onClick={go(() => router.push("game", { kind: "endless", size: 4 }))}
          >
            Endless 4×4
          </Button>
          <Button
            variant="secondary"
            fullWidth
            onClick={go(() => router.push("game", { kind: "endless", size: 5 }))}
          >
            Endless 5×5
          </Button>
        </div>
        <div class="mt-row">
          <Button variant="ghost" fullWidth onClick={go(() => router.push("stats"))}>
            Stats
          </Button>
          <Button variant="ghost" fullWidth onClick={go(() => router.push("howto"))}>
            How to play
          </Button>
          <Button variant="ghost" fullWidth onClick={go(() => router.push("settings"))}>
            Settings
          </Button>
        </div>
      </nav>
    </Screen>
  );
}
