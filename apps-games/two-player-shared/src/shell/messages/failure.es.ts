import type { Translation } from "../../i18n";
import type { failureText } from "./failure";

export default { failed: "Algo falló en este juego.", back: "Atrás" } satisfies Translation<
  typeof failureText
>;
