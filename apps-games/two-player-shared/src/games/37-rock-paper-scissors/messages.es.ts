import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  picks: { rock: "Piedrita", paper: "Hoja", scissors: "Tijeras" },
  again: "¡Otra vez!",
  youWinThrow: "Ganas la mano",
  winsThrow: "{name} gana la mano",
  getReady: "Prepárate",
  botLocked: "El bot ya eligió",
  locked: "Elegido",
  botChoosing: "El bot elige",
  againPick: "¡Otra vez! Elige",
  pick: "Elige una",
  rivalLocked: "{name} ya eligió",
  rivalChoosing: "{name} elige",
} satisfies Translation<typeof text>;
