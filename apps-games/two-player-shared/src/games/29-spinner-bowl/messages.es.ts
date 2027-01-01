import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  spinning: "¡Siguen girando!",
  bothFell: "Cayeron ambos",
  overRim: "Fuera del borde",
  getReady: "Prepárate",
  botSteers: "Aquí juega el bot",
  drag: "Desliza para guiar",
  bowl: "Arena vista por {viewer}: tu trompo está a {gap} unidades del borde",
  closing: "La arena se encoge",
} satisfies Translation<typeof text>;
