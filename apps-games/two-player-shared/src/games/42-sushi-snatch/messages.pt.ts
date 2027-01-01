import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  dishes: {
    slice: "Fatia de peixe, 1 ponto",
    rice: "Bolinho de arroz, 3 pontos",
    decoy: "Pote de pimenta, menos 1 ponto",
  },
  getReady: "Prepare-se",
  fullPlate: "Prato cheio!",
  ateFirst: "{name} comeu antes",
  wait: "Ops, espere",
  botEats: "O bot come aqui",
  tapFood: "Toque na comida",
  turntable: "Uma esteira giratória de sushi, metade do seu lado",
  points: "Pontos",
} satisfies Translation<typeof text>;
