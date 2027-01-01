import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  yard: "Pátio, você tem {points} de {goal} pontos",
  cleared: "Pátio limpo",
  wallFell: "Seu muro caiu",
  botFires: "O bot atira aqui",
  reloading: "Recarregando",
  fullPower: "Força total, solte!",
  liftToFire: "Solte para atirar",
  holdToCharge: "Segure: carregar",
  firstTo: "Meta: {goal}",
} satisfies Translation<typeof text>;
