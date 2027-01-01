import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  coral: "Coral",
  blue: "Azul",
  tie: "Empate, ¡se repite!",
  botScored: "Gol del bot",
  youScored: "Marcaste",
  goal: "¡Gol!",
  scored: "Marcó {name}",
  botPushes: "Aquí empuja el bot",
  getReady: "Prepárate",
  scared: "¡Un ácaro te asustó!",
  push: "Empuja la bola a casa",
  press: "Toca y desliza para guiar",
  arena:
    "Arena vista por {viewer}: {own} {ownGoals} goles, {rival} {rivalGoals}, quedan {seconds} segundos",
  time: "Tiempo",
} satisfies Translation<typeof text>;
