import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.w3dev.twoplayer",
  appName: "Thumbfoolery",
  webDir: "dist",
  loggingBehavior: "none",
  backgroundColor: "#14162B",
  server: { hostname: "thumbfoolery.localhost", iosScheme: "capacitor", androidScheme: "https" },
  android: { webContentsDebuggingEnabled: false },
  ios: { contentInset: "never" },
  plugins: {
    StatusBar: { style: "DARK", backgroundColor: "#14162B", overlaysWebView: false },
  },
};

export default config;
