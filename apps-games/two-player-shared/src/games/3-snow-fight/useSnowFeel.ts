import type { Seat } from "@web-games/two-player-core";
import type { SnowView } from "@web-games/two-player-core/games/3-snow-fight";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { arenaToPixels, type Fit } from "./scene";

interface FeelArgs {
  view: SnowView;
  feel: Feel;
  seat: Seat;
  /** The bot's own region makes no sound or buzz. */
  quiet: boolean;
  fit: Fit;
}

/**
 * Sound, buzz, sparks and shake for what this seat's player did or suffered: a throw leaving the
 * hand, a direct hit or splash that lands on the rival (a score), a ball that falls short (a
 * miss), a hit on your own thrower. The watching seat stays silent for a rival miss.
 */
export function useSnowFeel({ view, feel, seat, quiet, fit }: FeelArgs): void {
  const seen = useRef({ flying: view.stage === "flight" });
  const latestFit = useRef(fit);
  latestFit.current = fit;

  useEffect(() => {
    const before = seen.current;
    const flying = view.stage === "flight";
    seen.current = { flying };
    if (quiet) return;
    const at = (point: { x: number; y: number }) => ({
      seat,
      ...arenaToPixels(latestFit.current, point),
    });
    if (flying && !before.flying && view.yourTurn) feel.emit("tap", at(view.own));
    const last = view.last;
    // A throw ended this step: the stage left the flight.
    if (!before.flying || flying || last === null) return;
    if (last.byYou) {
      if (last.damage > 0) feel.emit("score", at(last.landing));
      else feel.emit("miss", at(last.landing));
    } else if (last.damage > 0) {
      feel.emit("hit", at(view.own));
    }
  }, [view, feel, seat, quiet]);
}
