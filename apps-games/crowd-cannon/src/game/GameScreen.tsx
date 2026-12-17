import { Button, Sheet } from "@web-games/kit";
import { useEffect, useMemo, useRef } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useProfile, useReducedMotion, useSettings } from "../app/hooks";
import type { BattleRequest } from "../app/routes";
import { ArenaView } from "../arena/ArenaView";
import type { ArenaConfig } from "../arena/types";
import { backdropFile, imageUrl } from "../art/files";
import { HudBottom, HudTop } from "./HudBars";
import { keyAction, LANDSCAPE_QUERY, pointerAims } from "./input";
import { PerfOverlay } from "./PerfOverlay";
import { ResultSheet } from "./ResultSheet";
import { useBattle } from "./useBattle";

/** Tiles of the scenery, odd ones mirrored (CSS): enough to fill an ultra-wide window around the arena. */
const SCENERY_TILES = [0, 1, 2, 3, 4, 5, 6] as const;

/**
 * Landscape only (CSS hides it in portrait): the world's own backdrop, mirrored left and right of the
 * arena so it carries on past the arena's edges, darkened with a glow and a vignette.
 */
function Scenery({ world }: { world: number }) {
  const art = imageUrl(backdropFile(world));
  return (
    <div class="cc-scenery" aria-hidden="true" style={art ? { "--cc-scenery": `url(${art})` } : {}}>
      {SCENERY_TILES.map((tile) => (
        <span key={tile} class="cc-scenery__tile" />
      ))}
    </div>
  );
}

/** The battle: arena, HUD, pause and result sheets, pointer and keyboard control. */
export function GameScreen({ request }: { request: BattleRequest }) {
  const env = useApp();
  const profile = useProfile();
  const settings = useSettings();
  const reduced = useReducedMotion();
  const session = useBattle(request);
  const { launch, outcome, paused, hud } = session;
  const root = useRef<HTMLElement>(null);
  const sheetOpen = outcome !== null || paused;
  const sheetRef = useRef(sheetOpen);
  sheetRef.current = sheetOpen;

  const config = useMemo<ArenaConfig>(
    () => ({
      world: launch.world,
      skin: profile.progress.skin,
      reducedMotion: reduced,
      highContrast: settings.highContrast,
    }),
    [launch.world, profile.progress.skin, reduced, settings.highContrast],
  );

  const aimAt = (event: PointerEvent): void => {
    if (sheetRef.current) return;
    if ((event.target as Element | null)?.closest("button")) return;
    const arena = root.current?.querySelector(".cc-arena");
    if (!arena) return;
    const aims = pointerAims({
      pointerType: event.pointerType,
      buttons: event.buttons,
      type: event.type,
      overArena: arena.contains(event.target as Node | null),
      landscape: window.matchMedia?.(LANDSCAPE_QUERY).matches ?? false,
    });
    if (aims) session.input()?.pointerTo(event.clientX, arena.getBoundingClientRect());
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: the handlers read the session through refs
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const down = event.type === "keydown";
      const action = keyAction(event.key);
      if (action === null) return;
      if (action === "pause") {
        if (down && !event.repeat) {
          if (outcomeRef.current) return;
          if (pausedRef.current) session.resume();
          else session.pause();
        }
        return;
      }
      if (sheetRef.current) return;
      const onButton = event.target instanceof HTMLButtonElement;
      if (action === "champion" && event.key === "Enter" && onButton) return;
      event.preventDefault();
      if (event.repeat && (action === "champion" || action === "swap")) return;
      session.input()?.key(action, down);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, []);
  const outcomeRef = useRef(outcome);
  outcomeRef.current = outcome;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const leave = (): void => {
    const target = launch.mode === "level" ? "map" : launch.mode === "stress" ? "home" : "daily";
    if (!env.router.popTo(target)) env.router.reset("home");
  };

  // The battle sits on top of the level's briefing. Moving on keeps the stack honest: the briefing under
  // it is made to describe the level now in play, so Back from Upgrades or the map never shows an old one.
  const settleOnBriefing = (level: number): void => {
    env.router.pop();
    if (env.router.current.name === "loadout") env.router.replace("loadout", { level });
    else env.router.push("loadout", { level });
  };

  return (
    <section
      class="cc-battle"
      data-screen="battle"
      data-lefty={settings.leftHanded}
      data-mode={launch.mode}
      ref={root}
      onPointerDown={aimAt}
      onPointerMove={aimAt}
    >
      <Scenery world={launch.world} />
      <HudTop launch={launch} hud={hud} onPause={session.pause} />
      <div class="cc-arena-frame">
        <ArenaView mount={env.mount} config={config} onHandle={session.setHandle} />
        {session.coach ? (
          <p class="cc-coach" role="status">
            {session.coach}
          </p>
        ) : null}
      </div>
      <HudBottom
        hud={hud}
        onChampion={() => session.input()?.tapChampion()}
        onSwap={() => session.input()?.tapSwap()}
      />
      {env.showPerf ? <PerfOverlay meter={session.perf} /> : null}
      <Sheet
        open={paused && outcome === null}
        title="Paused"
        variant="modal"
        onClose={session.resume}
      >
        {launch.mode === "daily" ? (
          <p class="cc-muted">Leaving now uses up your one scored try for today.</p>
        ) : null}
        <div class="cc-stack">
          <Button size="large" fullWidth onClick={session.resume}>
            Resume
          </Button>
          {launch.mode !== "daily" ? (
            <Button variant="secondary" fullWidth onClick={session.restart}>
              Restart
            </Button>
          ) : null}
          <Button variant="ghost" fullWidth onClick={leave}>
            Leave level
          </Button>
        </div>
      </Sheet>
      {outcome ? (
        <ResultSheet
          outcome={outcome}
          launch={launch}
          onRetry={session.restart}
          onNext={() => {
            settleOnBriefing(launch.levelId + 1);
            env.router.push("battle", { kind: "level", level: launch.levelId + 1 });
          }}
          onLeave={leave}
          onUpgrades={() => {
            settleOnBriefing(launch.levelId);
            env.router.push("shop");
          }}
        />
      ) : null}
    </section>
  );
}
