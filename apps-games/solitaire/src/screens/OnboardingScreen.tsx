import { Button, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useEnv } from "../app/AppContext";
import { BRAND } from "../copy";
import { MiniStack } from "../howto/MiniStack";

interface Step {
  readonly title: string;
  readonly body: string;
  readonly cards: readonly (readonly [number, number])[];
}

const STEPS: readonly Step[] = [
  {
    title: `Welcome to ${BRAND}`,
    body: "Three classic patience games at one quiet table: Klondike, Spider and FreeCell. Everything works offline.",
    cards: [
      [3, 13],
      [2, 12],
      [3, 11],
    ],
  },
  {
    title: "Move cards your way",
    body: "Drag a card or a whole run, or just tap a card and it goes to the best place. Double-tap sends a card up to its foundation. Illegal moves snap back, and undo is unlimited.",
    cards: [
      [3, 8],
      [2, 7],
    ],
  },
  {
    title: "Daily deals and stars",
    body: "Each day brings one proven-winnable deal per game. Win deals to collect stars and unlock card backs and table themes. Hints are welcome; they only change how many stars you earn.",
    cards: [
      [1, 1],
      [2, 1],
      [0, 1],
    ],
  },
];

export function OnboardingScreen() {
  const env = useEnv();
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;
  const current = STEPS[step] as Step;
  const done = (): void => {
    env.profile.update((save) => ({ ...save, onboardingDone: true }));
    env.router.reset("home");
  };
  return (
    <Screen name="onboarding" class="page onboarding">
      <div class="page-body onboarding-body">
        <MiniStack cards={current.cards} />
        <h1>{current.title}</h1>
        <p>{current.body}</p>
        <p class="muted" aria-live="polite">
          Step {step + 1} of {STEPS.length}
        </p>
        <div class="stack">
          <Button
            variant="primary"
            size="large"
            fullWidth
            onClick={() => (last ? done() : setStep(step + 1))}
          >
            {last ? "Start playing" : "Next"}
          </Button>
          {last ? null : (
            <Button variant="ghost" fullWidth onClick={done}>
              Skip
            </Button>
          )}
        </div>
      </div>
    </Screen>
  );
}
