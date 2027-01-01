import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  pullFurther: "Puxe o disco mais para trás",
  rink: "Mesa: {across} de {total} discos já passaram",
  atHome: "no seu lado",
  flick: "Lançar",
  sliding: "Discos deslizando",
  outOfTime: "Tempo esgotado",
  ranOut: "Acabou o tempo de {name}",
  settled: "Tudo parado",
  settledYours: "Parou, sua vez a seguir",
  letGo: "Solte para lançar",
  pull: "Puxe mais",
  pullAndLetGo: "Puxe um disco e solte",
} satisfies Translation<typeof text>;
