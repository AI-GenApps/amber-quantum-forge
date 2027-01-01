import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  picks: { rock: "Pedra", paper: "Papel", scissors: "Tesoura" },
  again: "De novo!",
  youWinThrow: "Você venceu a jogada",
  winsThrow: "{name} venceu a jogada",
  getReady: "Prepare-se",
  botLocked: "O bot já escolheu",
  locked: "Escolha feita",
  botChoosing: "O bot está escolhendo",
  againPick: "De novo! Escolha",
  pick: "Escolha",
  rivalLocked: "{name} já escolheu",
  rivalChoosing: "{name} está escolhendo",
} satisfies Translation<typeof text>;
