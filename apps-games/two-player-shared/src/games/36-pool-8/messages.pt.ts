import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  fouls: {
    scratch: "Bola branca na caçapa",
    "wrong-ball": "Bola errada primeiro",
    "no-cushion": "Nenhuma tabela tocada",
    timeout: "Tempo esgotado",
  },
  level: "Mesmo número de bolas: empate",
  blackYouWin: "Bola preta caiu: você venceu",
  blackWins: "Bola preta caiu: {name} venceu",
  pottedBlack: "{name} encaçapou a preta",
  fewerYouWin: "Menos bolas na mesa: você venceu",
  fewerWins: "Menos bolas na mesa: {name} venceu",
  hasFewer: "{name} tem menos bolas na mesa",
  lostBlack: "{name} perdeu na bola preta",
  tooSoon: "A bola preta caiu cedo demais",
  foul: "Falta: {reason}",
  shootsAgain: "{name} encaçapou e joga de novo",
  missed: "{name} errou",
  rolling: "Bolas rolando",
  places: "{name} posiciona a branca",
  botPlays: "O bot joga aqui",
  dragCue: "Arraste a branca e solte",
  lift: "Solte para tacar",
  pullFurther: "Puxe mais",
  pullFromCue: "Puxe a partir da bola branca",
  table: {
    one: "Mesa de sinuca vista por {viewer}: {name}, {count} bola na mesa",
    other: "Mesa de sinuca vista por {viewer}: {name}, {count} bolas na mesa",
  },
} satisfies Translation<typeof text>;
