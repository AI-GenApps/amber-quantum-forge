import { game } from "../../../test/helpers";
import { describeDiceSheetView } from "../10-dice-sheet/viewSuite";
import { game as module } from "./index";

describeDiceSheetView({
  title: "89 Dice Sheet 2",
  entry: game(89, "CD", {
    slug: "dice-sheet-2",
    name: "Dice Sheet 2",
    load: async () => ({ game: module }),
  }),
  rowCount: 11,
  bonus: false,
});
