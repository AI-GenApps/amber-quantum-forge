import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.w3dev.chess",
  appName: "Chess",
  webDir: "dist",
  backgroundColor: "#2A1B12",
  android: { webContentsDebuggingEnabled: false },
  ios: { contentInset: "never" },
  plugins: {
    StatusBar: { style: "DARK", backgroundColor: "#2A1B12", overlaysWebView: false },
  },
};

export default config;
