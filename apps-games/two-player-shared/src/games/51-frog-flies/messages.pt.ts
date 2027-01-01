import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  coral: "Coral",
  blue: "Azul",
  drawn: "Partida empatada",
  botWins: "O bot venceu",
  botLoses: "O bot perdeu",
  botHops: "O bot pula aqui",
  getReady: "Prepare-se",
  dizzy: "Tontura! Espere passar",
  flick: "Toque para lançar a língua",
  slide: "Arraste: andar. Toque: atirar",
  meadow:
    "Brejo visto por {viewer}: {own} {ownPoints} pontos, {rival} {rivalPoints}, ganha quem chegar a {goal}",
  yourPoints: "Seus pontos",
  pointsOf: "Pontos de {name}",
} satisfies Translation<typeof text>;
