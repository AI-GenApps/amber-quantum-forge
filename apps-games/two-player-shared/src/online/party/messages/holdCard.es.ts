import type { Translation } from "../../../i18n";
import type { holdText } from "./holdCard";

export default {
  hold: "Mantén pulsado para ver",
  label:
    "Tu carta secreta. Mantén pulsado para verla. El lector de pantalla puede leerla en voz alta; usa audífonos.",
} satisfies Translation<typeof holdText>;
