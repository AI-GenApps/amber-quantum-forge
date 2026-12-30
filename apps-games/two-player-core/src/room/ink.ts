export const undo = -28,
  clear = -29,
  limit = 2600;
export function applyInk(previous: number[], delta: number[]) {
  const ops = previous.slice();
  let start = ops.lastIndexOf(clear) + 1;
  for (const n of delta) {
    if (n === undo) {
      if (ops.length === start) {
        if (start) {
          ops.pop();
          start = 0;
        }
      } else {
        while (ops.length > start && ops.at(-1)! >= 0) ops.pop();
        ops.pop();
      }
    } else if (n === clear) {
      if (ops.length > start) {
        ops.splice(0, start);
        ops.push(clear);
        start = ops.length;
      }
    } else if (ops.length - start < limit && (n < 0 || ops.length > start)) ops.push(n);
  }
  return ops;
}
export function fullCanvas(ops: number[]) {
  return ops.length - ops.lastIndexOf(clear) - 1 >= limit;
}
