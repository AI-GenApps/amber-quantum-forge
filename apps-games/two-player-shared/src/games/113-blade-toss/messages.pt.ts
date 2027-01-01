import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botHas: "O bot está com a lâmina",
  botAway: "A lâmina do bot está no ar",
  slide: "Deslize para defender, suba para lançar",
  away: "Lâmina lançada",
  reloading: "Recarregando",
  field: "Campo do Duelo de Lâminas visto por {viewer}: {me} {mine} pontos, {them} {theirs}",
} satisfies Translation<typeof text>;
