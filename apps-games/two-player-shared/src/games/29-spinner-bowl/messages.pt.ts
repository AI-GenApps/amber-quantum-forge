import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  spinning: "Ainda girando!",
  bothFell: "Os dois caíram",
  overRim: "Passou da borda",
  getReady: "Prepare-se",
  botSteers: "O bot guia aqui",
  drag: "Arraste para guiar",
  bowl: "Arena vista por {viewer}: seu pião está a {gap} unidades da borda",
  closing: "A arena está fechando",
} satisfies Translation<typeof text>;
