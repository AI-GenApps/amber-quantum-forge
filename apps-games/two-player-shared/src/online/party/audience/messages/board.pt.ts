import type { Translation } from "../../../../i18n";
import type { boardText } from "./board";

export default {
  held: "Preso",
  deck: "Baralho · {n}",
  draw: "Comprar",
  played: "Jogada",
  goal: "Meta · {name}",
  pips: {
    one: "{name} · {count} ponto · {bar} na barra",
    other: "{name} · {count} pontos · {bar} na barra",
  },
  roll: "Rolar",
  blocked: "Bloqueado",
  leftDice: "Restam {dice}",
  borneOff: "Retiradas",
  names: {
    "wall-dash": "tabuleiro de Corrida de Muros",
    "pair-flip": "tabuleiro de Jogo dos Pares",
    "dot-bloom": "tabuleiro de Pontos em Flor",
    "card-chase": "tabuleiro de Corrida de Cartas",
    "dice-sheet-2": "tabuleiro de Cartela de Dados 2",
    "shut-the-box": "tabuleiro de Fecha a Caixa",
    backgammon: "tabuleiro de gamão",
  },
  red: "Vermelho",
  blue: "Azul",
} satisfies Translation<typeof boardText>;
