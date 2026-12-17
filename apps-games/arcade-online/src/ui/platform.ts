import { Capacitor } from "@capacitor/core";
import type { SocialProvider } from "@web-games/arcade-contract";

/**
 * Whether a login button is offered on this platform. Capacitor reports `"web"` in every browser
 * (also Chrome on Android, where Apple's web popup flow works), `"ios"` in the iOS app and
 * `"android"` only inside the native Android app. The native Apple sheet that `skipNativeAuth`
 * relies on exists on iOS only (the plugin falls back to a web flow on Android that the Firebase JS
 * credential path does not use), so Apple is hidden in the Android app and nowhere else.
 */
export const providerAvailable = (
  provider: SocialProvider,
  platform: string = Capacitor.getPlatform(),
): boolean => provider !== "apple" || platform !== "android";
