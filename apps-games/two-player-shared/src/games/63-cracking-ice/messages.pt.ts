import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  bothFell: "Os dois caíram: sem ponto",
  youFell: "Você caiu!",
  fell: "{name} caiu!",
  drawn: "Empate: sem ponto",
  botSlides: "O bot desliza aqui",
  keepMoving: "Não pare: o gelo quebra",
  floorFull: "Piso de gelo inteiro com os dois filhotes de foca",
  floorHalf: "Sua metade do gelo, com seu filhote de foca embaixo",
  reachable: "Blocos ao alcance:",
} satisfies Translation<typeof text>;
