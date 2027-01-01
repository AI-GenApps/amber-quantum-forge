import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  feast: "Banquete de peixe!",
  even: "Pesca empatada",
  inHole: "No buraco!",
  botWaddles: "O bot anda aqui",
  walk: "Segure para andar, solte para deslizar",
  rink: "Pista vista por {viewer}: você tem {mine} de {target} peixes, {name} {theirs}",
} satisfies Translation<typeof text>;
