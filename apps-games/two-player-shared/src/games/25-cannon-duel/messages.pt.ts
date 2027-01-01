import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepare-se",
  outOfShells: "Sem balas: empate",
  directHit: "Na mosca!",
  youWereHit: "Você levou um tiro",
  wasHit: "Acertaram {name}",
  missed: "{name} errou",
  outOfArena: "Fora da arena",
  tooShort: "Curto demais",
  tooLong: "Longe demais",
  shellAway: "Bala no ar",
  incoming: "Lá vem",
  botAiming: "O bot está mirando",
  stopAngle: "Pare o ângulo",
  stopPower: "Pare a força",
  locksPower: "trava a força e atira",
  locksAngle: "trava o ângulo",
  inFlight: "bala no ar",
  botSide: "o bot joga deste lado",
  waitTurn: "aguarde sua vez",
  bot: "Bot",
  stop: "Parar",
  angle: "Ângulo",
  power: "Força",
  arena: "Arena do duelo de canhões",
} satisfies Translation<typeof text>;
