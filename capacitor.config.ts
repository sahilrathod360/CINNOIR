import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "film.cinnoir.app",
  appName: "CINNOIR",
  webDir: "android-shell",
  server: {
    androidScheme: "https",
    cleartext: false,
  },
  android: {
    backgroundColor: "#08090A",
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      backgroundColor: "#08090A",
      launchShowDuration: 600,
      showSpinner: false,
    },
  },
};

export default config;
