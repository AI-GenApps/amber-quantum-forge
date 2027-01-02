import { language } from "../../i18n";

/** The rules offered first: Brazilian in Portuguese, otherwise Argentine. */
export const defaultRules = (): "ar" | "br" => (language === "pt-BR" ? "br" : "ar");
