import { Button, Card } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { t } from "../../strings";
import { controlLabel } from "../format";
import type { WireMatch } from "../wire";

/** Games still running for this guest (left with the back button, or the app was closed). */
export function ActiveGames({ enabled }: { readonly enabled: boolean }) {
  const { router, online } = useApp();
  const [games, setGames] = useState<readonly WireMatch[]>([]);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    online.api
      .active()
      .then((list) => alive && setGames(list))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [enabled, online]);
  return (
    <>
      {games.map((game) => (
        <Card key={game.id} tone="raised">
          <p class="ch-subtitle">{t("online.continue")}</p>
          <p class="ch-body" data-active-game={game.id}>
            {t("online.continueBody", {
              name: game.yourColor === "white" ? game.black.nickname : game.white.nickname,
              control: controlLabel(game.timeControl),
            })}
          </p>
          <Button
            variant="primary"
            fullWidth
            onClick={() => router.push("onlineGame", { matchId: game.id })}
          >
            {t("online.continueButton")}
          </Button>
        </Card>
      ))}
    </>
  );
}
