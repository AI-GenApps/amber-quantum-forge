import { Button, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { GAME_TITLE } from "../brand";
import { LessonCard } from "../howto/Lesson";
import { LESSONS } from "../howto/lessons";

/** How many lessons the first launch shows: the swipe, the ice and the key. */
const STEPS = [LESSONS[0], LESSONS[1], LESSONS[3]];

export function OnboardingScreen() {
  const { services, router, feedback } = useApp();
  const [step, setStep] = useState(0);
  const lesson = STEPS[step] ?? LESSONS[0];
  const last = step === STEPS.length - 1;
  const finish = () => {
    services.update((profile) => ({ ...profile, onboarded: true }));
    router.reset("home");
  };
  return (
    <Screen name="onboarding" class="mt-screen mt-onboarding">
      <h1 class="mt-title">{GAME_TITLE}</h1>
      <p class="mt-muted">
        Welcome. Step {step + 1} of {STEPS.length}
      </p>
      {lesson ? <LessonCard lesson={lesson} /> : null}
      <div class="mt-stack">
        <Button
          size="large"
          fullWidth
          onClick={() => {
            feedback.emit({ type: "button" });
            if (last) finish();
            else setStep(step + 1);
          }}
        >
          {last ? "Start playing" : "Next"}
        </Button>
        {last ? null : (
          <Button variant="ghost" fullWidth onClick={finish}>
            Skip
          </Button>
        )}
      </div>
    </Screen>
  );
}
