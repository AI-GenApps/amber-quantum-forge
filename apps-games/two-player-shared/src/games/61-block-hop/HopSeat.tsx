import type { GestureSink } from "@web-games/two-player-core";
import type { DropAction, HopView } from "@web-games/two-player-core/games/61-block-hop";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { playText } from "../messages/play";
import { Backdrop, Block, CX, Dust, Hero, StarBurst, TowerBase } from "./HopArt";
import { text } from "./messages";
import "./blockHop.css";
import {
  BLOCK_H,
  freshTrack,
  HOP_TICKS,
  HOVER_GAP,
  heroPose,
  landPose,
  ROUND_TICKS,
  STAGE,
  STUN_TICKS,
  secondsLeft,
  sinceDrop,
  TOP_Y,
  trackTower,
} from "./tower";

const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
const FLASH_TICKS = 44;

type Props = SeatProps<HopView, DropAction>;

const stateOf = (view: HopView, seat: Props["seat"]): "open" | "won" | "lost" | "draw" =>
  view.result === null
    ? "open"
    : view.result === "draw"
      ? "draw"
      : view.result === seat
        ? "won"
        : "lost";

const labelOf = (props: Props, stunned: boolean): string => {
  const { view, seat, phase, mode, isBot } = props;
  const state = stateOf(view, seat);
  if (state === "won") return text.tallest;
  if (state === "lost") return fill(text.stackedMore, { name: opponentName(mode, seat) });
  if (state === "draw") return playText.deadHeat;
  if (phase === "countdown") return playText.getReady;
  if (stunned) return text.dizzy;
  return isBot ? text.botDrops : text.tap;
};

/** One seat of Block Hop: its own tower upright, a slider block above it and a big tap pad. */
export function HopSeat(props: Props) {
  const { seat, view, submit, feel, isBot, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const pad = view.pads[seat];

  const track = useRef(freshTrack());
  track.current = trackTower(track.current, pad, view.tick);
  const t = track.current;

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: () => void submit({ type: "drop" }),
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit],
  );
  useSeatSink(sink);

  // Sound, buzz and sparks once per landing of this seat, placed on the tower top in the seat frame.
  const landedAt = pad.last?.at ?? null;
  const kind = pad.last?.kind ?? null;
  const scene = useRef({ size, topX: t.blocks[0]?.x ?? 0 });
  scene.current = { size, topX: t.blocks[0]?.x ?? 0 };
  useEffect(() => {
    if (landedAt === null || kind === null) return;
    const { size: box, topX } = scene.current;
    const scale = Math.min(box.width / STAGE.width, box.height / STAGE.height);
    const at = {
      seat,
      x: box.width / 2 + topX * scale,
      y: (box.height - STAGE.height * scale) / 2 + TOP_Y * scale,
    };
    feel.emit(kind === "perfect" ? "score" : kind === "trim" ? "tap" : "miss", at);
  }, [landedAt, kind, seat, feel]);

  const since = sinceDrop(pad, view.tick);
  const hero = heroPose(t, pad, view.tick, reducedMotion);
  const land = landPose(pad, view.tick, t.kind, reducedMotion);
  const stunned = t.kind === "miss" && since !== null && since < STUN_TICKS && !pad.ready;
  const state = stateOf(view, seat);
  const sliderY = TOP_Y - BLOCK_H - HOVER_GAP;
  const topCentre = CX + (t.blocks[0]?.x ?? 0);
  const baseTop = TOP_Y + t.blocks.length * BLOCK_H;
  const fresh = since !== null && since < FLASH_TICKS ? since : null;
  const flash = t.kind === null ? null : { perfect: text.perfect, trim: "+1", miss: "-1" }[t.kind];

  return (
    <div
      class={`bh bh--${seat} bh--${state}`}
      data-testid={`hop-${seat}`}
      data-state={state}
      data-points={pad.points}
      data-drops={pad.drops}
      data-height={pad.height}
      data-block-x={Math.round(pad.x)}
      data-ready={pad.ready ? "true" : "false"}
      data-last={pad.last?.kind ?? "none"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="bh__stage"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.tower, { blocks: pad.height, points: pad.points })}
      >
        <Backdrop seat={seat} />
        <g transform={`translate(0 ${-land.shift})`}>
          {t.fallen.map((piece, i) => {
            const age = since ?? 0;
            const drift = reducedMotion ? 0 : Math.min(age, 40);
            return (
              <g
                key={`fallen-${t.lastAt}-${piece.x}-${i}`}
                data-testid="hop-fallen"
                opacity={reducedMotion ? 0 : Math.max(0, 1 - age / 40)}
                transform={`translate(${(i % 2 ? 1 : -1) * drift * 1.2} ${drift * drift * 0.12}) rotate(${(i % 2 ? 1 : -1) * drift * 0.6} ${CX + piece.x} ${TOP_Y + i * BLOCK_H})`}
              >
                <Block
                  piece={piece}
                  y={TOP_Y + i * BLOCK_H}
                  shade={i + 1}
                  stripe={SEAT_COLOUR[seat]}
                />
              </g>
            );
          })}
          <TowerBase y={baseTop} width={120} />
          {t.blocks.map((piece, i) => (
            <Block
              // Blocks are listed top first, so the key counts from the bottom of what is kept.
              key={`${t.lastAt}-${i}`}
              piece={piece}
              y={TOP_Y + i * BLOCK_H - (i === 0 ? land.fall : 0)}
              shade={pad.height - i}
              stripe={SEAT_COLOUR[seat]}
              testId={i === 0 ? "hop-top" : undefined}
            />
          ))}
          {t.chip !== null && since !== null && since < 40 && !reducedMotion ? (
            <g
              data-testid="hop-chip"
              opacity={1 - since / 40}
              transform={`translate(0 ${since * since * 0.18})`}
            >
              <Block
                piece={t.chip}
                y={t.kind === "miss" ? TOP_Y - BLOCK_H : TOP_Y}
                shade={0}
                stripe={SEAT_COLOUR[seat]}
                ghost
              />
            </g>
          ) : null}
          <Hero
            x={CX + hero.x}
            y={TOP_Y - hero.lift}
            dizzy={hero.dizzy}
            hopping={since !== null && since < HOP_TICKS && t.kind !== "miss" && t.kind !== null}
          />
        </g>
        <line
          class="bh__guide"
          x1={topCentre}
          x2={topCentre}
          y1={sliderY + BLOCK_H}
          y2={TOP_Y - 4}
        />
        <Block
          piece={{ x: pad.x, w: pad.w }}
          y={sliderY}
          shade={pad.height + 1}
          stripe={SEAT_COLOUR[seat]}
          testId="hop-slider"
          ghost={!pad.ready}
        />
        {fresh !== null && !reducedMotion && t.kind === "perfect" ? (
          <StarBurst x={topCentre} y={TOP_Y - 8} since={fresh} />
        ) : null}
        {fresh !== null && !reducedMotion && t.kind !== "perfect" ? (
          <Dust x={topCentre} y={t.kind === "miss" ? TOP_Y : TOP_Y + 2} since={fresh} />
        ) : null}
        {fresh !== null && flash !== null ? (
          <text
            class={`bh__flash bh__flash--${t.kind}`}
            data-testid={`hop-flash-${seat}`}
            x={topCentre}
            y={TOP_Y - 78 - (reducedMotion ? 0 : fresh * 0.7)}
            text-anchor="middle"
            opacity={reducedMotion ? 1 : 1 - fresh / FLASH_TICKS}
          >
            {flash}
          </text>
        ) : null}
      </svg>
      <GameScore label={playText.points} value={pad.points} data-testid={`hop-points-${seat}`} />
      <GameScore
        label={opponentName(props.mode, seat)}
        value={view.pads[rival].points}
        corner="right"
        data-testid={`hop-rival-${seat}`}
      />
      <p class="duo-hud duo-hud--prompt bh__clock" data-testid={`hop-clock-${seat}`}>
        {secondsLeft(view.left)}s
      </p>
      <svg class="bh__timer" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
        <rect width="100" height="4" rx="2" class="bh__track" />
        <rect width={(view.left / ROUND_TICKS) * 100} height="4" rx="2" class="bh__fill" />
      </svg>
      <GameHint class={`bh__label bh__label--${state}`} data-testid={`hop-label-${seat}`}>
        {labelOf(props, stunned)}
      </GameHint>
    </div>
  );
}
