import type { Translation } from "../i18n";
import type { kindText } from "./types";

export default {
  GT: "Tabuleiro",
  CD: "Cartas e dados",
  RP: "Física",
  RT: "Reflexos",
  AS: "Mira",
  OT: "Outros",
} satisfies Translation<typeof kindText>;
