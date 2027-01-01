import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  heat: {
    warm: "A batata está morna",
    hot: "A batata está quente",
    flaming: "A batata está pegando fogo",
  },
  boom: "Bum! Tarde demais",
  safe: "Ufa!",
  catch: "Pegue!",
  inAir: "No ar",
  holdTight: "Segure firme",
  fumble: "Ops!",
  tapGreen: "Toque no verde",
  passes: "Passes",
  theirPasses: "Passes de {name}",
} satisfies Translation<typeof text>;
