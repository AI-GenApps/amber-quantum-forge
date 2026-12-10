import { getPersona, outcomeFor } from "@web-games/chess-core";
import { Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { deltaText } from "../game/ResultSheet";
import { t } from "../strings";

export function HistoryScreen() {
  const { router } = useApp();
  const { history } = useSave();
  return (
    <Screen name="history" class="ch-screen">
      <Backdrop slot="backdrop-studio" />
      <ScreenHeader title={t("history.title")} />
      {history.length === 0 ? (
        <p class="ch-muted ch-empty" data-history-empty="true">
          {t("history.empty")}
        </p>
      ) : (
        <ul class="ch-list" data-history-list="true">
          {history.map((record) => {
            const opponent =
              record.opponent === "pass" ? t("history.pass") : getPersona(record.opponent).name;
            const outcome =
              record.opponent === "pass" ? null : outcomeFor(record.result, record.playerColor);
            const label = outcome === null ? record.result : t(`history.${outcome}`);
            return (
              <li key={record.id}>
                <button
                  type="button"
                  class="ch-row"
                  data-history-id={record.id}
                  aria-label={t("history.rowLabel", {
                    opponent,
                    result: label,
                    moves: record.moves,
                    date: record.date,
                  })}
                  onClick={() => router.push("replay", { id: record.id })}
                >
                  <span class="ch-row-main">{opponent}</span>
                  <span class="ch-muted">
                    {label} {record.ratingChange === null ? "" : deltaText(record.ratingChange)}
                  </span>
                  <span class="ch-muted">{record.date}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Screen>
  );
}
