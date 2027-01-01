import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepare-se",
  goalFor: "Gol de {name}",
  sliding: "Tudo deslizando",
  settled: "Tudo parado",
  settledNext: "Parou, próximo peteleco",
  waitPlayer: "Aguarde sua vez",
  botAiming: "O bot está mirando",
  letGo: "Solte para chutar",
  pullFurther: "Puxe mais",
  pullDisc: "Puxe um botão e solte",
  pullDiscFurther: "Puxe o botão mais para trás",
  extra: "Extra {n}/{total}",
  flick: "Toque {n}/{total}",
  pitch:
    "Campo visto por {viewer}: {own} {ownGoals} gols, {rival} {rivalGoals}, ganha quem fizer {target}",
  goals: "Gols de {name}",
} satisfies Translation<typeof text>;
