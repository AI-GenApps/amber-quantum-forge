const verify = process.argv.includes("--verify");

console.log(
  verify
    ? "solitaire-core verify: no deal catalogue yet (M2 adds the solver and the proof tables)."
    : "solitaire-core prove: no deal catalogue yet (M2 adds the solver and the proof tables).",
);
