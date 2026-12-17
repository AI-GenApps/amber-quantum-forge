import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.zyberstudio.games.glimmerhorn",
  appName: "Glimmerhorn",
  webDir: "dist",
  backgroundColor: "#0F1230",
  android: { webContentsDebuggingEnabled: false },
  ios: { contentInset: "never" },
  // Sign in with Apple needs no SDK; the Google trait keeps GoogleSignIn and drops the Facebook SDK.
  experimental: {
    ios: {
      spm: {
        swiftToolsVersion: "6.1",
        packageTraits: { "@capacitor-firebase/authentication": ["Google"] },
      },
    },
  },
  plugins: {
    StatusBar: { style: "DARK", backgroundColor: "#0F1230", overlaysWebView: false },
    // Android 15+ (targetSdk 35 and up) is always edge-to-edge, so overlaysWebView no longer reserves the
    // status bar. SystemBars hands the real insets to the page as env(safe-area-inset-*), which the web kit
    // and the game CSS already pad with; "cover" matches the viewport-fit meta in index.html.
    SystemBars: { insetsHandling: "css", initialViewportFitValueHint: "cover" },
    // Native Apple and Google sign-in only fetch the credential; the Firebase JS SDK links it.
    FirebaseAuthentication: { skipNativeAuth: true, providers: ["apple.com", "google.com"] },
  },
};

export default config;
