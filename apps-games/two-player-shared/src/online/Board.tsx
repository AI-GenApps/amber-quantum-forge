import { useContext, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { SeatZone } from "../input";
import { OnlineHud } from "../layout/Hud";
import { showOnlineSeats } from "../shell/seats";
import { effectiveReducedMotion, useServices } from "../shell/services";
import type { Match } from "./match";
import { FriendName, onlineNames } from "./names";
import { type StageGame, stageInfo } from "./stage";
export function Board({
  match,
  frozen = false,
}: {
  frozen?: boolean;
  match: Pick<Match, "game" | "seat" | "submit"> & {
    slug: StageGame;
    state: Pick<NonNullable<Match["state"]>, "phase" | "scores" | "countdown" | "view"> | null;
  };
}) {
  const services = useServices();
  const friend = useContext(FriendName);
  const names = useMemo(() => onlineNames(match.seat, friend), [match.seat, friend]);
  const [bound, bind] = useState<typeof names>();
  useLayoutEffect(() => {
    const clear = showOnlineSeats(names);
    bind(names);
    return clear;
  }, [names]);
  const box = useRef<HTMLDivElement>(null);
  const [size, resize] = useState<{ width: number; height: number }>();
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width && height) resize({ width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { state, seat } = match;
  const Seat = match.game.Seat;
  return (
    <div
      ref={box}
      inert={frozen}
      class="online-board"
      data-game={match.slug}
      data-phase={state?.phase}
      data-score-p1={state?.scores.p1}
      data-score-p2={state?.scores.p2}
    >
      {state && size && bound && (
        <SeatZone seat="p1" frozen={frozen} disabled={state.phase !== "playing"}>
          <OnlineHud.Provider
            value={{ ...stageInfo(match.slug, state.view), finished: state.phase === "match-end" }}
          >
            <div class="duo-face duo-face--online">
              <Seat
                online
                seat={seat}
                phase={state.phase}
                mode="friend"
                scores={state.scores}
                view={state.view}
                submit={frozen ? () => false : match.submit}
                size={size}
                isBot={false}
                feel={services.feel}
                reducedMotion={effectiveReducedMotion(services, services.settings.get())}
              />
            </div>
          </OnlineHud.Provider>
        </SeatZone>
      )}
      {state?.phase === "countdown" && (
        <strong class="online-count">{Math.ceil(state.countdown / 60)}</strong>
      )}
    </div>
  );
}
