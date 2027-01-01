import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  die: "Dado sin tirar",
  dieShowing: "Dado en {value}",
  draw: "Iguales: ronda empatada",
  youRound: "Ganas la ronda",
  round: "{name} gana la ronda",
  theyStuck: "{name} no tenía jugada",
  youStuck: "Sin jugada: fin de tu turno",
  botRolling: "El bot tira los dados",
  botShutting: "El bot cierra fichas",
  roll: "Tu turno: tira los dados",
  shutUp: "Cierra fichas que sumen {total}",
  cannot: "No se puede sumar {total}",
  toBeat: "A superar: {score}",
  open: "Abierto: {sum}",
  rollButton: "TIRAR",
  shutButton: "Cerrar",
  tileShut: "Ficha {tile}, cerrada",
  tilePicked: "Ficha {tile}, elegida",
  tileOpen: "Ficha {tile}, abierta",
  rail: "{name}: {total} abierto",
} satisfies Translation<typeof text>;
