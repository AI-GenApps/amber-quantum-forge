import type { PictureFrame, StreamGame } from "@repo/duo-protocol/stream";
import type { TvFrame } from "@repo/duo-protocol/tv";
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { GameModule } from "../../two-player-shared/src/catalog";
import { createParticleSystem, createShake } from "../../two-player-shared/src/feel";
import {
  PICK_NAME,
  Pictogram,
} from "../../two-player-shared/src/games/37-rock-paper-scissors/Pictogram";
import { preloadGame } from "../../two-player-shared/src/online/loader";
import { across, arenaScore, audienceView, paired as hasLanes, locked, progress } from "./arena";
import { watchPicture } from "./pictures";
import "./live.css";
import "./arena.css";
import { smooth } from "./motion";

const layout: Partial<Record<StreamGame, string>> = {
  "air-hockey": "across",
  "mini-soccer": "across",
  "pool-8": "across",
  "circuit-cars": "across",
  carrom: "square",
  "track-racers": "wide",
  "rock-paper-scissors": "hands",
};
const feel = { emit() {}, setLayout() {}, particles: createParticleSystem(), shake: createShake() };
const submit = () => false;
function Drawing({ frame: f }: { frame: PictureFrame }) {
  const [failed, fail] = useState(false);
  const [mod, set] = useState<GameModule>();
  const [size, resize] = useState({ width: 0, height: 0 });
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (f.game === "rock-paper-scissors") return;
    let live = true;
    void preloadGame(f.game)
      .then((m) => {
        if (live && m?.Seat) set(m);
        else if (live) fail(true);
      })
      .catch(() => {
        if (live) fail(true);
      });
    const observer = new ResizeObserver(([entry]) => {
      if (entry) resize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    if (box.current) observer.observe(box.current);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [f.game]);
  useLayoutEffect(() => {
    if (
      !layout[f.game] &&
      box.current &&
      f.phase === "playing" &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      smooth(box.current);
    if (f.game !== "circuit-cars" && f.game !== "track-racers") return;
    for (const car of box.current?.querySelectorAll<SVGGElement>(
      ".cars-racer,[data-s][data-speed]",
    ) ?? [])
      car.transform.baseVal.consolidate();
  }, [f, mod, size]);
  const flight = useRef<PictureFrame | undefined>(undefined);
  if (f.game === "cup-toss" || f.game === "bag-toss") {
    const prev = flight.current;
    if (prev?.game === f.game && prev.view.phase === f.view.phase)
      f = { ...f, view: { ...f.view, last: prev.view.last } } as PictureFrame;
    flight.current = f;
  }
  if (failed) throw Error("Game drawing unavailable");
  if (f.game === "rock-paper-scissors")
    return (
      <div class="tv-hands">
        {(["p1", "p2"] as const).map((side, i) => {
          const pick = f.view.revealed?.[side];
          return (
            <div key={side}>
              <div>
                {pick ? <Pictogram pick={pick} size={160} /> : f.view.locked[i] ? "✓" : "?"}
              </div>
              <b>
                {pick
                  ? PICK_NAME[pick]
                  : f.view.revealed
                    ? "Missed"
                    : f.view.locked[i]
                      ? "Chosen"
                      : "Choosing"}
              </b>
            </div>
          );
        })}
      </div>
    );
  const Seat = mod?.Seat;
  const paired = hasLanes(f);
  const sides: ("p1" | "p2")[] = paired ? ["p1", "p2"] : ["p1"];
  return (
    <div class="tv-surface" ref={box} inert>
      {sides.map((seat) => (
        <div
          key={seat}
          class="tv-lane"
          data-side={seat}
          data-hidden-hit={f.game === "hammer-strike" && f.view[seat].phase === "swinging"}
        >
          {Seat && size.width > 0 && (
            <Seat
              view={audienceView(f, seat)}
              phase={f.phase}
              scores={f.scores}
              seat={seat}
              online={!layout[f.game] || f.game === "air-hockey"}
              mode="friend"
              size={paired ? { width: size.width / 2, height: size.height } : size}
              isBot={false}
              feel={feel}
              submit={submit}
              reducedMotion={matchMedia("(prefers-reduced-motion: reduce)").matches}
            />
          )}
        </div>
      ))}
    </div>
  );
}
function label(f: PictureFrame, side: "p1" | "p2") {
  switch (f.game) {
    case "air-hockey":
      return [f.scores[side], "Goals"];
    case "mini-soccer":
      return [f.view.goals[side === "p1" ? "own" : "rival"], "Goals"];
    case "circuit-cars":
      return [f.view[side === "p1" ? "me" : "rival"].lap, "Lap of 7"];
    case "track-racers":
      return [Math.min(3, f.view.cars[side].laps + 1), "Lap of 3"];
    case "pool-8":
    case "carrom":
      return [f.view.left[side], f.game === "carrom" ? "Pucks left" : "Balls left"];
    default:
      return arenaScore(f, side);
  }
}
export function Live({
  room,
  matchId,
  title,
  result,
  children,
}: {
  room: TvFrame;
  matchId: string;
  title: string;
  result: ComponentChildren;
  children: ComponentChildren;
}) {
  const [f, set] = useState<PictureFrame>();
  useLayoutEffect(() => watchPicture(matchId, set), [matchId]);
  if (!f)
    return (
      <div class="tv-next">
        <header>
          <b>{title}</b>
          {children}
        </header>
        {result || (room.paused ? "Paused" : "Waiting for play…")}
      </div>
    );
  const seats = result ? room.last?.players : room.players;
  const status = room.paused
    ? "Paused"
    : f.phase === "countdown"
      ? "Starts in " + Math.ceil(f.countdown / 60)
      : f.game === "mini-soccer"
        ? f.view.overtime
          ? "Golden goal"
          : Math.ceil(f.view.timeLeft) + " s left"
        : f.game === "circuit-cars"
          ? Math.ceil(f.view.left / 60) + " s left"
          : progress(f);
  return (
    <section
      class="tv-live"
      data-game={f.game}
      data-layout={
        layout[f.game] ?? (hasLanes(f) ? "lanes" : across.has(f.game) ? "across" : "field")
      }
      data-arena={!layout[f.game]}
      data-phase={f.phase}
      data-tick={f.tick}
    >
      <div class="tv-field tv-card">
        <Drawing
          key={f.game + f.round + ("holeNo" in f.view ? "-" + f.view.holeNo : "")}
          frame={f}
        />
      </div>
      <div class="tv-panel">
        <header>
          <b>{title}</b>
          {children}
        </header>
        <div class="tv-card tv-yellow tv-win">{result || status}</div>
        {(["p1", "p2"] as const).map((side, i) => {
          const [value, unit] = label(f, side);
          const turn =
            !result &&
            ("active" in f.view
              ? f.view.phase === "turn" && f.view.active === side
              : "turn" in f.view
                ? f.view.turn === side
                : "thrower" in f.view
                  ? f.view.thrower === side
                  : "shooter" in f.view && f.view.shooter === side);
          return (
            <div key={side} class="tv-card tv-who" data-turn={turn}>
              <span class="tv-avatar" data-seat={i + 1}>
                {i ? "○" : "●"}
              </span>
              <div>
                <b class="tv-cut">
                  {room.members.find((m) => m.seat === seats?.[i])?.name ?? "Former player"}
                </b>
                <small>
                  {i ? "Blue" : "Red"} · {locked(f, side) ? "Locked ✓" : unit}
                </small>
              </div>
              <strong>{value}</strong>
            </div>
          );
        })}
      </div>
    </section>
  );
}
