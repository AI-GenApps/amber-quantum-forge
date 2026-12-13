import { ProgressBar, Screen } from "@web-games/kit";
import {
  archiveWon,
  dailiesWon,
  emptyStats,
  nextUnlock,
  type StatsEntry,
  statsForVariant,
  totalStars,
  VARIANT_IDS,
  winRate,
} from "@web-games/solitaire-core";
import { useEnv } from "../app/AppContext";
import { ScreenHeader } from "../components/ScreenHeader";
import { optionsKeyLabel, VARIANT_NAMES } from "../copy";
import { formatTime } from "../game/engine";
import { useProfile } from "../state/profile";

const dash = (value: number | null, format: (n: number) => string = String): string =>
  value === null ? "–" : format(value);

function StatsGrid({ entry }: { entry: StatsEntry }) {
  return (
    <dl class="stats-grid">
      <div>
        <dt>Played</dt>
        <dd>{entry.played}</dd>
      </div>
      <div>
        <dt>Won</dt>
        <dd>{entry.won}</dd>
      </div>
      <div>
        <dt>Win rate</dt>
        <dd>{winRate(entry)}%</dd>
      </div>
      <div>
        <dt>Streak</dt>
        <dd>
          {entry.currentStreak} (best {entry.bestStreak})
        </dd>
      </div>
      <div>
        <dt>Best time</dt>
        <dd>{dash(entry.bestSeconds, formatTime)}</dd>
      </div>
      <div>
        <dt>Fewest moves</dt>
        <dd>{dash(entry.fewestMoves)}</dd>
      </div>
      <div>
        <dt>Best score</dt>
        <dd>{dash(entry.bestScore)}</dd>
      </div>
    </dl>
  );
}

export function StatsScreen() {
  const env = useEnv();
  const profile = useProfile(env.profile);
  const stars = totalStars(profile.stars);
  const next = nextUnlock(stars);
  return (
    <Screen name="stats" class="page">
      <ScreenHeader title="Statistics" />
      <div class="page-body">
        <section class="panel">
          <h2 data-testid="total-stars">{stars} stars collected</h2>
          {next ? (
            <>
              <ProgressBar label="Progress to the next unlock" value={stars} max={next.stars} />
              <p class="muted">
                {next.remaining} more for {next.name}
              </p>
            </>
          ) : (
            <p class="muted">Everything is unlocked.</p>
          )}
          <p class="muted">
            Daily deals won: {dailiesWon(profile.daily.results)}. Archive deals won:{" "}
            {archiveWon(profile.daily.results)}. Longest daily streak:{" "}
            {profile.daily.streak.longest}.
          </p>
        </section>
        {VARIANT_IDS.map((variant) => {
          const rows = Object.entries(profile.stats).filter(
            ([key]) => key === variant || key.startsWith(`${variant}-`),
          );
          return (
            <section class="panel" key={variant} data-testid={`stats-${variant}`}>
              <h2>{VARIANT_NAMES[variant]}</h2>
              <StatsGrid entry={statsForVariant(profile.stats, variant)} />
              {rows.length > 1 || (rows.length === 1 && variant !== "freecell")
                ? rows.map(([key, entry]) => (
                    <details key={key}>
                      <summary>{optionsKeyLabel(key)}</summary>
                      <StatsGrid entry={entry ?? emptyStats()} />
                    </details>
                  ))
                : null}
              {rows.length === 0 ? <p class="muted">No games yet.</p> : null}
            </section>
          );
        })}
      </div>
    </Screen>
  );
}
