import type { Rng } from "@web-games/kit";

export type Operator = "+" | "-" | "x";

/** The expression a seat sees. `x` is the multiplication sign; the view draws it, `*` is never shown. */
export interface Expression {
  readonly a: number;
  readonly op: Operator;
  readonly b: number;
}

export interface Question extends Expression {
  /** The three answer options, in the order both seats see them. */
  readonly options: readonly [number, number, number];
  /** Index of the true answer among the options. */
  readonly correct: 0 | 1 | 2;
}

/** From this question on, multiplication joins the sums. */
export const FIRST_PRODUCT_QUESTION = 5;
export const MAX_OPERAND = 20;
export const MIN_FACTOR = 2;
export const MAX_FACTOR = 12;
const MAX_DISTRACTOR_OFFSET = 10;

export const solve = ({ a, op, b }: Expression): number =>
  op === "+" ? a + b : op === "-" ? a - b : a * b;

/** Text for the expression with the multiplication sign drawn as `x`. */
export const expressionText = ({ a, op, b }: Expression): string => `${a} ${op} ${b}`;

const drawExpression = (index: number, rng: Rng): Expression => {
  const ops: readonly Operator[] = index >= FIRST_PRODUCT_QUESTION ? ["+", "-", "x"] : ["+", "-"];
  const op = rng.pick(ops);
  if (op === "x")
    return { a: rng.range(MIN_FACTOR, MAX_FACTOR), op, b: rng.range(MIN_FACTOR, MAX_FACTOR) };
  if (op === "+") return { a: rng.range(1, MAX_OPERAND), op, b: rng.range(1, MAX_OPERAND) };
  // Subtraction never goes below 1, so every answer is positive.
  const a = rng.range(2, MAX_OPERAND);
  return { a, op, b: rng.range(1, a - 1) };
};

/** Two distinct, plausible wrong answers: positive, within 10 of the truth, and unlike each other. */
export const drawDistractors = (expression: Expression, rng: Rng): [number, number] => {
  const answer = solve(expression);
  const taken = new Set<number>([answer]);
  const wrong: number[] = [];
  if (expression.op === "x" && rng.chance(0.5)) {
    const { a, b } = expression;
    const neighbours = [(a + 1) * b, (a - 1) * b, a * (b + 1), a * (b - 1)].filter(
      (value) => value >= 1 && value !== answer,
    );
    const near = rng.pick(neighbours);
    taken.add(near);
    wrong.push(near);
  }
  while (wrong.length < 2) {
    const candidate = answer + rng.pick([-1, 1]) * rng.range(1, MAX_DISTRACTOR_OFFSET);
    if (candidate < 1 || taken.has(candidate)) continue;
    taken.add(candidate);
    wrong.push(candidate);
  }
  return [wrong[0] as number, wrong[1] as number];
};

/** Question number `index` (1-based), drawn from `rng`. */
export const generateQuestion = (index: number, rng: Rng): Question => {
  const expression = drawExpression(index, rng);
  const answer = solve(expression);
  const [first, second] = drawDistractors(expression, rng);
  const options = rng.shuffle([answer, first, second]) as [number, number, number];
  return { ...expression, options, correct: options.indexOf(answer) as 0 | 1 | 2 };
};
