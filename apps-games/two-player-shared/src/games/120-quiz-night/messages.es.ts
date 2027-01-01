import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  categories: {
    world: "Mundo y lugares",
    science: "Ciencia y naturaleza",
    screen: "Cine, TV y música",
    sport: "Deporte y juegos",
    life: "Comida y vida diaria",
    history: "Historia e inventos",
  },
  shapes: ["triángulo", "círculo", "rombo", "cuadrado"],
  final: "Final",
  getReady: "¡Prepárate!",
  waitingPlayers: "Esperando a los demás",
  correctAnswer: "respuesta correcta",
  wrongAnswer: "tu respuesta errónea",
  correct: "¡Correcto!",
  noAnswer: "Sin respuesta",
  notThisTime: "Esta vez no",
  notConfirmed: "Sin confirmar. Reintenta",
  sending: "Enviando…",
  notSent: "No se envió. Reintenta",
  locked: "Fijada",
  result: "{verdict} +{points} ptos · #{rank}",
  answerWas: "Respuesta {letter}",
  watching: "Observando",
  answerLocked: "Respuesta fijada · {letter}",
  firstTap: "El primer toque cuenta",
  choose: "Elige una respuesta",
  correctWas: "Respuesta correcta {letter}. {answer}",
} satisfies Translation<typeof text>;
