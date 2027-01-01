import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  yourFleetWinsBang: "Sua frota venceu!",
  fleetWinsBang: "A frota de {name} venceu!",
  yourFleetWins: "Sua frota venceu",
  fleetWins: "A frota de {name} venceu",
  drawn: "Batalha empatada",
  getReady: "Prepare-se",
  botDefends: "O bot defende aqui",
  slide: "Deslize para bloquear",
  bothFleets: "As duas frotas, com seu barco e escudo embaixo",
  yourHalf: "Sua metade do mar, com seu barco e escudo embaixo",
  hits: "Acertos",
  blocks: "Bloqueios: {count}",
} satisfies Translation<typeof text>;
