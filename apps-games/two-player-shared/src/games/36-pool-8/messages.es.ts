import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  fouls: {
    scratch: "La blanca entró",
    "wrong-ball": "Tocaste otra bola primero",
    "no-cushion": "No tocó banda",
    timeout: "Sin tiempo",
  },
  level: "Iguales en bolas: empate",
  blackYouWin: "Negra dentro: ganas",
  blackWins: "Negra dentro: gana {name}",
  pottedBlack: "{name} metió la negra",
  fewerYouWin: "Te quedan menos bolas: ganas",
  fewerWins: "Menos bolas: gana {name}",
  hasFewer: "A {name} le quedan menos bolas",
  lostBlack: "{name} perdió por la negra",
  tooSoon: "La negra entró antes de tiempo",
  foul: "Falta: {reason}",
  shootsAgain: "{name} metió: tira otra vez",
  missed: "{name} falló",
  rolling: "Las bolas ruedan",
  places: "{name} coloca la blanca",
  botPlays: "Aquí juega el bot",
  dragCue: "Arrastra la blanca y suelta",
  lift: "Suelta para tirar",
  pullFurther: "Estira más",
  pullFromCue: "Estira desde la bola blanca",
  table: {
    one: "Mesa de billar vista por {viewer}: a {name} le queda {count} bola",
    other: "Mesa de billar vista por {viewer}: a {name} le quedan {count} bolas",
  },
} satisfies Translation<typeof text>;
