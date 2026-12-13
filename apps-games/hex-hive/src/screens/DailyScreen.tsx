import { LeaderboardView, useSignalValue } from "@web-games/arcade-online";
import { Button, Card, plural } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { ArtImage } from "../art/ArtImage";
import { Page } from "../components/Page";
import { dailyShareText } from "../game/shareText";
import { useShare } from "../game/useShare";
import { useSignal } from "../state/signal";
import { t } from "../strings";

/** Whole hours and minutes until the next UTC midnight. */
export const untilNextBoard = (nowMs: number): { hours: number; minutes: number } => {
  const next = Date.UTC(
    new Date(nowMs).getUTCFullYear(),
    new Date(nowMs).getUTCMonth(),
    new Date(nowMs).getUTCDate() + 1,
  );
  const minutes = Math.max(0, Math.ceil((next - nowMs) / 60_000));
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
};

export function DailyScreen() {
  const { router, session, profile, today, now, files, online } = useApp();
  const data = useSignal(profile.signal);
  const posted = useSignalValue(online.daily.state);
  const share = useShare();
  const date = today();
  const status = profile.dailyStatus(date);
  const left = untilNextBoard(now());
  const play = (): void => {
    const result = session.startDaily();
    if (result === "started" || result === "resumed") router.push("game");
  };
  const result = data.save.daily;
  return (
    <Page name="daily" title={t("daily.title")}>
      <ArtImage slot="daily-medallion" class="hh-medallion" files={files} />
      <p class="hh-body">{t("daily.intro")}</p>
      <p class="hh-muted">{t("daily.date", { date })}</p>
      {status === "available" ? (
        <Button size="large" fullWidth onClick={play}>
          {t("daily.play")}
        </Button>
      ) : null}
      {status === "in-progress" ? (
        <Button size="large" fullWidth onClick={play}>
          {t("daily.continue")}
        </Button>
      ) : null}
      {status === "done" && result ? (
        <Card title={t("daily.doneTitle")} tone="raised">
          <p class="hh-bignum">{result.score.toLocaleString("en-US")}</p>
          <Button
            variant="secondary"
            onClick={() => void share(dailyShareText(date, result.score, data.save.streak.count))}
          >
            {t("common.share")}
          </Button>
        </Card>
      ) : null}
      {status === "used" ? (
        <Card title={t("daily.usedTitle")}>
          <p class="hh-body">{t("daily.usedBody")}</p>
        </Card>
      ) : null}
      <Card>
        <dl class="hh-facts">
          <div>
            <dt>{t("daily.streak")}</dt>
            <dd>
              {t("daily.streakDays", {
                count: data.save.streak.count,
                unit: plural(data.save.streak.count, "day", "days"),
              })}
            </dd>
          </div>
          <div>
            <dt>{t("daily.last")}</dt>
            <dd>
              {result
                ? `${result.score.toLocaleString("en-US")} (${result.date})`
                : t("daily.none")}
            </dd>
          </div>
        </dl>
      </Card>
      {online.configured ? (
        <LeaderboardView
          key={`${posted.lastResult?.date ?? ""}:${posted.lastResult?.score ?? ""}`}
          online={online}
          date={date}
        />
      ) : null}
      <p class="hh-muted">{t("daily.next", { hours: left.hours, minutes: left.minutes })}</p>
    </Page>
  );
}
