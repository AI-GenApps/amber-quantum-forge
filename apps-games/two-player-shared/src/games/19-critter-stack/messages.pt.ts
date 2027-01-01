import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  towers: {
    critter: {
      one: "Torre de Bichos com {count} peça",
      other: "Torre de Bichos com {count} peças",
    },
    wobble: { one: "Torre Mole com {count} peça", other: "Torre Mole com {count} peças" },
  },
  settling: "Assentando...",
  botTurn: "Vez do bot",
  waiting: "Aguardando",
  hint: "Arraste para mover, toque para girar",
  pieces: "Peças",
  next: "Próx.",
  dropLabel: "Soltar a peça",
  bot: "Bot",
  drop: "SOLTAR",
} satisfies Translation<typeof text>;
