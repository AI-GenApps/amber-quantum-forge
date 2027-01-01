import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  reasons: {
    landed: "Cayó dentro",
    "own-half": "Cayó en su propia mitad",
    out: "Salió de las líneas",
    net: "Dio en la red",
    serve: "El saque fue muy lento",
  },
  drawn: "Partido empatado",
  getReady: "Prepárate",
  yourServe: "Tu saque",
  youServe: "Sacas tú",
  serves: "Saca {name}",
  point: "¡Punto! {serve}",
  pointTo: "Punto para {name}. {serve}",
  botPlays: "Aquí juega el bot",
  drag: "Desliza para correr",
  court: "Cancha de playa con tu cangrejo bajo la red",
  half: "Tu mitad de la cancha, con tu cangrejo y la red arriba",
} satisfies Translation<typeof text>;
