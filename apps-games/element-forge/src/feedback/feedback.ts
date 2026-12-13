import type { Haptics } from "@web-games/kit";
import type { ViewSettings } from "../state/settings";
import type { Sfx } from "./sfx";

export type FeedbackEvent =
  | { readonly type: "slide" }
  | { readonly type: "merge"; readonly tier: number; readonly catalyst: boolean }
  | { readonly type: "discover" }
  | { readonly type: "catalyst" }
  | { readonly type: "win" }
  | { readonly type: "over" }
  | { readonly type: "illegal" }
  | { readonly type: "tap" };

export interface Feedback {
  emit(event: FeedbackEvent): void;
  syncSettings(settings: Pick<ViewSettings, "sound" | "haptics">): void;
}

/** Sound and vibration for what happens in the game: one place that maps events to both. */
export const createFeedback = (deps: {
  readonly sfx: Sfx;
  readonly haptics: Haptics;
}): Feedback => {
  const { sfx, haptics } = deps;
  return {
    emit(event) {
      switch (event.type) {
        case "slide":
          sfx.play("slide");
          break;
        case "merge":
          sfx.play(
            event.catalyst ? "catalyst" : event.tier >= 5 ? "bigMerge" : "merge",
            event.tier,
          );
          haptics.impact(event.tier >= 5 ? "medium" : "light");
          break;
        case "catalyst":
          sfx.play("catalyst");
          break;
        case "discover":
          sfx.play("discover");
          haptics.notify("success");
          break;
        case "win":
          sfx.play("win");
          haptics.notify("success");
          break;
        case "over":
          sfx.play("over");
          haptics.notify("error");
          break;
        case "illegal":
          haptics.notify("warning");
          break;
        default:
          sfx.play("tap");
      }
    },
    syncSettings(settings) {
      sfx.enabled = settings.sound;
      haptics.syncSettings({ haptics: settings.haptics });
    },
  };
};
