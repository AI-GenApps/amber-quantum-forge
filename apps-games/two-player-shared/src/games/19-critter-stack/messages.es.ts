import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  towers: {
    critter: {
      one: "Torre de bichos con {count} pieza",
      other: "Torre de bichos con {count} piezas",
    },
    wobble: {
      one: "Torre blandita con {count} pieza",
      other: "Torre blandita con {count} piezas",
    },
  },
  settling: "Acomodando...",
  botTurn: "Turno del bot",
  waiting: "Espera",
  hint: "Desliza para mover, toca para girar",
  pieces: "Piezas",
  next: "Sigue",
  dropLabel: "Soltar la pieza",
  bot: "Bot",
  drop: "SOLTAR",
} satisfies Translation<typeof text>;
