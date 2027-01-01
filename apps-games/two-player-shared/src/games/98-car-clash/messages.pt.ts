import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  driveOn: "andando",
  drive: "andar",
  flip: "giro",
  jump: "pulo",
  youClash: "Você venceu o choque",
  winsClash: "{name} venceu o choque",
  headHit: "Na cabeça!",
  botDrives: "O bot dirige aqui",
  tapControls: "Toque andar (liga/desliga), pulo, pulo de novo para girar",
  holdControls: "Segure andar, toque pulo, toque de novo para girar",
  yourHits: "Acertos",
  theirHits: "{name}",
  arena: "Arena de carros vista por {viewer}: {me} {mine} acertos na cabeça, {them} {theirs}",
} satisfies Translation<typeof text>;
