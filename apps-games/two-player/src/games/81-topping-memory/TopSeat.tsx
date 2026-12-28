import type { Seat } from "@web-games/two-player-core";
import type {
  ToppingAction,
  ToppingView,
} from "@web-games/two-player-core/games/81-topping-memory";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { TurnPrompt } from "../../layout";
import { opponentName, sideName, sideSays } from "../../shell/seats";
import { Bell } from "./Bell";
import { useOneFinger } from "./oneFinger";
import { Pizza, SPOTS } from "./Pizza";
import { ToppingGlyph } from "./Toppings";
import { Tray } from "./Tray";
import "./toppingMemory.css";

type Props = SeatProps<ToppingView, ToppingAction>;
type Stage = "ready" | ToppingView["phase"];

const stageOf = (view: ToppingView, live: boolean): Stage =>
  view.phase === "over" ? "over" : live ? view.phase : "ready";

/** The line above the pizza. */
const statusText = (props: Props, stage: Stage): string => {
  const { seat, view, mode } = props;
  const mine = view.bells[seat];
  switch (stage) {
    case "ready":
      return "Get ready";
    case "demo":
      return `Watch the order: ${view.demo?.length ?? 0} of ${view.k}`;
    case "beat":
      return "Your turn to build!";
    case "build": {
      if (mine) return "Locked in. Waiting";
      if (view.bells[seat === "p1" ? "p2" : "p1"])
        return `${opponentName(mode, seat)} rang! Finish and ring`;
      return `Build it: ${view.pizza.length} of ${view.k}`;
    }
    default: {
      if (view.winner === "draw") return "Nobody scores";
      if (view.winner === seat) return `Right! ${sideSays(mode, seat, "take", "takes")} the round`;
      return view.result?.correct[seat]
        ? `Right, but ${opponentName(mode, seat)} rang first`
        : "Not quite";
    }
  }
};

/** Where on the 200 point pizza the last topping sits, as fractions for the undo button. */
const spotAt = (index: number) => {
  const [x, y] = SPOTS[index] ?? [100, 100];
  return { left: `${(x / 200) * 100}%`, top: `${(y / 200) * 100}%` };
};

/** One seat of Topping Memory: its own pizza, its bell and its tray, upright. */
export function TopSeat(props: Props) {
  const { seat, view, phase, isBot, submit, size, feel, reducedMotion, mode } = props;
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  const finger = useOneFinger();
  const live = phase === "playing";
  const stage = stageOf(view, live);
  const building = stage === "build" && !view.bells[seat] && !isBot;
  const [shake, setShake] = useState<"tray" | "bell" | null>(null);

  useEffect(() => {
    if (shake === null || reducedMotion) return undefined;
    const timer = setTimeout(() => setShake(null), 320);
    return () => clearTimeout(timer);
  }, [shake, reducedMotion]);

  // One seat plays the drop sound for both; the demo is the same on both pizzas.
  const dropped = useRef(view.demo?.length ?? 0);
  useEffect(() => {
    const now = stage === "demo" ? (view.demo?.length ?? 0) : 0;
    if (seat === "p1" && now > dropped.current) feel.emit("tap");
    dropped.current = now;
  }, [seat, stage, view.demo, feel]);

  const act = (action: ToppingAction, where: "tray" | "bell"): boolean => {
    if (finger.ignore() || isBot) return false;
    const accepted = submit(action);
    if (!accepted) {
      setShake(where);
      feel.emit("miss");
    } else {
      feel.emit(where === "bell" ? "hit" : "tap", {
        seat,
        x: size.width / 2,
        y: size.height * (where === "bell" ? 0.55 : 0.85),
      });
    }
    return accepted;
  };

  const shown: readonly number[] =
    stage === "demo"
      ? (view.demo ?? [])
      : stage === "build"
        ? view.pizza
        : stage === "over"
          ? (view.result?.pizza[seat] ?? [])
          : [];
  const pizzaSize = Math.max(140, Math.min(200, Math.floor(size.height - 140)));
  const tile = Math.max(40, Math.min(56, Math.floor((size.width - 24 - 30) / 6)));
  const mark = stage === "over" ? (view.result?.correct[seat] ? "right" : "wrong") : null;
  const ready = stage === "build" && view.pizza.length === view.k && !view.bells[seat] && !isBot;
  const last = shown.length - 1;
  return (
    <div
      class={`tm${reducedMotion ? " tm--still" : ""}${isBot ? " tm--bot" : ""}`}
      data-testid={`tm-${seat}`}
      data-stage={stage}
      data-rival-placed={view.rivalPlaced}
      data-rival-bell={view.bells[rival] ? "rung" : "idle"}
      onPointerDown={finger.onPointerDown}
    >
      <div class="tm__head">
        <TurnPrompt
          class="duo-hud--inline tm__status"
          data-testid={`tm-status-${seat}`}
          data-active={building ? "true" : "false"}
        >
          {statusText(props, stage)}
        </TurnPrompt>
        <p class="tm__rival" data-testid={`tm-rival-${seat}`}>
          <span class="sr-only">{`${sideName(mode, rival)} has placed ${view.rivalPlaced} of ${view.k}`}</span>
          {Array.from({ length: view.k }, (_, i) => (
            <span key={i} class={`tm__pip${i < view.rivalPlaced ? " tm__pip--on" : ""}`} />
          ))}
          {view.bells[rival] ? <span class="tm__rang">rang</span> : null}
        </p>
      </div>
      {stage === "over" && view.result ? (
        <ul class="tm__pattern" data-testid={`tm-pattern-${seat}`} aria-label="The pattern">
          {view.result.pattern.map((topping, i) => (
            <li key={`${i}-${topping}`}>
              <ToppingGlyph topping={topping} size={26} />
            </li>
          ))}
        </ul>
      ) : null}
      <div class="tm__table" style={{ width: `${pizzaSize}px`, height: `${pizzaSize}px` }}>
        <Pizza
          toppings={shown}
          k={view.k}
          covered={isBot && stage === "build"}
          mark={mark}
          size={pizzaSize}
          animate={!reducedMotion}
          testId={`tm-pizza-${seat}`}
        />
        {building && last >= 0 ? (
          <button
            type="button"
            class="tm__undo"
            style={spotAt(last)}
            data-testid={`tm-undo-${seat}`}
            aria-label="Take the last topping off"
            onClick={() => act({ type: "undo" }, "tray")}
          />
        ) : null}
        {mark ? (
          <span class={`tm__mark tm__mark--${mark}`} aria-hidden="true">
            {mark === "right" ? "✓" : "✗"}
          </span>
        ) : null}
        <Bell
          seat={seat}
          ready={ready}
          rung={view.bells[seat]}
          shake={shake === "bell"}
          onRing={() => act({ type: "bell" }, "bell")}
        />
      </div>
      <Tray
        seat={seat}
        tile={tile}
        shake={shake === "tray"}
        disabled={isBot}
        onPick={(topping) => act({ type: "place", topping }, "tray")}
      />
    </div>
  );
}
