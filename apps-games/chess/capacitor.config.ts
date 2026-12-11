import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.w3dev.chess",
  appName: "Chess",
  webDir: "dist",
  backgroundColor: "#17153A",
  android: { webContentsDebuggingEnabled: false },
  ios: { contentInset: "never" },
  plugins: {
    StatusBar: { style: "DARK", backgroundColor: "#17153A", overlaysWebView: false },
  },
};

export default config;
