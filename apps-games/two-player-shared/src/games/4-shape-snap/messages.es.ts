import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youTake: "Ganas la ronda",
  takes: "{name} gana la ronda",
  got: "¡Bien!",
  nameGot: "Acertó {name}",
  lockedOut: "Sin turno",
  botLooking: "El bot busca",
  match: "La igual, o la distinta",
  getSet: "Listos",
  snap: "¡Ya!",
  cards: "Cartas",
  item: "{shape} {tint}",
  tints: { coral: "coral", blue: "azul", teal: "turquesa", butter: "crema", violet: "violeta" },
  shapes: {
    disc: "disco",
    triangle: "triángulo",
    square: "cuadrado",
    star: "estrella",
    drop: "gota",
    bolt: "rayo",
  },
} satisfies Translation<typeof text>;
