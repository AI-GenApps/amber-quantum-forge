import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  cleared: "Mesa limpia",
  yourTurnFlip: "Tu turno: voltea una carta",
  second: "Voltea una segunda carta",
  botThinking: "El bot piensa",
  flip: "Voltea una carta",
  pairs: "Parejas",
  down: "carta {n}, boca abajo",
  up: "carta {n}, {name}",
  taken: "carta {n}, {name}, ya ganada",
  symbols: {
    anchor: "ancla",
    bell: "campana",
    key: "llave",
    leaf: "hoja",
    drop: "gota",
    gem: "gema",
    bolt: "rayo",
    kite: "cometa",
    moon: "luna",
    sail: "vela",
  },
} satisfies Translation<typeof text>;
