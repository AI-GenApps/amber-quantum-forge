import { dailyPuzzle, objectiveGoal } from "@web-games/chess-core";
import { Screen, StarRating, Tabs } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { selectArchive } from "../state/selectors";
import { t } from "../strings";

type Tab = "todo" | "done";

export function ArchiveScreen() {
  const { router, services } = useApp();
  const save = useSave();
  const [tab, setTab] = useState<Tab>("todo");
  const entries = selectArchive(save, services.today());
  const visible = entries.filter((entry) => (tab === "done") === (entry.result !== null));
  return (
    <Screen name="archive" class="ch-screen">
      <Backdrop slot="backdrop-tournament" />
      <ScreenHeader title={t("archive.title")} />
      <Tabs
        label={t("archive.tabs")}
        selected={tab}
        onChange={(id) => setTab(id === "done" ? "done" : "todo")}
        tabs={[
          { id: "todo", label: t("archive.todo") },
          { id: "done", label: t("archive.done") },
        ]}
      >
        {visible.length === 0 ? (
          <p class="ch-muted ch-empty" data-archive-empty="true">
            {tab === "todo" ? t("archive.noneTodo") : t("archive.noneDone")}
          </p>
        ) : (
          <ul class="ch-list" data-archive-list={tab}>
            {visible.map((entry) => (
              <li key={entry.key}>
                <button
                  type="button"
                  class="ch-row"
                  data-archive-date={entry.key}
                  aria-label={t("archive.rowLabel", {
                    date: entry.key,
                    goal: objectiveGoal(dailyPuzzle(entry.date).objective),
                    state: entry.result
                      ? t("archive.stateDone", { count: entry.result.stars })
                      : t("archive.stateTodo"),
                  })}
                  onClick={() => router.push("dailyPlay", { date: entry.key })}
                >
                  <span class="ch-row-main">{entry.key}</span>
                  {entry.result ? <StarRating value={entry.result.stars} /> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Tabs>
    </Screen>
  );
}
