import type { Translation } from "../../../i18n";
import type { tableText } from "./table";

export default (import.meta.env?.VITE_DUO_MOBILE === "true"
  ? ({} as never)
  : {
      pot: "Pote · {n}",
      beforeFlop: "Antes do flop",
      chips: "{count} fichas · {state}",
      folded: "Desistiu",
      won: "Ganhou {n}",
      paid: "Pôs {n}",
      hidden: "Cartas ocultas",
      fold: "Desistir",
      call: "Pagar {n}",
      check: "Mesa",
      amount: "Valor do aumento",
      raiseTo: "Aumentar: {n}",
    }) satisfies Translation<typeof tableText>;
