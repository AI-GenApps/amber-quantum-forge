import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botRobs: "O bot rouba aqui",
  botPatrols: "O bot patrulha aqui",
  getReady: "Prepare-se",
  lostNextCop: "Flagra! Moedas perdidas. Agora você é a Polícia",
  wonNextRobber: "Flagra! As moedas são suas. Agora você é o Ladrão",
  timeNextCop: "Tempo esgotado. Agora você é a Polícia",
  timeNextRobber: "Tempo esgotado. Agora você é o Ladrão",
  done: "Acabou",
  robberGoal: "Ladrão: pegue moedas, fuja da luz",
  copGoal: "Polícia: pegue o ladrão",
  robber: "Ladrão",
  cop: "Polícia",
  yourCoins: "Suas moedas",
  coinsOf: "Moedas de {name}",
  roomRobber:
    "Sala à noite vista por {viewer}: {name} de ladrão, {own} moedas a {rival}, faltam {seconds} segundos",
  roomCop:
    "Sala à noite vista por {viewer}: {name} de polícia, {own} moedas a {rival}, faltam {seconds} segundos",
} satisfies Translation<typeof text>;
