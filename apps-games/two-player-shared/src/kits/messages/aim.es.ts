import type { Translation } from "../../i18n";
import type { aimText } from "./aim";

export default {
  power: "Fuerza",
  angle: "Ángulo",
  angleAt: "Ángulo {angle}",
  timing: "Barra de ritmo",
  perfect: "¡Perfecto!",
  good: "Bien",
  missed: "Fallaste",
  noWind: "Sin viento",
  windRightStrength: "Viento a la derecha, fuerza {bars} de 3",
  windLeftStrength: "Viento a la izquierda, fuerza {bars} de 3",
  calm: "Calma",
  windRight: "Viento →",
  windLeft: "← Viento",
} satisfies Translation<typeof aimText>;
