import { useEffect, useRef, useState } from "preact/hooks";
import { SeatZone } from "../input";
import { effectiveReducedMotion, useServices } from "../shell/services";
import type { Match } from "./match";
export function Board({
  match,
  frozen = false,
}: {
  frozen?: boolean;
  match: Pick<Match, "game" | "seat" | "submit"> & {
    slug: string;
    state: Pick<NonNullable<Match["state"]>, "phase" | "scores" | "countdown" | "view"> | null;
  };
}) {
  const services = useServices();
  const box = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ width: 320, height: 480 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      resize({ width: el.clientWidth, height: el.clientHeight }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { state, seat } = match;
  const Seat = match.game.Seat;
  return (
    <>
      <strong data-testid="online-score">
        Red {state?.scores.p1 ?? 0} · Blue {state?.scores.p2 ?? 0}
      </strong>
      <div
        ref={box}
        inert={frozen}
        class="online-board"
        data-game={match.slug}
        data-phase={state?.phase}
      >
        {state && (
          <SeatZone seat="p1" disabled={frozen || state.phase !== "playing"}>
            <Seat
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
          </SeatZone>
        )}
        {state?.phase === "countdown" && (
          <strong class="online-count">{Math.ceil(state.countdown / 60)}</strong>
        )}
      </div>
    </>
  );
}
