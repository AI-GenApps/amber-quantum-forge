import type { Expression as Sum } from "@web-games/two-player-core/games/56-quick-math";

/** The operator drawn as SVG strokes; the multiplication sign is a drawn "x", never an asterisk. */
export function OperatorGlyph({ op }: { op: Sum["op"] }) {
  return (
    <svg class="qm-op" viewBox="0 0 40 40" aria-hidden="true" data-op={op}>
      {op === "+" && <path d="M20 7V33M7 20H33" />}
      {op === "-" && <path d="M7 20H33" />}
      {op === "x" && <path d="M9 9L31 31M31 9L9 31" />}
    </svg>
  );
}

export interface ExpressionProps {
  expression: Sum;
  text: string;
  testId: string;
}

/** Big off-white numerals around the drawn operator. */
export function Expression({ expression, text, testId }: ExpressionProps) {
  return (
    <div class="qm-expr" role="img" aria-label={text} data-text={text} data-testid={testId}>
      <span class="qm-num">{expression.a}</span>
      <OperatorGlyph op={expression.op} />
      <span class="qm-num">{expression.b}</span>
    </div>
  );
}
