import {
  createMatchRunner,
  type MatchRunner,
  type Seat,
  type SplitZones,
} from "@web-games/two-player-core";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { findGame, type GameModule, loadGame } from "../catalog";
import { ParticleLayer } from "../feel";
import { PassDeviceOverlay, SeatRegion, SplitScreen } from "../layout";
import { makeGameRng, useGameLoop } from "../loop";
import { ExitTab } from "./ExitTab";
import { MatchFailure } from "./MatchFailure";
import type { PlayParams } from "./routes";
import { ScoreBadge } from "./ScoreBadge";
import { SeatOverlay } from "./SeatOverlay";
import { effectiveReducedMotion, useServices } from "./services";
import { useStore } from "./store";
import { recordMatch } from "./tally";

type Loaded =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; game: GameModule };

/** Loads the game named by the route, then runs a match of it. */
export function PlayScreen(params: PlayParams) {
  const services = useServices();
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  useEffect(() => {
    const entry = findGame(services.games, params.slug) ?? findGame(services.sandbox, params.slug);
    if (!entry) {
      setLoaded({ status: "error", message: `No game called "${params.slug}".` });
      return;
    }
    let live = true;
    loadGame(entry).then(
      (game) => live && setLoaded({ status: "ready", game }),
      (error: unknown) =>
        live &&
        setLoaded({
          status: "error",
          message: error instanceof Error ? error.message : String(error),
        }),
    );
    return () => {
      live = false;
    };
  }, [services, params.slug]);

  if (loaded.status === "ready") return <Match game={loaded.game} params={params} />;
  return (
    <section class="duo-loading" data-screen="play" data-testid="play-status">
      <p>{loaded.status === "error" ? loaded.message : "Loading..."}</p>
      {loaded.status === "error" ? (
        <button type="button" class="duo-button" onClick={() => services.router.reset("home")}>
          Back to games
        </button>
      ) : null}
    </section>
  );
}

const SEAT_FALLBACK = { width: 390, height: 380 };
/** How long a how-to hint stays over live play in each round: four seconds. */
const HINT_TICKS = 240;

function Match({ game, params }: { game: GameModule; params: PlayParams }) {
  const services = useServices();
  const settings = useStore(services.settings);
  const reduced = effectiveReducedMotion(services, settings);
  const { feel } = services;

  const runner: MatchRunner<unknown, unknown, unknown> = useMemo(
    () =>
      createMatchRunner({
        core: game.core,
        seed: params.seed,
        mode: params.mode,
        ...(params.level === null ? {} : { level: params.level }),
        gameOptions: params.options ?? game.options ?? {},
        makeRng: makeGameRng,
      }),
    [game, params.options, params.slug, params.mode, params.level, params.seed],
  );
  const [snap, setSnap] = useState(() => runner.state());
  const last = useRef(snap);
  const refresh = useCallback(() => {
    const next = runner.state();
    const prev = last.current;
    if (next.match === prev.match && next.game === prev.game && next.holdFor === prev.holdFor)
      return;
    last.current = next;
    setSnap(next);
  }, [runner]);

  const [size, setSize] = useState(SEAT_FALLBACK);
  const [hint, setHint] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const surface = useRef<HTMLDivElement>(null);

  const leave = useCallback(() => {
    runner.quit();
    services.router.reset("home");
  }, [runner, services]);

  // Start the match, listen to it, and give it up cleanly.
  useEffect(() => {
    const off = runner.subscribe((event) => {
      switch (event.type) {
        case "countdown":
          feel.emit("countdown");
          break;
        case "go":
          feel.emit("go");
          break;
        case "round-end":
          feel.emit(event.outcome.winner === "draw" ? "miss" : "score");
          break;
        case "match-end":
          feel.emit(event.winner === "draw" ? "miss" : "win");
          if (
            params.mode === "friend" &&
            (!game.countResult || game.countResult(runner.view("p1")))
          ) {
            services.scoreboard
              .update((tally) => recordMatch(tally, event.winner))
              .catch(() => undefined);
          }
          break;
        case "handoff":
          feel.emit("handoff");
          break;
        default:
          break;
      }
    });
    runner.begin();
    refresh();
    return off;
  }, [runner, game, feel, services, params.mode, refresh]);

  // Backgrounding pauses the match; the player resumes it from the pause banner.
  useEffect(() => {
    const off = services.lifecycle.onPause(() => {
      runner.pause();
      refresh();
    });
    const offBack = services.router.pushBackInterceptor(() => {
      setHint(true);
      return true;
    });
    return () => {
      off();
      offBack();
    };
  }, [runner, services, refresh]);

  useEffect(() => {
    if (!hint) return undefined;
    const timer = setTimeout(() => setHint(false), 1800);
    return () => clearTimeout(timer);
  }, [hint]);

  useGameLoop({
    update: () => runner.tick(),
    render: refresh,
    fpsCap: settings.fpsCap,
    running: !snap.match.paused && failure === null,
    onError: (error) => setFailure(error instanceof Error ? error.message : String(error)),
    ...services.frames,
  });

  const submitters = useMemo(() => {
    const make = (seat: Seat) => (action: unknown) => {
      const accepted = runner.submit(seat, action);
      if (accepted) refresh();
      return accepted;
    };
    return { p1: make("p1"), p2: make("p2") };
  }, [runner, refresh]);

  const onLayout = useCallback(
    (zones: SplitZones) => {
      feel.setLayout(zones);
      setSize({ width: zones.p1.width, height: zones.p1.height });
    },
    [feel],
  );

  const { match, game: state } = snap;
  const views =
    state === null ? null : { p1: game.core.view(state, "p1"), p2: game.core.view(state, "p2") };
  const SeatView = game.Seat;
  const TableView = game.Table;

  const resume = () => {
    runner.resume();
    refresh();
  };
  const rematch = () => {
    runner.rematch();
    refresh();
  };
  const region = (seat: Seat) => (
    <SeatRegion
      seat={seat}
      disabled={runner.isBot(seat)}
      overlay={
        <SeatOverlay
          seat={seat}
          match={match}
          isBot={runner.isBot(seat)}
          onRematch={rematch}
          onHome={leave}
          onResume={resume}
        />
      }
    >
      {views === null ? null : (
        <SeatView
          seat={seat}
          view={views[seat]}
          phase={match.phase}
          mode={match.mode}
          isBot={runner.isBot(seat)}
          scores={match.scores}
          submit={submitters[seat]}
          size={size}
          feel={feel}
          reducedMotion={reduced}
        />
      )}
    </SeatRegion>
  );

  if (failure !== null) return <MatchFailure failure={failure} leave={leave} />;
  if (game.FullTable && views)
    return (
      <section class="duo-match" data-screen="play" data-testid="match" data-phase={match.phase}>
        <game.FullTable
          views={views}
          submit={submitters}
          feel={feel}
          phase={match.phase}
          paused={match.paused}
          onResume={resume}
          onRematch={rematch}
          onHome={leave}
          exit={<ExitTab hint={hint} onExit={leave} onEarlyRelease={() => setHint(true)} />}
        />
      </section>
    );
  return (
    <section
      class={`duo-match${reduced ? " duo-reduced" : ""}`}
      data-screen="play"
      data-testid="match"
      data-phase={match.phase}
      data-round={match.round}
      data-mode={match.mode}
      data-hints={match.phase === "playing" && match.playTicks >= HINT_TICKS ? "off" : "on"}
    >
      <SplitScreen
        surfaceRef={surface}
        onLayout={onLayout}
        table={
          TableView && views ? (
            <TableView views={views} phase={match.phase} size={size} reducedMotion={reduced} />
          ) : null
        }
        p2={region("p2")}
        p1={region("p1")}
        strip={
          <>
            <ScoreBadge seat="p1" mode={match.mode} score={match.scores.p1} />
            <ExitTab hint={hint} onExit={leave} onEarlyRelease={() => setHint(true)} />
            <ScoreBadge seat="p2" mode={match.mode} score={match.scores.p2} />
          </>
        }
        overlay={
          <>
            <ParticleLayer feel={feel} shakeTarget={surface} />
            {snap.holdFor ? (
              <PassDeviceOverlay
                to={snap.holdFor}
                onReady={() => {
                  runner.release();
                  refresh();
                }}
              />
            ) : null}
          </>
        }
      />
    </section>
  );
}
