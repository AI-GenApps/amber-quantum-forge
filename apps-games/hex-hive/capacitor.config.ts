import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.w3dev.hexhive",
  appName: "Hex Hive",
  webDir: "dist",
  backgroundColor: "#2B1A06",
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
    StatusBar: { style: "DARK", backgroundColor: "#2B1A06", overlaysWebView: false },
    // Native Apple and Google sign-in only fetch the credential; the Firebase JS SDK links it.
    FirebaseAuthentication: { skipNativeAuth: true, providers: ["apple.com", "google.com"] },
  },
};

export default config;
