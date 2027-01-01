import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  threefold: "Tablas, posición repetida",
  fiftyMove: "Tablas, cincuenta jugadas",
  fewPieces: "Tablas, faltan piezas",
  stalemate: "Tablas, ahogado",
  mateYou: "Jaque mate, ganas",
  mateBot: "Jaque mate, gana el bot",
  mate: "Jaque mate, gana {name}",
  getReady: "Prepárate",
  check: "¡Jaque! {status}",
  thinking: "Pensando...",
  board: "Tablero de ajedrez, lado de {name}, blancas abajo",
  boardBlack: "Tablero de ajedrez, lado de {name}, negras abajo",
  pieceAt: "{square}, {piece} de {side}",
  red: "Rojo",
  blue: "Azul",
  pieces: { 1: "peón", 2: "caballo", 3: "alfil", 4: "torre", 5: "dama", 6: "rey" },
  pickUp: "Tomar {piece}",
  moveTo: "Mover a {square}",
  promote: "Coronar el peón como",
  promoteTo: "Coronar: {piece}",
  castleMoved: "Rey o torre ya movidos",
  castleCheck: "No hay enroque en jaque",
  castleBlocked: "Enroque bloqueado",
  castleAttacked: "Paso del rey atacado",
} satisfies Translation<typeof text>;
