import type { Translation } from "../../i18n";
import type { gridText } from "./grid";

export default { board: "Tablero", cell: "Fila {row}, columna {column}" } satisfies Translation<
  typeof gridText
>;
