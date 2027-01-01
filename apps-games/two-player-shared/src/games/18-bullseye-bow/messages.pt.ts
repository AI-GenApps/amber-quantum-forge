import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  target: "Alvo: {points} pontos",
  total: "Total",
  sudden: "Morte súbita",
  end: "Série {n} de {total}",
  getReady: "Prepare-se",
  youScored: "Você fez {points}",
  scored: "{name} fez {points}",
  missedBoard: "Fora do alvo",
  missed: "{name} errou",
  botAiming: "O bot está mirando",
  liftToShoot: "Solte para atirar",
  pressToAim: "Arraste para mirar",
  waitPlayer: "Aguarde sua vez",
  closer: "Mais perto?",
  miss: "Errou",
} satisfies Translation<typeof text>;
