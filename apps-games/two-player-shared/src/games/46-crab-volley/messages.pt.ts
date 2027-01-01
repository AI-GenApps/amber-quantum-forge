import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  reasons: {
    landed: "A bola caiu dentro",
    "own-half": "Caiu no próprio lado",
    out: "Foi para fora",
    net: "Bateu na rede",
    serve: "Saque lento demais",
  },
  drawn: "Partida empatada",
  getReady: "Prepare-se",
  yourServe: "Seu saque",
  youServe: "Você saca",
  serves: "{name} saca",
  point: "Ponto! {serve}",
  pointTo: "Ponto de {name}. {serve}",
  botPlays: "O bot joga aqui",
  drag: "Arraste para correr",
  court: "Quadra de praia com seu caranguejo abaixo da rede",
  half: "Sua metade da quadra de praia, com seu caranguejo e a rede no alto",
} satisfies Translation<typeof text>;
