import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  levelWhistle: "Empate al pitazo final",
  fullTime: "Final: {winner}",
  kickOff: "¡Gol! Ahora, saque",
  botRuns: "Aquí corre el bot",
  golden: "Gol de oro: el próximo gol gana",
  drag: "Desliza para correr y empuja el balón",
  pitch: "Cancha vista por {viewer}: {me} {mine} goles, {them} {theirs}, quedan {time}",
  goldenGoal: "Gol de oro",
  goals: "Goles",
} satisfies Translation<typeof text>;
