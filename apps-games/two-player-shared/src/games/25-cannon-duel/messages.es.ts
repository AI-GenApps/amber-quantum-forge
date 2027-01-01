import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepárate",
  outOfShells: "Sin balas: empate",
  directHit: "¡Impacto directo!",
  youWereHit: "Te dieron",
  wasHit: "Le dieron a {name}",
  missed: "{name} falló",
  outOfArena: "Fuera del campo",
  tooShort: "Muy corto",
  tooLong: "Muy largo",
  shellAway: "Bala en el aire",
  incoming: "¡Ahí viene!",
  botAiming: "El bot apunta",
  stopAngle: "Fija el ángulo",
  stopPower: "Fija la fuerza",
  locksPower: "fija la fuerza y dispara",
  locksAngle: "fija el ángulo",
  inFlight: "bala en vuelo",
  botSide: "el bot juega este lado",
  waitTurn: "espera tu turno",
  bot: "Bot",
  stop: "Parar",
  angle: "Ángulo",
  power: "Fuerza",
  arena: "Campo del duelo de cañones",
} satisfies Translation<typeof text>;
