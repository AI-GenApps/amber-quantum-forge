import { CATALOG, loadGame } from "../../two-player-shared/src/catalog";
import { invitation } from "../../two-player-shared/src/online/Scanner";

const first = CATALOG.find((g) => g.slug === "tic-tac-toe");
if (!first) throw Error("Missing tutorial");
await loadGame(first);
document.body.dataset.invite = String(Boolean(invitation(location.href)));
