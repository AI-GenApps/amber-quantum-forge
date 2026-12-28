import { sprite } from "../../themes/sprites";
/** One piece: a chunky disc with a raised rim. Men carry a dot (Red) or a ring (Blue); kings a crown. */
export interface CheckerProps {
  seat: "p1" | "p2";
  king: boolean;
  r: number;
}

/** Three-point crown in unit coordinates (the piece radius is 1). */
const CROWN = "M-0.46 0.24L-0.5 -0.3L-0.2 -0.04L0 -0.4L0.2 -0.04L0.5 -0.3L0.46 0.24Z";

export function Checker({ seat, king, r }: CheckerProps) {
  const href = sprite("45-checkers", seat);
  if (href)
    return (
      <>
        <image href={href} x={-r * 1.2} y={-r * 1.2} width={r * 2.4} height={r * 2.4} />
        <circle class="ck-eligible" r={r} />
        {king && (
          <>
            <circle fill="var(--trim)" r={r * 0.68} />
            <path class="ck-crown" d={CROWN} transform={`scale(${r * 1.08})`} />
          </>
        )}
      </>
    );
  return (
    <>
      <circle class="ck-shadow" cy={r * 0.14} r={r} />
      <circle class={`ck-rim ck-rim--${seat}`} r={r} />
      <circle class={`ck-top ck-top--${seat}`} r={r * 0.8} />
      <circle class="ck-groove" r={r * 0.6} />
      {king ? (
        <path class="ck-crown" d={CROWN} transform={`scale(${r * 0.62})`} />
      ) : seat === "p1" ? (
        <circle class="ck-mark ck-mark--dot" r={r * 0.17} />
      ) : (
        <circle class="ck-mark ck-mark--ring" r={r * 0.22} stroke-width={r * 0.1} />
      )}
    </>
  );
}
