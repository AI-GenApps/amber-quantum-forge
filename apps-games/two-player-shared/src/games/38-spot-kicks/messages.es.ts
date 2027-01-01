import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  level: "Empate tras 12 pares",
  won: "¡Tanda ganada!",
  beaten: "Derrota desde el punto",
  getReady: "Prepárate",
  goal: "¡GOL!",
  saved: "¡ATAJADO!",
  missed: "¡FUERA!",
  botPicks: "Aquí elige el bot",
  locked: "Elegido",
  nobody: "Nadie eligió: otra vez",
  swipeShoot: "Desliza para tirar",
  swipeDive: "Desliza para atajar",
  kicking: "Penal {n}: tú tiras. Goles: {own} a {rival}",
  keeping: "Penal {n}: tú atajas. Goles: {own} a {rival}",
  goals: "Goles",
  hasLocked: "{name} ya eligió",
  choosing: "{name} elige",
  kickKicker: "Tiro {n}: pateas",
  kickKeeper: "Tiro {n}: atajas",
  shoot: { L: "Tirar a la izquierda", C: "Tirar al centro", R: "Tirar a la derecha" },
  dive: { L: "Lanzarse a la izquierda", C: "Quedarse al centro", R: "Lanzarse a la derecha" },
} satisfies Translation<typeof text>;
