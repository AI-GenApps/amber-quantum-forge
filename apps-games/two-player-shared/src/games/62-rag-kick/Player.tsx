import {
  type AvatarView,
  BODY_H,
  HEAD_R,
  HIP_H,
  LEG_LEN,
} from "@web-games/two-player-core/games/62-rag-kick";

export interface PlayerProps {
  readonly avatar: AvatarView;
  /** 1 faces up the field (+x), -1 faces down it. */
  readonly facing: 1 | -1;
  readonly colour: string;
  readonly pale: string;
  readonly testId: string;
  /** Round steps, for the soft wobble of a limp head and arms; null freezes it (reduced motion). */
  readonly wobble: number | null;
}

/**
 * One limp, round-headed player in world units (feet at x, h). The kicking leg swings from the
 * hip toward `facing` by the core's leg angle; the other leg trails, the arms dangle and the head
 * lolls a little. There are no faces and no helmets.
 */
export function Player({ avatar, facing, colour, pale, testId, wobble }: PlayerProps) {
  const { x, h } = avatar;
  const hipY = h + HIP_H;
  const a = (avatar.leg * Math.PI) / 180;
  const foot = { x: x + facing * Math.sin(a) * LEG_LEN, y: hipY - Math.cos(a) * LEG_LEN };
  const trail = {
    x: x - facing * Math.sin(a * 0.35) * LEG_LEN,
    y: hipY - Math.cos(a * 0.35) * LEG_LEN,
  };
  const sway = wobble === null ? 0 : Math.sin(wobble * 0.18 + (facing === 1 ? 0 : 2));
  const lift = Math.max(-1, Math.min(1, avatar.vh / 50));
  const arm = (side: 1 | -1) => ({
    x: x + side * (2.6 + sway * 1.2) - facing * lift * 2,
    y: h + BODY_H - 9 - lift * 1.5,
  });
  const head = { x: x + sway * 0.9 - facing * lift * 1.2, y: h + BODY_H + HEAD_R };
  return (
    <g
      class={`rag-player${avatar.canHop ? "" : " rag-player--busy"}`}
      data-testid={testId}
      data-x={x.toFixed(2)}
      data-h={h.toFixed(2)}
      data-leg={avatar.leg.toFixed(1)}
      data-hop={avatar.hop === null ? "" : String(avatar.hop)}
      data-can-hop={avatar.canHop ? "true" : "false"}
    >
      <ellipse class="rag-shadow" cx={x} cy="0" rx={7 - Math.min(3, h / 6)} ry="1.4" />
      <line class="rag-leg rag-leg--trail" x1={x} y1={hipY} x2={trail.x} y2={trail.y} />
      <line
        class="rag-leg"
        data-testid={`${testId}-leg`}
        x1={x}
        y1={hipY}
        x2={foot.x}
        y2={foot.y}
      />
      <circle class="rag-boot" cx={foot.x} cy={foot.y} r="2.4" />
      <line class="rag-torso" x1={x} y1={hipY + 1} x2={x} y2={h + BODY_H - 5} stroke={colour} />
      <line
        class="rag-arm"
        x1={x}
        y1={h + BODY_H - 5}
        x2={arm(1).x}
        y2={arm(1).y}
        stroke={colour}
      />
      <line
        class="rag-arm"
        x1={x}
        y1={h + BODY_H - 5}
        x2={arm(-1).x}
        y2={arm(-1).y}
        stroke={colour}
      />
      <circle class="rag-head" cx={head.x} cy={head.y} r={HEAD_R} fill={pale} />
      <path
        class="rag-band"
        d={`M ${head.x - 1.5} ${head.y - HEAD_R + 0.4} L ${head.x - 1.5} ${head.y + HEAD_R - 0.4}`}
        stroke={colour}
      />
    </g>
  );
}
