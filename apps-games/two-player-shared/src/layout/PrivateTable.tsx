import type { Seat } from "@web-games/two-player-core";
import type { ComponentType } from "preact";
import { useRef, useState } from "preact/hooks";
import type { FullTableProps, SeatProps } from "../catalog/module";
import { sideName } from "../shell/seats";
import { PassDeviceOverlay } from "./PassDeviceOverlay";
import "./privateTable.css";

interface Dealt {
  turn: Seat | null;
  scores: Record<Seat, number>;
}

/**
 * The whole screen for the one player who may look, for games with a hidden hand. Between friends a
 * cover hides everything until the phone has changed hands, and Blue's screen is turned round.
 */
export function privateTable<V extends Dealt, A>(
  View: ComponentType<SeatProps<V, A>>,
): ComponentType<FullTableProps<V, A>> {
  return function PrivateTable(props) {
    const { views, mode, holdFor, phase, paused, matchKey } = props;
    const [opened, open] = useState(-1);
    const last = useRef<Seat>("p1");
    const shown: Seat = mode === "bot" ? "p1" : (holdFor ?? views.p1.turn ?? last.current);
    last.current = shown;
    const covered =
      mode === "friend" && (holdFor !== null || (phase === "playing" && opened !== matchKey));
    // Nothing but the cover or the banner is in the page, so no hand can be read from it.
    if (phase === "setup" || phase === "countdown" || paused)
      return <div class="pt pt--waiting">{props.overlay("p1")}</div>;
    if (covered)
      return (
        <PassDeviceOverlay
          to={shown}
          onReady={() => {
            open(matchKey);
            props.onReady();
          }}
        />
      );
    const view = views[shown];
    const score = (seat: Seat) => (
      <span
        class="pt__score"
        data-seat={seat}
        data-testid={`score-${seat}`}
        data-score={view.scores[seat]}
      >
        <i aria-hidden="true" />
        <span>{sideName(mode, seat)}</span>
        <strong>{view.scores[seat]}</strong>
      </span>
    );
    return (
      <div class="pt">
        <header class="pt__bar">
          {score("p1")}
          {props.exit}
          {score("p2")}
        </header>
        <div class={`pt__seat${mode === "friend" && shown === "p2" ? " pt__seat--turned" : ""}`}>
          <View
            key={`${matchKey}${shown}`}
            seat={shown}
            view={view}
            phase={phase}
            mode={mode}
            isBot={false}
            scores={view.scores}
            submit={props.submit[shown]}
            size={{ width: window.innerWidth, height: window.innerHeight }}
            feel={props.feel}
            reducedMotion={props.reducedMotion}
          />
        </div>
        <div class="pt__over">{props.overlay("p1")}</div>
      </div>
    );
  };
}
