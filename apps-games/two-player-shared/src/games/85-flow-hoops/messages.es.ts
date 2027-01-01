import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  yourTank:
    "Tu tanque: {mine} de {target} bolas por el aro, {name} {theirs}. El agua va hacia la {direction}.",
  tank: "Tanque de {side}: {mine} de {target} bolas por el aro, {name} {theirs}. El agua va hacia la {direction}.",
  right: "derecha",
  left: "izquierda",
  yourBalls: "Tus bolas",
  balls: "Bolas de {name}",
  level: "Iguales al límite: empate",
  goal: "Meta de aros lograda",
  theirHoop: "Gana su aro",
  botTaps: "Aquí toca el bot",
  tap: "Toca para pasar la bola por el aro",
} satisfies Translation<typeof text>;
