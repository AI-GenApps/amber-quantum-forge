import type { Translation } from "../../i18n";
import type { aimText } from "./aim";

export default {
  power: "Força",
  angle: "Ângulo",
  angleAt: "Ângulo {angle}",
  timing: "Barra de tempo",
  perfect: "Perfeito!",
  good: "Bom",
  missed: "Errou",
  noWind: "Sem vento",
  windRightStrength: "Vento para a direita, força {bars} de 3",
  windLeftStrength: "Vento para a esquerda, força {bars} de 3",
  calm: "Calmo",
  windRight: "Vento →",
  windLeft: "← Vento",
} satisfies Translation<typeof aimText>;
