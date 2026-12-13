import type { TrainingEntry, TrainingResult } from "../online/net/training-api";
import { t } from "../strings";

/** `33s`, or `1m 05s` from a minute on. */
export const formatTime = (durationMs: number): string => {
  const total = Math.max(0, Math.round(durationMs / 1000));
  if (total < 60) return t("leaderboard.timeValue", { seconds: total });
  return t("leaderboard.timeMinutes", {
    minutes: Math.floor(total / 60),
    seconds: String(total % 60).padStart(2, "0"),
  });
};

interface RowProps {
  readonly rank: number;
  readonly name: string;
  readonly accuracy: number;
  readonly durationMs: number;
  readonly you: boolean;
  readonly pinned?: boolean;
}

function Row({ rank, name, accuracy, durationMs, you, pinned = false }: RowProps) {
  const time = formatTime(durationMs);
  return (
    <tr
      class="ch-lb-row"
      data-lb-row={rank}
      data-you={you ? "true" : undefined}
      data-pinned={pinned ? "true" : undefined}
      aria-label={t(pinned ? "leaderboard.pinnedLabel" : "leaderboard.rowLabel", {
        rank,
        name,
        accuracy,
        time,
      })}
    >
      <td class="ch-lb-rank">{rank}</td>
      <td class="ch-lb-name">
        <span class="ch-lb-namebox">
          <span class="ch-lb-nick">{name}</span>
          {you ? <span class="ch-lb-you">{t("leaderboard.you")}</span> : null}
        </span>
      </td>
      <td class="ch-lb-accuracy">{t("leaderboard.accuracyValue", { accuracy })}</td>
      <td class="ch-lb-time">{time}</td>
    </tr>
  );
}

interface TableProps {
  readonly entries: readonly TrainingEntry[];
  /** The player's own result when it is not among `entries`; pinned under them. */
  readonly pinned: TrainingResult | null;
  readonly ownName: string;
}

export function LeaderboardTable({ entries, pinned, ownName }: TableProps) {
  return (
    <table class="ch-lb-table" data-lb-table="true">
      <caption class="ch-lb-caption">{t("leaderboard.caption")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("leaderboard.rank")}</th>
          <th scope="col">{t("leaderboard.player")}</th>
          <th scope="col">{t("leaderboard.accuracy")}</th>
          <th scope="col">{t("leaderboard.time")}</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <Row
            key={entry.rank}
            rank={entry.rank}
            name={entry.nickname}
            accuracy={entry.accuracy}
            durationMs={entry.durationMs}
            you={entry.you}
          />
        ))}
      </tbody>
      {pinned === null ? null : (
        <tfoot>
          <tr class="ch-lb-gap">
            <td colSpan={4}>{t("leaderboard.pinnedNote")}</td>
          </tr>
          <Row
            rank={pinned.rank}
            name={ownName}
            accuracy={pinned.accuracy}
            durationMs={pinned.durationMs}
            you
            pinned
          />
        </tfoot>
      )}
    </table>
  );
}
