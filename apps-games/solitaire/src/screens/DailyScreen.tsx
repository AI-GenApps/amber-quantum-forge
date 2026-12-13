import { Button, Modal, Screen, StarRating } from "@web-games/kit";
import {
  archiveDates,
  dailyDeal,
  dateFromUtcMs,
  displayStreak,
  formatDate,
  freezeAvailable,
  MEDALLIONS,
  resultKey,
  type UtcDate,
  VARIANT_IDS,
  type VariantId,
} from "@web-games/solitaire-core";
import { useState } from "preact/hooks";
import { useEnv } from "../app/AppContext";
import { ArtImage } from "../art/ArtImage";
import { MedallionFallback } from "../art/fallbacks";
import { ScreenHeader } from "../components/ScreenHeader";
import { optionsLabel, VARIANT_NAMES } from "../copy";
import { DailyRank } from "../online/screens/DailyRank";
import { useProfile } from "../state/profile";

interface Pending {
  readonly variant: VariantId;
  readonly date: UtcDate;
}

export function DailyScreen() {
  const env = useEnv();
  const profile = useProfile(env.profile);
  const today = dateFromUtcMs(env.now());
  const streak = profile.daily.streak;
  const shown = displayStreak(streak, today);
  const [pending, setPending] = useState<Pending | null>(null);
  const [archive, setArchive] = useState(false);

  const launch = (target: Pending): void => {
    const daily = dailyDeal(target.variant, target.date);
    if (!daily) return;
    env.router.replace("game", {
      deal: daily.deal,
      dailyDate: daily.date,
      resume:
        profile.games[target.variant]?.dailyDate === daily.date &&
        profile.games[target.variant]?.seed === daily.deal.seed,
    });
  };

  const start = (target: Pending): void => {
    const saved = profile.games[target.variant];
    const daily = dailyDeal(target.variant, target.date);
    const same = saved && daily && saved.seed === daily.deal.seed && saved.dailyDate === daily.date;
    if (saved && saved.moves.length > 0 && !same) setPending(target);
    else launch(target);
  };

  const chip = (variant: VariantId, date: UtcDate) => {
    const key = resultKey(date, variant);
    const result = profile.daily.results[key];
    return (
      <button
        key={variant}
        type="button"
        class={`chip${result ? " chip--done" : ""}`}
        data-testid={`daily-${formatDate(date)}-${variant}`}
        aria-label={`${VARIANT_NAMES[variant]} ${formatDate(date)}${result ? `, solved with ${result.stars} stars` : ", not solved"}`}
        onClick={() => start({ variant, date })}
      >
        <span>{VARIANT_NAMES[variant]}</span>
        <span>{result ? "★".repeat(result.stars) : "–"}</span>
      </button>
    );
  };

  return (
    <Screen name="daily" class="page">
      <ScreenHeader title="Daily deals" />
      <div class="page-body">
        <section class="panel streak" aria-label="Streak">
          <ArtImage
            slot="daily-medallion"
            class="streak-medal"
            fallback={<MedallionFallback tier={0} />}
          />
          <div>
            <h2 data-testid="streak">
              {shown} {shown === 1 ? "day" : "days"}
            </h2>
            <p class="muted">
              Longest {streak.longest}.{" "}
              {freezeAvailable(streak, today) ? "One freeze ready." : "No freeze ready."}
            </p>
          </div>
        </section>
        <ul class="medallions" aria-label="Medallions">
          {MEDALLIONS.map((medallion) => {
            const earned = streak.medallions.includes(medallion.days);
            return (
              <li key={medallion.days} class={earned ? "medal medal--on" : "medal"}>
                <MedallionFallback tier={medallion.days} />
                <span>{medallion.name}</span>
                <small>{earned ? "Earned" : `${medallion.days} days`}</small>
              </li>
            );
          })}
        </ul>
        <section aria-label="Today">
          <h2>Today, {formatDate(today)}</h2>
          <ul class="daily-list">
            {VARIANT_IDS.map((variant) => {
              const daily = dailyDeal(variant, today);
              const result = profile.daily.results[resultKey(today, variant)];
              return (
                <li key={variant} class="panel daily-row" data-testid={`daily-row-${variant}`}>
                  <div>
                    <h3>{VARIANT_NAMES[variant]}</h3>
                    <p class="muted">
                      {daily ? optionsLabel(daily.deal.options) : "Not available"}
                    </p>
                    <DailyRank date={formatDate(today)} variant={variant} />
                  </div>
                  {result ? <StarRating value={result.stars} /> : null}
                  <Button
                    variant={result ? "secondary" : "primary"}
                    disabled={!daily}
                    onClick={() => start({ variant, date: today })}
                  >
                    {result ? "Replay" : "Play"}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
        {env.online.configured ? (
          <Button variant="secondary" fullWidth onClick={() => env.router.push("leaderboard")}>
            Daily leaderboards
          </Button>
        ) : null}
        <section aria-label="Archive">
          <button
            type="button"
            class="panel archive-toggle"
            aria-expanded={archive}
            onClick={() => setArchive(!archive)}
          >
            Last 30 days {archive ? "(hide)" : "(show)"}
          </button>
          {archive ? (
            <ul class="archive-list">
              {archiveDates(today).map((date) => (
                <li key={formatDate(date)} class="archive-row">
                  <span class="archive-date">{formatDate(date)}</span>
                  <span class="archive-chips">
                    {VARIANT_IDS.map((variant) => chip(variant, date))}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <p class="muted">Archive wins give stars but do not extend the streak.</p>
        </section>
      </div>
      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title="Replace your saved game?"
      >
        <p>
          Starting this deal counts your saved {pending ? VARIANT_NAMES[pending.variant] : ""} game
          as played.
        </p>
        <div class="menu-actions">
          <Button
            variant="primary"
            fullWidth
            onClick={() => {
              const target = pending;
              setPending(null);
              if (target) launch(target);
            }}
          >
            Start the daily deal
          </Button>
          <Button variant="ghost" fullWidth onClick={() => setPending(null)}>
            Keep my game
          </Button>
        </div>
      </Modal>
    </Screen>
  );
}
