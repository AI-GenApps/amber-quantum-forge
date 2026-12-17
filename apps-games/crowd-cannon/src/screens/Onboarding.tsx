import { Button, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { markOnboarded } from "../save/actions";

const STEPS = [
  {
    title: "Slide the horn",
    text: "Drag anywhere to slide the horn. It blows a stream of glims, tiny lanterns that cancel the Murk one for one.",
    glyph: "◀ ▲ ▶",
  },
  {
    title: "Light the gates",
    text: "Steer the stream through gates. A times gate multiplies it; beware gates that tax it.",
    glyph: "×2",
  },
  {
    title: "Call a champion",
    text: "Kills and gates fill the ring. When it is full, tap the champion button and topple the spire.",
    glyph: "◎",
  },
] as const;

/** First launch: three short cards, then level 1, which coaches the same three ideas in play. */
export function OnboardingScreen() {
  const { router, services, feedback } = useApp();
  const [step, setStep] = useState(0);
  const current = STEPS[step] ?? STEPS[0];
  const last = step === STEPS.length - 1;
  const finish = (): void => {
    services.update(markOnboarded);
    // Home and the campaign map stay underneath, so the map button after level 1 opens the map.
    router.reset("home");
    router.push("map");
    router.push("battle", { kind: "level", level: 1 });
  };
  return (
    <Screen name="onboarding" class="cc-onboarding">
      <div class="cc-onboarding__card" data-step={step}>
        <p class="cc-onboarding__glyph" aria-hidden="true">
          {current.glyph}
        </p>
        <h1>{current.title}</h1>
        <p>{current.text}</p>
        <p class="cc-muted" aria-live="polite">
          Step {step + 1} of {STEPS.length}
        </p>
      </div>
      <div class="cc-stack">
        <Button
          size="large"
          fullWidth
          onClick={() => {
            feedback.emit("button");
            if (last) finish();
            else setStep(step + 1);
          }}
        >
          {last ? "Start level 1" : "Next"}
        </Button>
        <Button
          variant="ghost"
          fullWidth
          onClick={() => {
            services.update(markOnboarded);
            router.reset("home");
          }}
        >
          Skip
        </Button>
      </div>
    </Screen>
  );
}
