import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  categories: {
    world: "Mundo e lugares",
    science: "Ciência e natureza",
    screen: "Filmes, TV e música",
    sport: "Esporte e jogos",
    life: "Comida e dia a dia",
    history: "História e invenções",
  },
  shapes: ["triângulo", "círculo", "losango", "quadrado"],
  final: "Final",
  getReady: "Prepare-se!",
  waitingPlayers: "Aguardando jogadores",
  correctAnswer: "resposta certa",
  wrongAnswer: "sua resposta errada",
  correct: "Acertou!",
  noAnswer: "Sem resposta",
  notThisTime: "Não foi dessa vez",
  notConfirmed: "Resposta não confirmada. Tente de novo",
  sending: "Enviando…",
  notSent: "Resposta não enviada. Tente de novo",
  locked: "Travada",
  result: "{verdict} +{points} pts · #{rank}",
  answerWas: "Resposta {letter}",
  watching: "Assistindo",
  answerLocked: "Resposta travada · {letter}",
  firstTap: "Vale o primeiro toque",
  choose: "Escolha uma resposta",
  correctWas: "Resposta certa: {letter}. {answer}",
} satisfies Translation<typeof text>;
