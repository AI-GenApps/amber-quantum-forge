import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.w3dev.twoplayer",
  appName: "Duo Arcade (working title)",
  webDir: "dist",
  backgroundColor: "#14162B",
  android: { webContentsDebuggingEnabled: false },
  ios: { contentInset: "never" },
  plugins: {
    StatusBar: { style: "DARK", backgroundColor: "#14162B", overlaysWebView: false },
  },
};

export default config;
