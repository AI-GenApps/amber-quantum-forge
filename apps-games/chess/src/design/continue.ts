import type { Router } from "@web-games/kit";
import type { Routes } from "../app/routes";

export const continueAfterDesignChoice = (
  router: Router<Routes>,
  onboardingDone: boolean,
  joinCode?: string,
): void => {
  if (!onboardingDone) {
    router.reset("onboarding", joinCode === undefined ? undefined : { joinCode });
    return;
  }
  router.reset("home");
  if (joinCode !== undefined) router.push("online", { joinCode });
};
