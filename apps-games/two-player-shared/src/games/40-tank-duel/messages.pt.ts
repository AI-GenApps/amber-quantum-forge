import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botDrives: "O bot dirige aqui",
  getReady: "Prepare-se",
  oneStick: "Arraste para andar. A torre mira sozinha",
  twoSticks: "Dedo esquerdo anda, direito mira",
  arena: "Arena de tanques vista por {viewer}: {own} {ownHp} de vida, {rival} {rivalHp}",
  drive: "ANDAR",
  aim: "MIRA",
  yourHp: "Sua vida",
  hpOf: "Vida de {name}",
} satisfies Translation<typeof text>;
