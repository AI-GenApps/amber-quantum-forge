import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  dishes: {
    slice: "Corte de pescado, 1 punto",
    rice: "Bola de arroz, 3 puntos",
    decoy: "Olla de chile, menos 1 punto",
  },
  getReady: "Prepárate",
  fullPlate: "¡Plato lleno!",
  ateFirst: "{name} comió antes",
  wait: "Uy, espera",
  botEats: "Aquí come el bot",
  tapFood: "Toca tu comida",
  turntable: "Una bandeja giratoria de sushi, la mitad de tu lado",
  points: "Puntos",
} satisfies Translation<typeof text>;
