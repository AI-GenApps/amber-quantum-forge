import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  swing: "Golpe {n} de {total}",
  strongest: "Braço mais forte",
  beaten: "Derrota na força",
  nextSoon: "Já vem o próximo",
  struck: "Pancada dada! Aguarde",
  botStrikes: "O bot bate aqui",
  tap: "Toque para bater",
  gauge: "Medidor de força, golpe {swing}, você tem {points} pontos",
  bell: "PLIM!",
  strike: "BATER",
  yourHit: "Seu golpe",
  hit: "Golpe de {name}",
  total: "Total",
} satisfies Translation<typeof text>;
