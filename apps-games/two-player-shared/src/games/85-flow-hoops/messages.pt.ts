import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  yourTank:
    "Seu tanque: {mine} de {target} bolas no aro, {name} {theirs}. A água puxa para a {direction}.",
  tank: "Tanque de {side}: {mine} de {target} bolas no aro, {name} {theirs}. A água puxa para a {direction}.",
  right: "direita",
  left: "esquerda",
  yourBalls: "Suas bolas",
  balls: "Bolas de {name}",
  level: "Empate no limite de tempo",
  goal: "Meta de cestas alcançada",
  theirHoop: "O outro lado venceu",
  botTaps: "O bot toca aqui",
  tap: "Toque e passe a bola pelo aro",
} satisfies Translation<typeof text>;
