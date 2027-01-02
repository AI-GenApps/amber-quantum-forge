import { language } from "../../i18n";
import type { Skin } from "../../kits/deck40/names";

/** Spanish cards in Spanish, French ones otherwise. Only the picture differs. */
export const skin = (): Skin => (language === "es" ? "spanish" : "french");
