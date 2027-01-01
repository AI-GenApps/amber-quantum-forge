import type { Translation } from "../../i18n";
import type { scoreText } from "./score";

export default {
  title: "Puntos",
  note: "Aquí cuentan las partidas entre personas. Contra el bot no.",
  board: "Marcador del torneo",
  none: "Aún no hay partidas",
  played: { one: "{count} jugada", other: "{count} jugadas" },
  drawn: { one: "{count} empate", other: "{count} empates" },
  playedDrawn: "{played}, {drawn}",
  reset: "Reiniciar",
} satisfies Translation<typeof scoreText>;
