import type { GestureSink } from "@web-games/two-player-core";
import type { GemAction, GemView } from "@web-games/two-player-core/games/47-gem-snatch";
import { useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, TurnPrompt } from "../../layout";
import { otherSeat, subjectName } from "../../shell/seats";
import { Hand, LightCone, Vault } from "./GemArt";
import { GEM_AT, gemLayout, type HandState } from "./geometry";
import "./gemSnatch.css";
import { fill } from "../../i18n";
import { text } from "./messages";

/** What this seat's hand is doing: resting, reaching with the gem, or dropped after a false start. */
const handState = (view: GemView, seat: "p1" | "p2"): HandState => {
  if (view.winner === seat) return "lunge";
  if (view.winner !== null && view.verdict === "false-start") return "dropped";
  return "idle";
};

const label = (props: SeatProps<GemView, GemAction>): string => {
  const { view, phase, mode, isBot, seat } = props;
  if (view.winner === seat)
    return view.verdict === "false-start"
      ? fill(text.jumped, { name: subjectName(mode, otherSeat(seat)) })
      : text.got;
  if (view.winner !== null) return view.verdict === "false-start" ? text.tooEarly : text.tooSlow;
  if (phase === "countdown") return text.getReady;
  if (view.phase === "cued") return isBot ? text.botGrabs : text.grab;
  if (view.verdict === "void") return text.again;
  return isBot ? text.botWatching : text.wait;
};

/** One seat of Gem Snatch: its own copy of the vault near the centre strip, its hand at the far edge. */
export function GemSeat(props: SeatProps<GemView, GemAction>) {
  const { seat, view, submit, feel, isBot, size } = props;
  const geometry = useMemo(() => gemLayout(size), [size]);
  const latest = useRef(view);
  latest.current = view;

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              if (!submit({ type: "grab" })) return;
              const early = latest.current.phase !== "cued";
              feel.emit(early ? "miss" : "tap", { seat, x: point.x, y: point.y });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  const hand = handState(view, seat);
  const open = view.lid === "open";
  const gemInVault = view.winner === null;
  const glint = open && view.cueAge !== null ? 0.6 + 0.4 * Math.sin(view.cueAge / 3) ** 2 : 0;
  const tipY =
    hand === "lunge" ? geometry.reachY : hand === "dropped" ? geometry.restY + 26 : geometry.restY;
  const colour = seat === "p1" ? "var(--duo-red, #ff6b57)" : "var(--duo-blue, #4f9dff)";
  // While the shell shows its result banner the verdict moves up beside the score pips, clear of it.
  const resting = props.phase === "playing" || props.phase === "countdown";
  const labelTop = resting
    ? Math.max(geometry.restY - 84, geometry.vaultTop + 140 * geometry.scale)
    : 8;

  return (
    <div
      class={`gem gem--${seat}`}
      data-testid={`gem-${seat}`}
      data-lid={view.lid}
      data-flicker={view.flicker ? "true" : "false"}
      data-hand={hand}
      data-phase={view.phase}
    >
      <svg
        class="gem__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={text.vault}
      >
        <LightCone x={geometry.gemX} y={geometry.gemY} strong={open} />
        <g
          data-testid={`gem-vault-${seat}`}
          transform={`translate(${geometry.gemX - GEM_AT.x * geometry.scale} ${geometry.vaultTop}) scale(${geometry.scale})`}
        >
          <Vault open={open} flicker={view.flicker} gem={gemInVault} glint={glint} />
        </g>
        <g
          class="gem__hand"
          data-testid={`gem-hand-${seat}`}
          data-state={hand}
          transform={`translate(${geometry.gemX} ${tipY})`}
        >
          <Hand colour={colour} holding={hand === "lunge"} dropped={hand === "dropped"} />
        </g>
      </svg>
      <div class="gem__words" style={{ top: `${labelTop}px` }}>
        <TurnPrompt
          class={
            resting ? "duo-hud--inline gem__label" : "duo-hud--inline gem__label gem__label--small"
          }
          data-testid={`gem-label-${seat}`}
          data-cue={view.phase}
        >
          {label(props)}
        </TurnPrompt>
        {resting && view.winner === null && !isBot ? (
          <GameHint class="duo-hud--inline">{text.tapGrab}</GameHint>
        ) : null}
      </div>
    </div>
  );
}
