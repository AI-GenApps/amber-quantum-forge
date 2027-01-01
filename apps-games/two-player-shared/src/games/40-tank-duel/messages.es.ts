import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botDrives: "Aquí conduce el bot",
  getReady: "Prepárate",
  oneStick: "Desliza para moverte. El cañón apunta solo",
  twoSticks: "Pulgar izquierdo mueve, derecho apunta",
  arena: "Campo de tanques visto por {viewer}: {own} {ownHp} de vida, {rival} {rivalHp}",
  drive: "MOVER",
  aim: "MIRA",
  yourHp: "Tu vida",
  hpOf: "Vida de {name}",
} satisfies Translation<typeof text>;
