import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  level: "Empate após 12 séries",
  won: "Vitória nos pênaltis!",
  beaten: "Derrota nos pênaltis",
  getReady: "Prepare-se",
  goal: "GOL!",
  saved: "DEFENDEU!",
  missed: "PRA FORA!",
  botPicks: "O bot escolhe aqui",
  locked: "Escolha feita",
  nobody: "Ninguém escolheu: de novo",
  swipeShoot: "Deslize para chutar",
  swipeDive: "Deslize para pular",
  kicking: "Pênalti {n}: você chuta. {own} gols a {rival}",
  keeping: "Pênalti {n}: você defende. {own} gols a {rival}",
  goals: "Gols",
  hasLocked: "{name} já escolheu",
  choosing: "{name} está escolhendo",
  kickKicker: "Chute {n}: você bate",
  kickKeeper: "Chute {n}: no gol",
  shoot: { L: "Chutar à esquerda", C: "Chutar no meio", R: "Chutar à direita" },
  dive: { L: "Pular à esquerda", C: "Ficar no meio", R: "Pular à direita" },
} satisfies Translation<typeof text>;
