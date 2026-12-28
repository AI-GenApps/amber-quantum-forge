import { Button, recordGameEvent, Screen } from "@web-games/kit";
import {
  bestStamps,
  CHAPTERS,
  caseUnlocked,
  getCase,
  headlineFor,
  LEDGER,
  nextCaseId,
  PEOPLE_BY_ID,
  shareText,
} from "@web-games/lost-parcel-desk-core";
import { useEffect, useState } from "preact/hooks";
import { Postmark } from "../art/Postmark";
import { Recipient } from "../art/Recipient";
import { revealFeedback } from "../audio/events";
import { dailyReveal, todayKey } from "../lib/daily";
import { summarizeEvents } from "../lib/events";
import { thankYou } from "../lib/letters";
import { type CaseTarget, isDailyTarget } from "../nav";
import { AchievementToast } from "../sheets/AchievementToast";
import { ChapterSheet } from "../sheets/ChapterSheet";
import { useApp, useFeedback, useProfile, useReducedMotion } from "../state/app";
import { dailyCaseFor } from "../state/dailyCase";
import { useGame } from "../state/useGame";
import { t } from "../strings";
import { Header } from "../ui/Header";
import { PaperCard } from "../ui/PaperCard";
import { RubberStamp } from "../ui/RubberStamp";
import { StampRow } from "../ui/StampRow";
import { Typewriter } from "../ui/Typewriter";

export function Reveal({ target }: { target: CaseTarget }) {
  const { router, game, share, outcome, clock, playables } = useApp();
  const profile = useProfile();
  const { active } = useGame();
  const feedback = useFeedback();
  const reduced = useReducedMotion();
  const [sharing, setSharing] = useState<string | null>(null);
  const [outro, setOutro] = useState<number | null>(null);
  const daily = isDailyTarget(target);
  const item = daily ? undefined : getCase(target.caseId);
  const heldDaily = daily && active?.kind === "daily" ? active : null;
  const dateKey = heldDaily?.id ?? todayKey(clock());
  const def = item ?? heldDaily?.def ?? dailyCaseFor(dateKey);
  const closed =
    active !== null && active.def.id === def.id && active.state.closed ? active.state : null;
  const stamps =
    closed?.stamps ??
    (daily ? (profile.daily.results[dateKey]?.stamps ?? 0) : bestStamps(profile, def.id));
  const elimination = closed?.byElimination ?? false;
  const last =
    outcome.last !== null && closed !== null && outcome.last.state.caseId === closed.caseId
      ? outcome.last
      : null;
  const events = summarizeEvents(last?.events ?? []);
  const owner = PEOPLE_BY_ID[def.ownerId];
  const returned = (closed?.returnedIds ?? []).map((id) => PEOPLE_BY_ID[id]?.name).filter(Boolean);
  const revealText = item ? item.reveal : dailyReveal(def);
  const fragment = item ? LEDGER.find((entry) => entry.caseId === item.id) : undefined;
  const nextId = item ? nextCaseId(item.id) : null;
  const canNext = nextId !== null && caseUnlocked(profile, nextId);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the reveal plays once per accusation outcome
  useEffect(() => {
    if (last === null) return undefined;
    const plan = revealFeedback(last.stamps, last.events, !reduced);
    const cancels = plan.map((step) => feedback.fireLater(step.event, step.delayMs));
    return () => {
      for (const cancel of cancels) cancel();
    };
  }, [last, feedback]);

  useEffect(() => {
    if (item) void game.markLedgerSeen(item.id);
  }, [game, item]);

  const bonusChapter = events.chapterBonus?.chapter ?? null;
  const outroSeen =
    bonusChapter !== null && profile.flags[`chapter-${bonusChapter}-outro`] === true;
  useEffect(() => {
    if (bonusChapter === null || outroSeen) return;
    setOutro(bonusChapter);
    void game.markFlag(`chapter-${bonusChapter}-outro`);
  }, [game, bonusChapter, outroSeen]);

  const chapterEnd = CHAPTERS.some((chapter) => chapter.caseIds.at(-1) === def.id);
  useEffect(() => {
    if (!last || outcome.seen === last || outro !== null || (bonusChapter && !outroSeen)) return;
    outcome.seen = last;
    recordGameEvent("recipient_reveal_shown", {
      mode: daily ? "daily" : "campaign",
      stamps,
      next_available: Number(canNext),
      chapter_end: Number(chapterEnd),
    });
  }, [bonusChapter, canNext, chapterEnd, daily, last, outcome, outro, outroSeen, stamps]);

  const doShare = async (): Promise<void> => {
    if (playables) return;
    const text = item
      ? shareText("campaign", {
          caseId: item.id,
          title: item.title,
          stamps,
          hints: closed?.hintsUsed ?? 0,
        })
      : shareText("daily", { dateKey, stamps, streak: profile.daily.streak });
    const result = await share({ title: t("shareTitle"), text });
    setSharing(
      result.ok ? t("shareDone") : result.cancelled ? t("shareCancelled") : t("shareFailed"),
    );
  };

  const replay = async (): Promise<void> => {
    const started = daily
      ? await game.startDaily({ restart: true })
      : await game.startCase(def.id, { restart: true });
    if (started.ok) router.replace("table", target);
  };

  return (
    <Screen name="reveal" class="lp-reveal">
      <Header title={t("revealTitle")} onBack={() => router.pop()} />
      <div class="lp-delivery-column">
        <h2 class="lp-reveal__headline" data-testid="headline">
          {headlineFor(stamps)}
        </h2>
        <section class="lp-dossier">
          <div class="lp-postmark">
            <Postmark />
          </div>
          <div class="lp-recipient">
            {owner && <Recipient slot={owner.portraitSlot} name={owner.name} />}
            <div>
              <p class="lp-sr-only" data-testid="delivered-to">
                {t("revealDelivered", { name: owner?.name ?? "", trade: owner?.trade ?? "" })}
              </p>
              <p aria-hidden="true">
                <strong>{owner?.name}</strong>
                {owner?.trade}
              </p>
              <RubberStamp text={t("revealStamp")} tone="teal" size="small" fall id={def.id} />
            </div>
          </div>
          <p class="lp-letter">“{thankYou(item?.id)}”</p>
        </section>
        {elimination ? (
          <p class="lp-subnote" data-testid="elimination">
            {t("revealElimination")}
          </p>
        ) : null}
        {returned.length > 0 ? (
          <p class="lp-subnote" data-testid="returned">
            {t("revealReturned", { names: returned.join(", ") })}
          </p>
        ) : null}
        <p class="lp-stampline">
          <StampRow earned={stamps} size={28} reveal={last !== null} />
          <span data-testid="stamps-text">{t("revealStamps", { stamps })}</span>
        </p>
        {last ? (
          <ul class="lp-gains" data-testid="gains">
            <li>{t("revealPostage", { postage: events.postage })}</li>
            {events.chapterBonus ? (
              <li>{t("revealChapterBonus", { amount: events.chapterBonus.amount })}</li>
            ) : null}
            {events.chapters.map((n) => (
              <li key={`c${n}`}>{t("revealChapterOpen", { n })}</li>
            ))}
            {events.themes.map((name) => (
              <li key={name}>{t("revealTheme", { name })}</li>
            ))}
            {events.streak !== null ? (
              <li>{t("revealStreak", { streak: events.streak })}</li>
            ) : null}
          </ul>
        ) : null}
        {canNext && nextId ? (
          <Button
            size="large"
            fullWidth
            onClick={() =>
              router.replace("intro", {
                caseId: nextId,
                ...(last ? { fromDelivery: { chapterEnd, stamps } } : {}),
              })
            }
          >
            {t("revealNext")}
          </Button>
        ) : (
          <Button
            size="large"
            fullWidth
            onClick={() => (router.popTo("home") ? undefined : router.reset("home"))}
          >
            {t("revealHome")}
          </Button>
        )}
        {last ? <AchievementToast ids={last.achievements} /> : null}
      </div>
      <div class="lp-delivery-column">
        <PaperCard id={`reveal-${def.id}`} class="lp-revealtext">
          <Typewriter text={revealText} />
        </PaperCard>
        {fragment ? (
          <PaperCard
            id={`ledger-${fragment.id}`}
            tone="cream2"
            class="lp-fragment"
            as="section"
            label={t("ledgerFragmentName", { n: fragment.id })}
          >
            <h3 class="lp-fragment__title">
              {t("ledgerFragment", { n: fragment.id, title: fragment.title })}
            </h3>
            <p data-testid="fragment-text">{fragment.text}</p>
          </PaperCard>
        ) : null}
        {item ? (
          <p class="lp-subnote" data-testid="map-note">
            {t("revealMap", { place: item.place })}
          </p>
        ) : null}
        <div class="lp-actions lp-actions--column">
          <Button variant="secondary" onClick={() => void replay()}>
            {t("revealReplay")}
          </Button>
          {playables ? null : (
            <Button variant="secondary" onClick={() => void doShare()}>
              {t("revealShare")}
            </Button>
          )}
          {item ? (
            <Button
              variant="ghost"
              onClick={() => (router.popTo("files") ? undefined : router.replace("files"))}
            >
              {t("revealFiles")}
            </Button>
          ) : null}
        </div>
        {sharing !== null ? (
          <p role="status" class="lp-subnote" data-testid="share-status">
            {sharing}
          </p>
        ) : null}
      </div>
      {outro !== null ? (
        <ChapterSheet open chapter={outro} part="outro" onClose={() => setOutro(null)} />
      ) : null}
    </Screen>
  );
}
