import type { Translation } from "../../i18n";
import type { seatWords } from "./seats";

export default {
  names: ["Sol", "Estrella", "Luna", "Corazón", "Gema"],
  player: "Jugador",
} satisfies Translation<typeof seatWords>;
