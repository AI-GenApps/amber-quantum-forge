import type { Translation } from "../i18n";
import type { kindText } from "./types";

export default {
  GT: "Tablero",
  CD: "Cartas y dados",
  RP: "Física",
  RT: "Reflejos",
  AS: "Puntería",
  OT: "Otros",
} satisfies Translation<typeof kindText>;
