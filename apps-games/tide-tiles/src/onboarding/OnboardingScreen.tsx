import { Button } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { MergeDiagram, TideDiagram, TileSwatch } from "../howto/Diagrams";
import { t } from "../strings";

const STEPS = ["swipe", "merge", "tide"] as const;

function Illustration({ step }: { readonly step: (typeof STEPS)[number] }) {
  if (step === "merge") return <MergeDiagram />;
  if (step === "tide") return <TideDiagram />;
  return (
    <div class="tt-diagram tt-swipe-demo" role="img" aria-label={t("onboarding.swipe.alt")}>
      <div class="tt-swipe-track" aria-hidden="true">
        {[0, 1, 2, 3].map((cell) => (
          <span key={cell} class="tt-mini-cell" />
        ))}
        <TileSwatch tier={2} />
      </div>
      <span class="tt-swipe-arrow" aria-hidden="true">
        {"\u2192"}
      </span>
    </div>
  );
}

/** First launch: three short cards, then home. Settings can replay it. */
export function OnboardingScreen() {
  const { router, services } = useApp();
  const [index, setIndex] = useState(0);
  const step = STEPS[index] ?? "swipe";
  const last = index === STEPS.length - 1;
  const finish = (): void => {
    const first = !services.meta.get().onboarded;
    services.meta.update((m) => ({ ...m, onboarded: true }));
    if (first) router.reset("home");
    else router.pop();
  };
  return (
    <main class="tt-screen tt-onboarding" data-screen="onboarding" data-step={step}>
      <header class="tt-home-head">
        <h1 class="tt-brand" tabIndex={-1}>
          {GAME_TITLE}
        </h1>
        <p class="tt-tagline">{GAME_TAGLINE}</p>
      </header>
      <section class="tt-card-step" aria-live="polite">
        <Illustration step={step} />
        <h2 class="tt-subtitle">{t(`onboarding.${step}.title`)}</h2>
        <p class="tt-body">{t(`onboarding.${step}.body`)}</p>
      </section>
      <p class="tt-dots">
        <span class="tt-sr">
          {t("onboarding.progress", { step: index + 1, total: STEPS.length })}
        </span>
        {STEPS.map((name, i) => (
          <span key={name} class={`tt-dot${i === index ? " tt-dot--on" : ""}`} aria-hidden="true" />
        ))}
      </p>
      <div class="tt-actions tt-actions--split">
        <Button variant="ghost" onClick={finish}>
          {t("onboarding.skip")}
        </Button>
        <Button onClick={() => (last ? finish() : setIndex(index + 1))}>
          {last ? t("onboarding.start") : t("onboarding.next")}
        </Button>
      </div>
    </main>
  );
}
