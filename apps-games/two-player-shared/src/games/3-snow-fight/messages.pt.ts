import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  throwOf: "Arremesso {n} de {total}",
  roundWon: "Rodada vencida!",
  winsRound: "{name} venceu a rodada",
  roundDrawn: "Rodada empatada",
  getReady: "Prepare-se",
  directHit: "Em cheio!",
  splash: "Splash!",
  missed: "Errou",
  scoredHit: "{name} acertou",
  splashedClose: "{name} passou raspando",
  nameMissed: "{name} errou",
  away: "Bola de neve no ar",
  incoming: "Lá vem",
  botAiming: "O bot está mirando",
  botWaits: "O bot espera",
  pull: "Puxe e solte para atirar",
  arena: "Arena de neve: sua vida {own}, vida de {name} {rival}",
} satisfies Translation<typeof text>;
