import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  feast: "¡Banquete de peces!",
  even: "Pesca pareja",
  inHole: "¡Al agujero!",
  botWaddles: "Aquí camina el bot",
  walk: "Mantén para andar, suelta para resbalar",
  rink: "Pista vista por {viewer}: tienes {mine} de {target} peces, {name} {theirs}",
} satisfies Translation<typeof text>;
