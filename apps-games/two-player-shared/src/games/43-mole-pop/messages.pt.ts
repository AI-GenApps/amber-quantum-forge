import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  champion: "Fera das toupeiras!",
  beaten: "Não chegou primeiro a 30",
  getReady: "Prepare-se",
  botPlays: "O bot joga aqui",
  pop: "Acerte a sua cor",
  field: "Campo de toupeiras: {points} de {total} pontos",
  points: "Pontos",
} satisfies Translation<typeof text>;
