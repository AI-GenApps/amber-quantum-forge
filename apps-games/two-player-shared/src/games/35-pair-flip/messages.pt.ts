import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  cleared: "Mesa limpa",
  yourTurnFlip: "Sua vez: vire uma carta",
  second: "Agora vire a segunda",
  botThinking: "Bot pensando",
  flip: "Vire uma carta",
  pairs: "Pares",
  down: "carta {n}, virada",
  up: "carta {n}, {name}",
  taken: "carta {n}, {name}, recolhida",
  symbols: {
    anchor: "âncora",
    bell: "sino",
    key: "chave",
    leaf: "folha",
    drop: "gota",
    gem: "joia",
    bolt: "raio",
    kite: "pipa",
    moon: "lua",
    sail: "vela",
  },
} satisfies Translation<typeof text>;
