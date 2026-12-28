import { game } from "../../../test/helpers";
import { game as module } from "./index";
import { describeDiceSheetView } from "./viewSuite";

describeDiceSheetView({
  title: "10 Dice Sheet",
  entry: game(10, "CD", {
    slug: "dice-sheet",
    name: "Dice Sheet",
    load: async () => ({ game: module }),
  }),
  rowCount: 13,
  bonus: true,
});
