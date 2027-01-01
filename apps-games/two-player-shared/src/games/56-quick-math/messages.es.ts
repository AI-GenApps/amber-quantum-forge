import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  tooSlow: "Muy lento",
  correct: "¡Correcto! +1",
  wrong: "Mal, {name} +1",
  youGot: "Acertaste",
  got: "Acertó {name}",
  youSlipped: "Fallaste, +1",
  slipped: "{name} falló, +1",
} satisfies Translation<typeof text>;
