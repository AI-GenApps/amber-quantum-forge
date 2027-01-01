import type { Translation } from "../../i18n";
import type { seatWords } from "./seats";

export default {
  names: ["Sol", "Estrela", "Lua", "Coração", "Joia"],
  player: "Jogador",
} satisfies Translation<typeof seatWords>;
