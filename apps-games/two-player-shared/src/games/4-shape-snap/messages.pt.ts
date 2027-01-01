import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youTake: "A rodada é sua",
  takes: "{name} levou a rodada",
  got: "Peguei!",
  nameGot: "{name} pegou",
  lockedOut: "Sem tocar",
  botLooking: "O bot está procurando",
  match: "O par ou o intruso",
  getSet: "Atenção",
  snap: "Já!",
  cards: "Cartas",
  item: "{shape} {tint}",
  tints: { coral: "coral", blue: "azul", teal: "verde-água", butter: "creme", violet: "violeta" },
  shapes: {
    disc: "disco",
    triangle: "triângulo",
    square: "quadrado",
    star: "estrela",
    drop: "gota",
    bolt: "raio",
  },
} satisfies Translation<typeof text>;
