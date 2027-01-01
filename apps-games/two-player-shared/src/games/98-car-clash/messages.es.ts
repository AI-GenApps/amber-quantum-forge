import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  driveOn: "avanzando",
  drive: "avanzar",
  flip: "girar",
  jump: "saltar",
  youClash: "Ganas el choque",
  winsClash: "{name} gana el choque",
  headHit: "¡A la cabeza!",
  botDrives: "Aquí conduce el bot",
  tapControls: "Toca avanzar para activar o parar; saltar, y otra vez para girar",
  holdControls: "Mantén avanzar, toca saltar y otra vez para girar",
  yourHits: "Golpes",
  theirHits: "{name}",
  arena: "Pista de autos vista por {viewer}: {me} {mine} golpes de cabeza, {them} {theirs}",
} satisfies Translation<typeof text>;
