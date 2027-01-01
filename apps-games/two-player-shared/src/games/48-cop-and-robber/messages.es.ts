import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botRobs: "Aquí roba el bot",
  botPatrols: "Aquí patrulla el bot",
  getReady: "Prepárate",
  lostNextCop: "¡Alto! Pierdes monedas. Ahora eres policía",
  wonNextRobber: "¡Alto! Monedas tuyas. Ahora robas tú",
  timeNextCop: "Se acabó el tiempo. Ahora eres policía",
  timeNextRobber: "Se acabó el tiempo. Ahora robas tú",
  done: "Fin",
  robberGoal: "Ladrón: toma monedas y evita la luz",
  copGoal: "Policía: atrapa al ladrón",
  robber: "Ladrón",
  cop: "Policía",
  yourCoins: "Tus monedas",
  coinsOf: "Monedas de {name}",
  roomRobber:
    "Sala de noche vista por {viewer}: {name} roba, monedas {own} a {rival}, quedan {seconds} segundos",
  roomCop:
    "Sala de noche vista por {viewer}: {name} patrulla, monedas {own} a {rival}, quedan {seconds} segundos",
} satisfies Translation<typeof text>;
