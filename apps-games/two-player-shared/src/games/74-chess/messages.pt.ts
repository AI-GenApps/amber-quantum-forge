import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  threefold: "Empate, posição repetida",
  fiftyMove: "Empate, cinquenta lances",
  fewPieces: "Empate, faltam peças",
  stalemate: "Empate, rei afogado",
  mateYou: "Xeque-mate, você venceu",
  mateBot: "Xeque-mate, o bot venceu",
  mate: "Xeque-mate, {name} venceu",
  getReady: "Prepare-se",
  check: "Xeque! {status}",
  thinking: "Pensando...",
  board: "Tabuleiro de xadrez, lado de {name}, brancas embaixo",
  boardBlack: "Tabuleiro de xadrez, lado de {name}, pretas embaixo",
  pieceAt: "{square}, {piece} de {side}",
  red: "Vermelho",
  blue: "Azul",
  pieces: { 1: "peão", 2: "cavalo", 3: "bispo", 4: "torre", 5: "dama", 6: "rei" },
  pickUp: "Pegar {piece}",
  moveTo: "Mover para {square}",
  promote: "Promover o peão a",
  promoteTo: "Promover a {piece}",
  castleMoved: "Rei ou torre já moveu",
  castleCheck: "Sem roque em xeque",
  castleBlocked: "Roque bloqueado",
  castleAttacked: "Caminho do rei atacado",
} satisfies Translation<typeof text>;
