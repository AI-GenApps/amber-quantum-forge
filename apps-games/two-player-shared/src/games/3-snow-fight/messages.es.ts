import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  throwOf: "Tiro {n} de {total}",
  roundWon: "¡Ronda ganada!",
  winsRound: "{name} gana la ronda",
  roundDrawn: "Ronda empatada",
  getReady: "Prepárate",
  directHit: "¡Impacto directo!",
  splash: "¡Plaf!",
  missed: "Fallaste",
  scoredHit: "{name} acertó",
  splashedClose: "{name} salpicó cerca",
  nameMissed: "{name} falló",
  away: "Bola en el aire",
  incoming: "¡Ahí viene!",
  botAiming: "El bot apunta",
  botWaits: "El bot espera",
  pull: "Estira y suelta para lanzar",
  arena: "Campo de nieve: {own} de vida aquí y {rival} para {name}",
} satisfies Translation<typeof text>;
