import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  sharp: "Mira certeira!",
  outShot: "Tiros superados",
  getReady: "Prepare-se",
  nextHit: "Próximo acerto vence",
  reloading: "Recarregando",
  botShoots: "O bot atira aqui",
  lock: "Toque: travar o lado",
  fire: "Toque para atirar",
  range: "Estande: {points} de {total} pontos",
  points: "Pontos",
} satisfies Translation<typeof text>;
