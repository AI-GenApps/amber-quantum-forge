import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  player: "Jogador",
  getReady: "Prepare-se",
  outOfTime: "Tempo esgotado",
  ranOut: "Acabou o tempo de {name}",
  missed: "Errou",
  cutOne: "Cortou um bambu",
  cutTwo: "Cortou dois bambus",
  nameMissed: "{name} errou",
  lostOne: "Perdeu um bambu",
  lostTwo: "Perdeu dois bambus",
  away: "Estrela no ar",
  incoming: "Lá vem",
  botAiming: "O bot está mirando",
  swipeStar: "Deslize para cima na estrela",
  waitPlayer: "Aguarde sua vez",
  swipeMore: "Deslize mais longo e rápido",
  canesSlash: "{name} {left}/{total}",
  canesOf: "{name} {left} de {total}",
  throwSlash: "Lance {n}/{total}",
  throwOf: "Lance {n} de {total}",
  field: "Campo de bambu: {own} bambus aqui, {rival} de {name}",
} satisfies Translation<typeof text>;
