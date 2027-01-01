import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  coral: "Coral",
  blue: "Azul",
  tie: "Empate, de novo!",
  botScored: "Gol do bot",
  youScored: "Você marcou",
  goal: "Gol!",
  scored: "{name} marcou",
  botPushes: "O bot empurra aqui",
  getReady: "Prepare-se",
  scared: "Susto com um ácaro!",
  push: "Empurre a bola para casa",
  press: "Arraste para guiar",
  arena:
    "Arena vista por {viewer}: {own} {ownGoals} gols, {rival} {rivalGoals}, faltam {seconds} segundos",
  time: "Tempo",
} satisfies Translation<typeof text>;
