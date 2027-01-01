import type { Translation } from "../../../i18n";
import type { tableText } from "./table";

export default (import.meta.env?.VITE_DUO_MOBILE === "true"
  ? ({} as never)
  : {
      pot: "Pozo · {n}",
      beforeFlop: "Antes del flop",
      chips: "{count} fichas · {state}",
      folded: "No va",
      won: "Ganó {n}",
      paid: "Puso {n}",
      hidden: "Cartas ocultas",
      fold: "No ir",
      call: "Igualar {n}",
      check: "Pasar",
      amount: "Cantidad a subir",
      raiseTo: "Subir a {n}",
    }) satisfies Translation<typeof tableText>;
