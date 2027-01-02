import type { Translation } from "../../i18n";
import type { pregameText } from "./pregame";

export default {
  missing: "Este juego no está en el catálogo.",
  back: "Atrás",
  rules: "Reglas",
  howTo: "Cómo jugar",
  gotIt: "Entendido",
  fingers: { one: "Usa {count} dedo a la vez.", other: "Usa {count} dedos a la vez." },
  fewTouches: {
    one: "Este dispositivo detecta {count} toque; el juego puede sentirse limitado.",
    other: "Este dispositivo detecta {count} toques; el juego puede sentirse limitado.",
  },
  createRoom: "Crear sala · 2–{n} personas",
  opponent: "Contra quién",
  play: "Jugar",
  friend: "vs. Persona",
  bot: "vs. Bot",
  twoPlayers: "Dos personas",
  solo: "En solitario",
  noBot: "Este juego aún no tiene bot.",
  tableSize: "Tamaño de mesa",
  seats: { one: "{count} lugar", other: "{count} lugares" },
  match: "Partida",
  elimination: "Eliminación",
  hands: "5 manos",
  computers: {
    one: "{count} rival de computadora · Dificultad",
    other: "{count} rivales de computadora · Dificultad",
  },
  ruleSet: "Reglas",
  argentine: "Argentino",
  brazilian: "Brasileño",
  botLevel: "Nivel del bot",
  levels: { 1: "Fácil", 2: "Medio", 3: "Difícil" },
  start: "Empezar",
  withFriends: "Jugar en grupo",
} satisfies Translation<typeof pregameText>;
